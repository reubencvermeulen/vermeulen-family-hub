
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function isPrivateIPv4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;

  const [a, b, c] = p;

  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113);
}

function isPrivateIPv6(ip: string): boolean {
  const value = ip.toLowerCase().split("%")[0];

  if (
    value === "::" ||
    value === "::1" ||
    value.startsWith("fc") ||
    value.startsWith("fd") ||
    /^fe[89ab]/.test(value) ||
    value.startsWith("ff") ||
    value.startsWith("2001:db8")
  ) return true;

  const mapped = value.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);

  return false;
}

async function validatePublicHost(host: string): Promise<void> {
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("That website address is not allowed.");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    throw new Error("IP-address URLs are not accepted. Use the website's domain name.");
  }

  let records: string[] = [];

  try {
    records = await Deno.resolveDns(host, "A");
  } catch {
    // An AAAA-only public host may still be valid.
  }

  try {
    records = [...records, ...await Deno.resolveDns(host, "AAAA")];
  } catch {
    // Some hosts do not publish AAAA records.
  }

  if (!records.length) {
    throw new Error("The website domain could not be resolved.");
  }

  for (const ip of records) {
    if (ip.includes(":") ? isPrivateIPv6(ip) : isPrivateIPv4(ip)) {
      throw new Error("That website resolves to a non-public network address and cannot be imported.");
    }
  }
}

async function fetchRecipePage(startUrl: string): Promise<string> {
  let current = new URL(startUrl);

  for (let hop = 0; hop <= 3; hop++) {
    if (current.protocol !== "https:" || current.username || current.password) {
      throw new Error("Only public HTTPS recipe pages are supported.");
    }

    await validatePublicHost(current.hostname);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let response: Response;

    try {
      response = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "Accept": "text/html,application/xhtml+xml",
          "User-Agent": "Mozilla/5.0 (compatible; VermeulenFamilyHubRecipeImporter/1.0)",
        },
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("The recipe website took too long to respond.");
      }

      throw new Error("Could not retrieve that recipe page. The website may be blocking automated requests.");
    } finally {
      clearTimeout(timeout);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");

      if (!location || hop === 3) {
        throw new Error("The recipe website redirected too many times.");
      }

      current = new URL(location, current);
      continue;
    }

    if (!response.ok) {
      if (response.status === 403) {
        throw new Error("That website is blocking recipe imports (HTTP 403). You can still enter the recipe manually.");
      }

      throw new Error(`The recipe website returned HTTP ${response.status}.`);
    }

    const type = response.headers.get("content-type") || "";

    if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) {
      throw new Error("The supplied URL did not return an HTML recipe page.");
    }

    const length = Number(response.headers.get("content-length") || 0);

    if (length > 2_000_000) {
      throw new Error("That recipe page is too large to import.");
    }

    const reader = response.body?.getReader();

    if (!reader) {
      throw new Error("The recipe website returned an empty page.");
    }

    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      total += value.length;

      if (total > 2_000_000) {
        await reader.cancel();
        throw new Error("That recipe page is too large to import.");
      }

      chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }

    return new TextDecoder().decode(bytes);
  }

  throw new Error("Could not follow the recipe website redirect.");
}

function normalizeType(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return value ? [String(value)] : [];
}

function findRecipe(value: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 12 || value == null) return null;

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findRecipe(item, depth + 1);
      if (found) return found;
    }

    return null;
  }

  if (typeof value !== "object") return null;

  const obj = value as Record<string, unknown>;

  if (normalizeType(obj["@type"]).some((t) => t.toLowerCase().endsWith("recipe"))) {
    return obj;
  }

  if (obj["@graph"]) {
    const found = findRecipe(obj["@graph"], depth + 1);
    if (found) return found;
  }

  for (const key of ["mainEntity", "mainEntityOfPage", "subjectOf"]) {
    const found = findRecipe(obj[key], depth + 1);
    if (found) return found;
  }

  return null;
}

function textValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }

  if (value && typeof value === "object" && "@value" in value) {
    return textValue((value as Record<string, unknown>)["@value"]);
  }

  return "";
}

