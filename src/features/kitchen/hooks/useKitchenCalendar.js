
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../services/supabase/client";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getEmptyEntry(date) {
  return {
    household_id: null,
    planned_date: date,
    breakfast_meal_id: null,
    breakfast_custom_meal: null,
    lunch_meal_id: null,
    lunch_custom_meal: null,
    meal_id: null,
    custom_meal: null,
    notes: null,
  };
}

function throwIfError(error, message) {
  if (error) {
    console.error(message, error);
    throw new Error(error.message || message);
  }
}

export default function useKitchenCalendar(householdId, meals = []) {
  const [entries, setEntries] = useState({});
  const [weeklyThemes, setWeeklyThemes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCalendar = useCallback(async () => {
    if (!householdId) {
      setEntries({});
      setWeeklyThemes({});
      setLoading(false);
      return;
    }

    setError("");

    try {
      const [entriesResult, themesResult] = await Promise.all([
        supabase
          .from("calendar_entries")
          .select(
            "id, household_id, planned_date, meal_id, custom_meal, breakfast_meal_id, breakfast_custom_meal, lunch_meal_id, lunch_custom_meal, notes"
          )
          .eq("household_id", householdId),

        supabase
          .from("weekly_themes")
          .select("id, household_id, weekday, theme")
          .eq("household_id", householdId)
          .order("weekday"),
      ]);

      throwIfError(
        entriesResult.error,
        "Could not load calendar entries."
      );

      throwIfError(
        themesResult.error,
        "Could not load weekly themes."
      );

      const nextEntries = {};

      (entriesResult.data ?? []).forEach((entry) => {
        nextEntries[entry.planned_date] = entry;
      });

      const nextThemes = {};

      WEEKDAYS.forEach((day) => {
        nextThemes[day] = "";
      });

      (themesResult.data ?? []).forEach((row) => {
        if (WEEKDAYS[row.weekday]) {
          nextThemes[WEEKDAYS[row.weekday]] = row.theme || "";
        }
      });

      setEntries(nextEntries);
      setWeeklyThemes(nextThemes);
    } catch (loadError) {
      console.error("Unable to load Kitchen calendar:", loadError);
      setError(loadError.message || "Unable to load the calendar.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    setLoading(true);
    loadCalendar();
  }, [loadCalendar]);

  useEffect(() => {
    if (!householdId) return undefined;

    const channel = supabase
      .channel(`kitchen-calendar-${householdId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "calendar_entries",
          filter: `household_id=eq.${householdId}`,
        },
        () => loadCalendar()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "weekly_themes",
          filter: `household_id=eq.${householdId}`,
        },
        () => loadCalendar()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [householdId, loadCalendar]);

  const saveEntry = useCallback(
    async (date, values) => {
      if (!householdId) {
        throw new Error("No household is connected.");
      }

      setSaving(true);

      try {
        const payload = {
          ...getEmptyEntry(date),
          ...values,
          household_id: householdId,
          planned_date: date,
        };

        delete payload.id;

        const { error: saveError } = await supabase
          .from("calendar_entries")
          .upsert(payload, {
            onConflict: "household_id,planned_date",
          });

        throwIfError(saveError, "Could not save the calendar entry.");

        await loadCalendar();
      } finally {
        setSaving(false);
      }
    },
    [householdId, loadCalendar]
  );

  const deleteEntry = useCallback(
    async (date) => {
      if (!householdId) return;

      setSaving(true);

      try {
        const { error: deleteError } = await supabase
          .from("calendar_entries")
          .delete()
          .eq("household_id", householdId)
          .eq("planned_date", date);

        throwIfError(deleteError, "Could not delete the calendar entry.");

        await loadCalendar();
      } finally {
        setSaving(false);
      }
    },
    [householdId, loadCalendar]
  );

  const saveWeeklyTheme = useCallback(
    async (weekday, theme) => {
      if (!householdId) {
        throw new Error("No household is connected.");
      }

      const weekdayIndex = WEEKDAYS.indexOf(weekday);

      if (weekdayIndex < 0) {
        throw new Error("Invalid weekday.");
      }

      setSaving(true);

      try {
        if (theme.trim()) {
          const { error: saveError } = await supabase
            .from("weekly_themes")
            .upsert(
              {
                household_id: householdId,
                weekday: weekdayIndex,
                theme: theme.trim(),
              },
              {
                onConflict: "household_id,weekday",
              }
            );

          throwIfError(saveError, "Could not save the weekly theme.");
        } else {
          const { error: deleteError } = await supabase
            .from("weekly_themes")
            .delete()
            .eq("household_id", householdId)
            .eq("weekday", weekdayIndex);

          throwIfError(deleteError, "Could not clear the weekly theme.");
        }

        await loadCalendar();
      } finally {
        setSaving(false);
      }
    },
    [householdId, loadCalendar]
  );

  const addMealToDate = useCallback(
    async (date, slot, mealId) => {
      const current = entries[date] || getEmptyEntry(date);

      const slotFields =
        slot === "breakfast"
          ? {
              breakfast_meal_id: mealId || null,
              breakfast_custom_meal: null,
            }
          : slot === "lunch"
            ? {
                lunch_meal_id: mealId || null,
                lunch_custom_meal: null,
              }
            : {
                meal_id: mealId || null,
                custom_meal: null,
              };

      await saveEntry(date, {
        breakfast_meal_id: current.breakfast_meal_id,
        breakfast_custom_meal: current.breakfast_custom_meal,
        lunch_meal_id: current.lunch_meal_id,
        lunch_custom_meal: current.lunch_custom_meal,
        meal_id: current.meal_id,
        custom_meal: current.custom_meal,
        notes: current.notes,
        ...slotFields,
      });
    },
    [entries, saveEntry]
  );

  const quickFillMonth = useCallback(
    async (year, month) => {
      if (!householdId) {
        throw new Error("No household is connected.");
      }

      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const inserts = [];

      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day);
        const dateKey = toDateKey(date);

        // Never overwrite an existing calendar entry.
        if (entries[dateKey]) continue;

        const weekday = WEEKDAYS[date.getDay()];
        const theme = weeklyThemes[weekday]?.trim();

        if (!theme) continue;

        const matchingMeals = meals.filter(
          (meal) =>
            meal.theme?.trim().toLowerCase() === theme.toLowerCase()
        );

        if (matchingMeals.length === 0) continue;

        // Rotate through matching meals so the month is not filled
        // with the same meal every time.
        const matchingIndex = inserts.length % matchingMeals.length;
        const selectedMeal = matchingMeals[matchingIndex];

        inserts.push({
          household_id: householdId,
          planned_date: dateKey,
          meal_id: selectedMeal.id,
          custom_meal: null,
        });
      }

      if (inserts.length === 0) {
        return {
          count: 0,
          message:
            "No empty dates with matching weekly themes and saved meals were found.",
        };
      }

      setSaving(true);

      try {
        const { error: insertError } = await supabase
          .from("calendar_entries")
          .upsert(inserts, {
            onConflict: "household_id,planned_date",
            ignoreDuplicates: true,
          });

        throwIfError(insertError, "Quick Fill could not save the meals.");

        await loadCalendar();

        return {
          count: inserts.length,
          message: `Quick Fill added ${inserts.length} meal${
            inserts.length === 1 ? "" : "s"
          } to your calendar.`,
        };
      } finally {
        setSaving(false);
      }
    },
    [householdId, entries, weeklyThemes, meals, loadCalendar]
  );

  function getMealForSlot(entry, slot) {
    if (!entry) return null;

    const mealId =
      slot === "breakfast"
        ? entry.breakfast_meal_id
        : slot === "lunch"
          ? entry.lunch_meal_id
          : entry.meal_id;

    const customName =
      slot === "breakfast"
        ? entry.breakfast_custom_meal
        : slot === "lunch"
          ? entry.lunch_custom_meal
          : entry.custom_meal;

    if (mealId) {
      const savedMeal = meals.find((meal) => meal.id === mealId);

      if (savedMeal) return savedMeal;

      return { id: mealId, name: "Saved meal unavailable" };
    }

    return customName ? { id: null, name: customName, custom: true } : null;
  }

  function getThemeForDate(dateKey) {
    const date = getDateFromKey(dateKey);
    return weeklyThemes[WEEKDAYS[date.getDay()]] || "";
  }

  return {
    entries,
    weeklyThemes,
    loading,
    error,
    saving,
    weekdays: WEEKDAYS,
    refreshCalendar: loadCalendar,
    saveEntry,
    deleteEntry,
    saveWeeklyTheme,
    addMealToDate,
    quickFillMonth,
    getMealForSlot,
    getThemeForDate,
  };
}

export { toDateKey };
