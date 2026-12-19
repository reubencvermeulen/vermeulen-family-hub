
import { supabase } from "../supabase/client";

export async function getHouseholdMeals(householdId) {
  if (!householdId) {
    throw new Error("A household ID is required to load meals.");
  }

  const { data, error } = await supabase
    .from("meals")
    .select(`
      id,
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

  if (error) {
    throw error;
  }

  return (data ?? []).map((meal) => ({
    ...meal,
    meal_types: meal.meal_types ?? [],
    food_categories: meal.food_categories ?? [],
    instructions: meal.instructions ?? [],
    meal_ingredients: [...(meal.meal_ingredients ?? [])].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    ),
  }));
}