function instructionSteps(value: unknown): string[] {
  if (typeof value === "string") {
    return value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  if (!Array.isArray(value)) {
    value = value == null ? [] : [value];
  }

  const result: string[] = [];

  for (const item of value as unknown[]) {
    if (typeof item === "string") {
      const s = item.trim();
      if (s) result.push(s);
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;

      if (String(obj["@type"] || "").includes("HowToSection")) {
        result.push(...instructionSteps(obj.itemListElement));
      } else {
        const s = textValue(obj.text) || textValue(obj.name);
        if (s) result.push(s);
      }
    }
  }

  return result;
}

function imageValue(value: unknown): string | null {
  const candidate = Array.isArray(value) ? value[0] : value;

  const raw = typeof candidate === "object" && candidate !== null
    ? textValue((candidate as Record<string, unknown>).url) ||
      textValue((candidate as Record<string, unknown>).contentUrl)
    : textValue(candidate);

  if (!raw) return null;

  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function durationMinutes(value: unknown): number | null {
  const raw = textValue(value);
  if (!raw) return null;

  const match = raw.match(
    /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i
  );

  if (!match) return null;

  const minutes =
    Number(match[1] || 0) * 1440 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0) +
    Number(match[4] || 0) / 60;

  return Number.isFinite(minutes) ? Math.round(minutes) : null;
}

function servingsValue(value: unknown): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const match = textValue(raw).match(/\d+(?:\.\d+)?/);

  if (!match) return null;

  const n = Number(match[0]);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function extractRecipe(html: string) {
  const scripts = html.match(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script\s*>/gi
  ) || [];

  let recipe: Record<string, unknown> | null = null;

  for (const script of scripts) {
    const json = script
      .replace(/^<[\s\S]*?>/i, "")
      .replace(/<\/script\s*>$/i, "")
      .trim();

    try {
      recipe = findRecipe(JSON.parse(json));
      if (recipe) break;
    } catch {
      // Ignore malformed JSON-LD and try the next block.
    }
  }

  if (!recipe) {
    throw new Error("No structured recipe was found on that page. Try another recipe website.");
  }

  const name = textValue(recipe.name);

  if (!name) {
    throw new Error("The recipe page did not provide a recipe title.");
  }

  const rawIngredients = Array.isArray(recipe.recipeIngredient)
    ? recipe.recipeIngredient
    : [];

  const ingredients = rawIngredients.map(textValue).filter(Boolean);
  const instructions = instructionSteps(recipe.recipeInstructions);
  const servings = servingsValue(recipe.recipeYield);

  return {
    name,
    prepTimeMinutes: durationMinutes(recipe.prepTime),
    cookTimeMinutes: durationMinutes(recipe.cookTime),
    servings,
    instructions,
    imageUrl: imageValue(recipe.image),
    ingredients,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return reply(405, { error: "Method not allowed." });
  }

  try {
    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return reply(401, { error: "You must be signed in to import a recipe." });
    }

    const body = await req.json();
    const urlInput = typeof body?.url === "string" ? body.url.trim() : "";
    const householdId = typeof body?.householdId === "string" ? body.householdId : "";

    if (
      !householdId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(householdId)
    ) {
      return reply(400, { error: "A valid household is required." });
    }

    let recipeUrl: URL;

    try {
      recipeUrl = new URL(urlInput);
    } catch {
      return reply(400, { error: "Enter a valid recipe website URL." });
    }

    if (recipeUrl.protocol !== "https:" || recipeUrl.username || recipeUrl.password) {
      return reply(400, { error: "Only public HTTPS recipe URLs are supported." });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const supabaseKey =
      Deno.env.get("SUPABASE_ANON_KEY") ??
      (Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
        ? JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!).default
        : null);

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("The function's Supabase environment is not configured.");
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const token = authHeader.slice("Bearer ".length);

    const { data: userData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !userData.user) {
      return reply(401, {
        error: "Your sign-in session is invalid or expired. Please sign in again.",
      });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("household_members")
      .select("id")
      .eq("household_id", householdId)
      .eq("user_id", userData.user.id)
      .eq("role", "parent")
      .maybeSingle();

    if (membershipError) {
      console.error("Household membership check failed:", membershipError.message);

      return reply(403, {
        error: "Could not verify your household permissions. Please contact the household administrator.",
      });
    }

    if (!membership) {
      return reply(403, {
        error: "You must be a parent in this household to import recipes.",
      });
    }

    const html = await fetchRecipePage(recipeUrl.toString());

    return reply(200, extractRecipe(html));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recipe import failed.";

    console.error("Recipe import error:", message);

    return reply(400, { error: message });
  }
});
