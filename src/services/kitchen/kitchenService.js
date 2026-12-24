
import { supabase } from "../supabase/client";

const IMAGE_BUCKET = "meal-images";
const SIGNED_URL_EXPIRY = 60 * 60 * 24 * 7;

function createUniqueUuid() {
  const cryptoApi = globalThis.crypto;

  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (typeof cryptoApi?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);

    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0")
    );

    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
    /[xy]/g,
    (character) => {
      const random = Math.floor(Math.random() * 16);
      const value = character === "x" ? random : (random & 0x3) | 0x8;
      return value.toString(16);
    }
  );
}

function throwIfError(error, message) {
  if (error) {
    console.error(message, error);
    throw new Error(error.message || message);
  }
}

function toNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function isExistingUuid(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

/* -------------------------------------------------------
   LOAD HOUSEHOLD MEALS
------------------------------------------------------- */

export async function getHouseholdMeals(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required to load meals.");
  }

  const { data, error } = await supabase
    .from("meals")
    .select(`
      id,
      household_id,
      name,
      category,
      meal_types,
      food_categories,
      theme,
      notes,
      prep_time_minutes,
      cook_time_minutes,
      servings,
      instructions,
      image_url,
      image_storage_path,
      source_url,
      rating,
      meal_ingredients (
        id,
        name,
        quantity,
        unit,
        aisle,
        ingredient_type,
        sort_order
      )
    `)
    .eq("household_id", householdId)
    .order("name", { ascending: true });

  throwIfError(error, "Could not load household meals.");

  return Promise.all(
    (data ?? []).map(async (meal) => {
      let displayImageUrl = meal.image_url || "";

      if (meal.image_storage_path) {
        const { data: signedImage, error: imageError } =
          await supabase.storage
            .from(IMAGE_BUCKET)
            .createSignedUrl(
              meal.image_storage_path,
              SIGNED_URL_EXPIRY
            );

        if (imageError) {
          console.warn(
            `Could not create image URL for ${meal.name}:`,
            imageError
          );
        } else {
          displayImageUrl =
            signedImage?.signedUrl || displayImageUrl;
        }
      }

      return {
        ...meal,
        display_image_url: displayImageUrl,
        meal_types: meal.meal_types ?? [],
        food_categories: meal.food_categories ?? [],
        instructions: meal.instructions ?? [],
        meal_ingredients: [...(meal.meal_ingredients ?? [])].sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
        ),
      };
    })
  );
}

/* -------------------------------------------------------
   UPDATE MEAL RATING
------------------------------------------------------- */

export async function updateHouseholdMealRating(
  householdId,
  mealId,
  rating
) {
  if (!householdId || !mealId) {
    throw new Error("Household and meal IDs are required.");
  }

  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    throw new Error("A meal rating must be a whole number from 1 to 5.");
  }

  const { data, error } = await supabase
    .from("meals")
    .update({ rating })
    .eq("id", mealId)
    .eq("household_id", householdId)
    .select("id, rating")
    .single();

  throwIfError(error, "Could not save meal rating.");

  return data;
}

/* -------------------------------------------------------
   UPLOAD MEAL IMAGE
------------------------------------------------------- */

export async function uploadMealImage(file, householdId, mealId) {
  if (!file) {
    throw new Error("Please choose an image.");
  }

  if (!householdId || !mealId) {
    throw new Error("Household and meal IDs are required.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Please use a JPG, PNG, or WebP image.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Images must be 5 MB or smaller.");
  }

  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  const filePath =
    `${householdId}/${mealId}/${createUniqueUuid()}.${extensions[file.type]}`;

  const { data, error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });

  throwIfError(error, "Could not upload meal image.");

  return data.path;
}

/* -------------------------------------------------------
   SAVE OR UPDATE MEAL
------------------------------------------------------- */

