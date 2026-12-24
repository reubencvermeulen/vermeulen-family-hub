import { supabase } from "../supabase/client";

const TABLE = "household_reusable_chores";

export async function getReusableChores(householdId) {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, household_id, name, sort_order, created_at, updated_at")
    .eq("household_id", householdId)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createReusableChore(householdId, name, sortOrder = 0) {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ household_id: householdId, name: name.trim(), sort_order: sortOrder })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateReusableChore(id, name) {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ name: name.trim(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteReusableChore(id) {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}
