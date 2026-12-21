
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../services/supabase/client";
import {
  getHouseholdMeals,
  updateHouseholdMealRating,
} from "../../../services/kitchen/kitchenService";

const DEFAULT_FOOD_CATEGORIES = [
  "Chicken",
  "Beef",
  "Pork",
  "Fish",
  "Vegetarian",
  "Other",
];

const DEFAULT_MEASUREMENT_UNITS = [
  "each",
  "g",
  "kg",
  "ml",
  "L",
  "tsp",
  "tbsp",
  "cup",
  "cups",
  "oz",
  "lb",
  "package",
  "can",
  "bottle",
  "bunch",
  "clove",
  "head",
  "slice",
  "stick",
  "sprig",
  "stalk",
  "pinch",
  "dash",
  "jar",
  "bag",
  "box",
  "packet",
  "Other",
];

export default function useKitchenData(householdId) {
  const [meals, setMeals] = useState([]);
  const [foodCategories, setFoodCategories] = useState(
    DEFAULT_FOOD_CATEGORIES
  );
  const [measurementUnits, setMeasurementUnits] = useState(
    DEFAULT_MEASUREMENT_UNITS
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMeals = useCallback(async () => {
    if (!householdId) {
      setMeals([]);
      setFoodCategories(DEFAULT_FOOD_CATEGORIES);
      setMeasurementUnits(DEFAULT_MEASUREMENT_UNITS);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [
        mealResults,
        categoryResult,
        measurementResult,
      ] = await Promise.all([
        getHouseholdMeals(householdId),

        supabase
          .from("household_food_categories")
          .select("id, name")
          .eq("household_id", householdId)
          .order("name"),

        supabase
          .from("household_measurement_units")
          .select("id, name")
          .eq("household_id", householdId)
          .order("name"),
      ]);

      if (categoryResult.error) {
        throw categoryResult.error;
      }

      if (measurementResult.error) {
        throw measurementResult.error;
      }

      setMeals(mealResults);

      const customCategories = (categoryResult.data ?? [])
        .map((item) => item.name)
        .filter(Boolean);

      const customUnits = (measurementResult.data ?? [])
        .map((item) => item.name)
        .filter(Boolean);

      setFoodCategories([
        ...new Set([
          ...DEFAULT_FOOD_CATEGORIES,
          ...customCategories,
        ]),
      ]);

      setMeasurementUnits([
        ...new Set([
          ...DEFAULT_MEASUREMENT_UNITS,
          ...customUnits,
        ]),
      ]);
    } catch (loadError) {
      console.error("Unable to load Kitchen data:", loadError);
      setError(loadError.message || "Unable to load Kitchen data.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  const updateMealRating = useCallback(
    async (mealId, rating) => {
      const updatedMeal = await updateHouseholdMealRating(
        householdId,
        mealId,
        rating
      );

      setMeals((currentMeals) =>
        currentMeals.map((meal) =>
          meal.id === mealId
            ? { ...meal, rating: updatedMeal.rating }
            : meal
        )
      );

      return updatedMeal;
    },
    [householdId]
  );

  useEffect(() => {
    loadMeals();
  }, [loadMeals]);

  return {
    meals,
    foodCategories,
    measurementUnits,
    loading,
    error,
    refreshMeals: loadMeals,
    updateMealRating,
  };
}