export async function saveHouseholdMeal({
  householdId,
  meal,
  ingredients = [],
}) {
  if (!householdId) {
    throw new Error("A household ID is required.");
  }

  if (!meal?.name?.trim()) {
    throw new Error("Please enter a meal name.");
  }

  const mealData = {
    household_id: householdId,
    name: meal.name.trim(),
    category: meal.food_categories?.[0] || null,
    meal_types: meal.meal_types || [],
    food_categories: meal.food_categories || [],
    theme: meal.theme?.trim() || null,
    notes: meal.notes?.trim() || null,
    prep_time_minutes: toNumberOrNull(meal.prep_time_minutes),
    cook_time_minutes: toNumberOrNull(meal.cook_time_minutes),
    servings: toNumberOrNull(meal.servings),
    instructions: Array.isArray(meal.instructions)
      ? meal.instructions
      : String(meal.instructions || "")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
    image_url: meal.image_url?.trim() || null,
    image_storage_path: meal.image_storage_path || null,
    source_url: meal.source_url?.trim() || null,
  };

  let savedMeal;

  if (meal.id) {
    const { data, error } = await supabase
      .from("meals")
      .update(mealData)
      .eq("id", meal.id)
      .eq("household_id", householdId)
      .select()
      .single();

    throwIfError(error, "Could not update meal.");
    savedMeal = data;
  } else {
    const { data, error } = await supabase
      .from("meals")
      .insert(mealData)
      .select()
      .single();

    throwIfError(error, "Could not create meal.");
    savedMeal = data;
  }

  const { data: previousIngredients, error: previousError } =
    await supabase
      .from("meal_ingredients")
      .select("id")
      .eq("meal_id", savedMeal.id);

  throwIfError(
    previousError,
    "Could not check existing meal ingredients."
  );

  const previousIds = (previousIngredients ?? []).map(
    (ingredient) => ingredient.id
  );

  const ingredientRows = ingredients
    .filter((ingredient) => ingredient.name?.trim())
    .map((ingredient, index) => {
      const row = {
        meal_id: savedMeal.id,
        name: ingredient.name.trim(),
        quantity: ingredient.quantity?.trim() || null,
        unit: ingredient.unit?.trim() || null,
        aisle: ingredient.aisle || "Other",
        ingredient_type: ingredient.ingredient_type || "shopping",
        sort_order: index,
      };

      // Preserve the ID of existing ingredients. New ingredients need an
      // explicit UUID because meal_ingredients.id has no database default.
      row.id = isExistingUuid(ingredient.id)
        ? ingredient.id
        : createUniqueUuid();

      return row;
    });

  const retainedIds = ingredientRows
    .map((row) => row.id)
    .filter(Boolean);

  if (ingredientRows.length > 0) {
    const { error } = await supabase
      .from("meal_ingredients")
      .upsert(ingredientRows, { onConflict: "id" });

    throwIfError(error, "Could not save meal ingredients.");
  }

  const removedIds = previousIds.filter(
    (id) => !retainedIds.includes(id)
  );

  if (removedIds.length > 0) {
    const { error } = await supabase
      .from("meal_ingredients")
      .delete()
      .eq("meal_id", savedMeal.id)
      .in("id", removedIds);

    throwIfError(error, "Could not remove deleted ingredients.");
  }

  const oldImagePath = meal.original_image_storage_path;
  const newImagePath = meal.image_storage_path;

  if (oldImagePath && oldImagePath !== newImagePath) {
    const { error: storageError } = await supabase.storage
      .from(IMAGE_BUCKET)
      .remove([oldImagePath]);

    if (storageError) {
      console.warn(
        "Could not remove previous meal image:",
        storageError
      );
    }
  }

  return savedMeal;
}

/* -------------------------------------------------------
   DELETE MEAL
------------------------------------------------------- */

export async function deleteHouseholdMeal(householdId, mealId) {
  if (!householdId || !mealId) {
    throw new Error("Household and meal IDs are required.");
  }

  const { data: meal, error: lookupError } = await supabase
    .from("meals")
    .select("id, image_storage_path")
    .eq("id", mealId)
    .eq("household_id", householdId)
    .single();

  throwIfError(lookupError, "Could not find the meal.");

  const { error } = await supabase
    .from("meals")
    .delete()
    .eq("id", mealId)
    .eq("household_id", householdId);

  throwIfError(error, "Could not delete meal.");

  if (meal.image_storage_path) {
    const { error: storageError } = await supabase.storage
      .from(IMAGE_BUCKET)
      .remove([meal.image_storage_path]);

    if (storageError) {
      console.warn("Could not remove meal image:", storageError);
    }
  }

  return true;
}
