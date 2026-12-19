import { useCallback, useEffect, useState } from "react";
import { getHouseholdMeals } from "../../../services/kitchen/kitchenService";

export default function useKitchenData(householdId) {
  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMeals = useCallback(async () => {
    if (!householdId) {
      setMeals([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const results = await getHouseholdMeals(householdId);
      setMeals(results);
    } catch (loadError) {
      console.error("Unable to load Kitchen meals:", loadError);
      setError(loadError.message || "Unable to load meals.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    loadMeals();
  }, [loadMeals]);

  return {
    meals,
    loading,
    error,
    refreshMeals: loadMeals,
  };
}