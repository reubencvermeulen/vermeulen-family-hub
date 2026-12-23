import { supabase } from "../supabase/client";

function throwIfError(error) {
  if (error) throw error;
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);

  return getLocalDateKey(date);
}

function normalizeItemName(name) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export { getLocalDateKey, addDays, normalizeItemName };

/**
 * Returns the household's current shopping cycle.
 * Creates the first cycle if the household does not have one yet.
 */
export async function getOrCreateShoppingCycle(householdId) {
  if (!householdId) {
    throw new Error("A household is required to load the shopping list.");
  }

  const { data: existingCycle, error: selectError } = await supabase
    .from("household_shopping_cycles")
    .select("household_id, cycle_id, start_date, end_date, updated_at")
    .eq("household_id", householdId)
    .maybeSingle();

  throwIfError(selectError);

  if (existingCycle) return existingCycle;

  const { data: newCycle, error: insertError } = await supabase
    .from("household_shopping_cycles")
    .insert({ household_id: householdId })
    .select("household_id, cycle_id, start_date, end_date, updated_at")
    .single();

  // Another device may have created the first cycle at the same time.
  if (insertError?.code === "23505") {
    const { data: concurrentCycle, error: retryError } = await supabase
      .from("household_shopping_cycles")
      .select("household_id, cycle_id, start_date, end_date, updated_at")
      .eq("household_id", householdId)
      .single();

    throwIfError(retryError);
    return concurrentCycle;
  }

  throwIfError(insertError);
  return newCycle;
}

/**
 * Loads all shopping data for the current cycle and selected date range.
 * Manual items are loaded by cycle_id, not start_date, so changing dates
 * does not remove manually added items.
 */
export async function getShoppingData(householdId, cycle) {
  if (!householdId || !cycle?.cycle_id) {
    throw new Error("The shopping cycle has not been initialized.");
  }

  const [calendarResult, manualResult, stateResult, historyResult] =
    await Promise.all([
      supabase
        .from("calendar_entries")
        .select(
          [
            "planned_date",
            "breakfast_meal_id",
            "lunch_meal_id",
            "meal_id",
          ].join(", ")
        )
        .eq("household_id", householdId)
        .gte("planned_date", cycle.start_date)
        .lte("planned_date", cycle.end_date)
        .order("planned_date", { ascending: true }),

      supabase
        .from("manual_shopping_items")
        .select(
          "id, household_id, week_start, name, quantity, unit, aisle, created_at, cycle_id"
        )
        .eq("household_id", householdId)
        .eq("cycle_id", cycle.cycle_id)
        .order("created_at", { ascending: true }),

      supabase
        .from("shopping_item_states")
        .select(
          "household_id, week_start, item_key, is_checked, is_dismissed, cycle_id"
        )
        .eq("household_id", householdId)
        .eq("cycle_id", cycle.cycle_id)
        .eq("week_start", cycle.start_date),

      supabase
        .from("household_manual_shopping_history")
        .select("id, household_id, name, normalized_name, unit, aisle, last_used_at")
        .eq("household_id", householdId)
        .order("last_used_at", { ascending: false })
        .limit(40),
    ]);

  throwIfError(calendarResult.error);
  throwIfError(manualResult.error);
  throwIfError(stateResult.error);
  throwIfError(historyResult.error);

  return {
    calendarEntries: calendarResult.data ?? [],
    manualItems: manualResult.data ?? [],
    itemStates: stateResult.data ?? [],
    history: historyResult.data ?? [],
  };
}

/**
 * Saves the selected shopping date range.
 * The existing cycle_id is deliberately preserved.
 */
export async function saveShoppingDateRange(
  householdId,
  cycleId,
  startDate,
  endDate
) {
  if (!startDate || !endDate || endDate < startDate) {
    throw new Error("Choose a valid shopping date range.");
  }

  const { data, error } = await supabase
    .from("household_shopping_cycles")
    .update({
      start_date: startDate,
      end_date: endDate,
      updated_at: new Date().toISOString(),
    })
    .eq("household_id", householdId)
    .eq("cycle_id", cycleId)
    .select("household_id, cycle_id, start_date, end_date, updated_at")
    .single();

  throwIfError(error);
  return data;
}

/**
 * Adds a manual item and remembers its name for future autocomplete.
 */
