
import { supabase } from "../supabase/client";

function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(dateString, numberOfDays) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + numberOfDays);
  return toDateString(date);
}

function formatDay(dateString, todayString) {
  if (dateString === todayString) return "Today";
  if (dateString === addDays(todayString, 1)) return "Tomorrow";

  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    undefined,
    { weekday: "long" }
  );
}

export async function getDashboardKitchenPlan(householdId) {
  if (!householdId) {
    return {
      today: [],
      upcomingDinners: [],
    };
  }

  const today = toDateString(new Date());
  const endDate = addDays(today, 5);

  const { data: calendarEntries, error: calendarError } =
    await supabase
      .from("calendar_entries")
      .select(`
        id,
        planned_date,
        breakfast_meal_id,
        breakfast_custom_meal,
        lunch_meal_id,
        lunch_custom_meal,
        meal_id,
        custom_meal
      `)
      .eq("household_id", householdId)
      .gte("planned_date", today)
      .lte("planned_date", endDate)
      .order("planned_date", { ascending: true });

  if (calendarError) {
    console.error("Could not load dashboard meal calendar:", calendarError);
    throw new Error(
      calendarError.message || "Could not load the family meal plan."
    );
  }

  const entries = calendarEntries ?? [];

  const mealIds = [
    ...new Set(
      entries.flatMap((entry) => [
        entry.breakfast_meal_id,
        entry.lunch_meal_id,
        entry.meal_id,
      ]).filter(Boolean)
    ),
  ];

  let mealsById = new Map();

  if (mealIds.length > 0) {
    const { data: meals, error: mealsError } = await supabase
      .from("meals")
      .select("id, name")
      .eq("household_id", householdId)
      .in("id", mealIds);

    if (mealsError) {
      console.error("Could not load dashboard meal names:", mealsError);
      throw new Error(
        mealsError.message || "Could not load the saved meal names."
      );
    }

    mealsById = new Map(
      (meals ?? []).map((meal) => [meal.id, meal.name])
    );
  }

  function getMealName(mealId, customName) {
    if (mealId) {
      return mealsById.get(mealId) || customName?.trim() || "";
    }

    return customName?.trim() || "";
  }

  const todayEntry = entries.find(
    (entry) => entry.planned_date === today
  );

  const todayMeals = todayEntry
    ? [
        {
          slot: "Breakfast",
          name: getMealName(
            todayEntry.breakfast_meal_id,
            todayEntry.breakfast_custom_meal
          ),
          mealId: todayEntry.breakfast_meal_id || null,
        },
        {
          slot: "Lunch",
          name: getMealName(
            todayEntry.lunch_meal_id,
            todayEntry.lunch_custom_meal
          ),
          mealId: todayEntry.lunch_meal_id || null,
        },
        {
          slot: "Dinner",
          name: getMealName(
            todayEntry.meal_id,
            todayEntry.custom_meal
          ),
          mealId: todayEntry.meal_id || null,
        },
      ].filter((meal) => meal.name)
    : [];

  const upcomingDinners = entries
    .filter(
      (entry) =>
        entry.planned_date > today &&
        entry.planned_date <= endDate
    )
    .map((entry) => ({
      date: entry.planned_date,
      day: formatDay(entry.planned_date, today),
      name: getMealName(entry.meal_id, entry.custom_meal),
      mealId: entry.meal_id || null,
    }))
    .filter((meal) => meal.name);

  return {
    today: todayMeals,
    upcomingDinners,
  };
}