export async function addManualShoppingItem(
  householdId,
  cycle,
  item
) {
  const name = item.name?.trim().replace(/\s+/g, " ");

  if (!name) {
    throw new Error("Enter an item name.");
  }

  const { data, error } = await supabase
    .from("manual_shopping_items")
    .insert({
      household_id: householdId,
      cycle_id: cycle.cycle_id,
      week_start: cycle.start_date,
      name,
      quantity: item.quantity?.trim() || null,
      unit: item.unit?.trim() || null,
      aisle: item.aisle?.trim() || null,
    })
    .select(
      "id, household_id, week_start, name, quantity, unit, aisle, created_at, cycle_id"
    )
    .single();

  throwIfError(error);

  await rememberManualShoppingItem(householdId, {
    name,
    unit: item.unit,
    aisle: item.aisle,
  });

  return data;
}

/**
 * Updates a manual item without changing its history record.
 */
export async function updateManualShoppingItem(
  householdId,
  cycleId,
  itemId,
  item
) {
  const name = item.name?.trim().replace(/\s+/g, " ");

  if (!name) {
    throw new Error("Enter an item name.");
  }

  const { data, error } = await supabase
    .from("manual_shopping_items")
    .update({
      name,
      quantity: item.quantity?.trim() || null,
      unit: item.unit?.trim() || null,
      aisle: item.aisle?.trim() || null,
    })
    .eq("household_id", householdId)
    .eq("cycle_id", cycleId)
    .eq("id", itemId)
    .select(
      "id, household_id, week_start, name, quantity, unit, aisle, created_at, cycle_id"
    )
    .single();

  throwIfError(error);

  await rememberManualShoppingItem(householdId, {
    name,
    unit: item.unit,
    aisle: item.aisle,
  });

  return data;
}

export async function deleteManualShoppingItem(
  householdId,
  cycleId,
  itemId
) {
  const { error } = await supabase
    .from("manual_shopping_items")
    .delete()
    .eq("household_id", householdId)
    .eq("cycle_id", cycleId)
    .eq("id", itemId);

  throwIfError(error);
}

/**
 * Stores a reusable manual-item suggestion.
 * The unique household/name index prevents duplicate suggestions.
 */
export async function rememberManualShoppingItem(householdId, item) {
  const cleanName = String(item?.name ?? "").trim().replace(/\s+/g, " ");
  const normalizedName = normalizeItemName(cleanName);

  if (!cleanName || !normalizedName) return;

  const { error } = await supabase
    .from("household_manual_shopping_history")
    .upsert(
      {
        household_id: householdId,
        name: cleanName,
        normalized_name: normalizedName,
        unit: item.unit?.trim() || null,
        aisle: item.aisle?.trim() || null,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: "household_id,normalized_name" }
    );

  throwIfError(error);
}

/**
 * Saves the checked/dismissed state for a generated or manual item.
 */
export async function saveShoppingItemState(
  householdId,
  cycle,
  itemKey,
  changes
) {
  const { error } = await supabase
    .from("shopping_item_states")
    .upsert(
      {
        household_id: householdId,
        cycle_id: cycle.cycle_id,
        week_start: cycle.start_date,
        item_key: itemKey,
        is_checked: changes.is_checked ?? false,
        is_dismissed: changes.is_dismissed ?? false,
      },
      {
        onConflict: "household_id,cycle_id,item_key",
      }
    );

  throwIfError(error);
}

/**
 * Completes the current shopping trip.
 *
 * Manual items and item states are cleared. The reusable autocomplete
 * history and the cycle itself are preserved.
 */
export async function completeShoppingCycle(householdId, cycle) {
  const [manualResult, stateResult] = await Promise.all([
    supabase
      .from("manual_shopping_items")
      .delete()
      .eq("household_id", householdId)
      .eq("cycle_id", cycle.cycle_id),

    supabase
      .from("shopping_item_states")
      .delete()
      .eq("household_id", householdId)
      .eq("cycle_id", cycle.cycle_id),
  ]);

  throwIfError(manualResult.error);
  throwIfError(stateResult.error);

  const today = getLocalDateKey();

  const { data, error } = await supabase
    .from("household_shopping_cycles")
    .update({
      start_date: today,
      end_date: addDays(today, 7),
      updated_at: new Date().toISOString(),
    })
    .eq("household_id", householdId)
    .eq("cycle_id", cycle.cycle_id)
    .select("household_id, cycle_id, start_date, end_date, updated_at")
    .single();

  throwIfError(error);
  return data;
}