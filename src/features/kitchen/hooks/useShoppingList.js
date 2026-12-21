
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addManualShoppingItem,
  completeShoppingCycle,
  deleteManualShoppingItem,
  getOrCreateShoppingCycle,
  getShoppingData,
  saveShoppingDateRange,
  saveShoppingItemState,
  updateManualShoppingItem,
} from "../../../services/kitchen/shoppingService";

function makeMealItemKey(date, slot, ingredientId) {
  return `meal:${date}:${slot}:${ingredientId}`;
}

function getMealSlots(entry) {
  return [
    { slot: "breakfast", mealId: entry.breakfast_meal_id },
    { slot: "lunch", mealId: entry.lunch_meal_id },
    { slot: "dinner", mealId: entry.meal_id },
  ];
}

function normalizeName(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function normalizeUnit(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

// Accept simple whole numbers, decimals and fractions.
// Leave ranges, text quantities and mixed expressions unchanged.
function parseQuantity(value) {
  const text = String(value ?? "").trim();

  if (!text) return null;

  const fraction = text.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return Number(fraction[1]) / denominator;
  }

  const mixedFraction = text.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedFraction) {
    const denominator = Number(mixedFraction[3]);
    if (!denominator) return null;
    return Number(mixedFraction[1]) +
      Number(mixedFraction[2]) / denominator;
  }

  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;

  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function formatQuantity(number) {
  if (Number.isInteger(number)) return String(number);

  return String(Number(number.toFixed(3)));
}

function combineQuantities(items) {
  const amounts = items
    .map((item) => ({
      quantity: String(item.quantity ?? "").trim(),
      unit: String(item.unit ?? "").trim(),
      numeric: parseQuantity(item.quantity),
    }))
    .filter((amount) => amount.quantity || amount.unit);

  if (amounts.length === 0) {
    return { quantity: "", unit: "", amountText: "" };
  }

  const units = new Set(amounts.map((amount) => normalizeUnit(amount.unit)));
  const allNumeric = amounts.every(
    (amount) => amount.numeric !== null
  );

  if (units.size === 1 && allNumeric) {
    const total = amounts.reduce(
      (sum, amount) => sum + amount.numeric,
      0
    );

    const unit = amounts[0].unit;

    return {
      quantity: formatQuantity(total),
      unit,
      amountText: [formatQuantity(total), unit].filter(Boolean).join(" "),
    };
  }

  // Keep incompatible or non-numeric amounts individually visible.
  const uniqueAmounts = [];
  const seen = new Set();

  amounts.forEach((amount) => {
    const label = [amount.quantity, amount.unit].filter(Boolean).join(" ");
    const key = label.toLowerCase();

    if (label && !seen.has(key)) {
      seen.add(key);
      uniqueAmounts.push(label);
    }
  });

  return {
    quantity: "",
    unit: "",
    amountText: uniqueAmounts.join(" + "),
  };
}

export default function useShoppingList(householdId, meals = []) {
  const [cycle, setCycle] = useState(null);
  const [calendarEntries, setCalendarEntries] = useState([]);
  const [manualItems, setManualItems] = useState([]);
  const [itemStates, setItemStates] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!householdId) {
      setCycle(null);
      setCalendarEntries([]);
      setManualItems([]);
      setItemStates([]);
      setHistory([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const currentCycle = await getOrCreateShoppingCycle(householdId);
      const data = await getShoppingData(householdId, currentCycle);

      setCycle(currentCycle);
      setCalendarEntries(data.calendarEntries);
      setManualItems(data.manualItems);
      setItemStates(data.itemStates);
      setHistory(data.history);
    } catch (loadError) {
      console.error("Shopping list load error:", loadError);
      setError(loadError.message || "Unable to load the shopping list.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!householdId) return undefined;

    function handleFocus() {
      refresh();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") refresh();
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [householdId, refresh]);

  const itemStateMap = useMemo(
    () => new Map(itemStates.map((state) => [state.item_key, state])),
    [itemStates]
  );

  const items = useMemo(() => {
    if (!cycle) return [];

    const mealMap = new Map(meals.map((meal) => [meal.id, meal]));
    const generatedItems = [];

    calendarEntries.forEach((entry) => {
      getMealSlots(entry).forEach(({ slot, mealId }) => {
        if (!mealId) return;

        const meal = mealMap.get(mealId);
        if (!meal) return;

        (meal.meal_ingredients ?? []).forEach((ingredient) => {
          if (ingredient.ingredient_type?.toLowerCase() === "pantry") {
            return;
          }

          const itemKey = makeMealItemKey(
            entry.planned_date,
            slot,
            ingredient.id
          );

          const state = itemStateMap.get(itemKey);

          generatedItems.push({
            id: itemKey,
            itemKey,
            itemKeys: [itemKey],
            type: "meal",
            name: ingredient.name,
            quantity: ingredient.quantity ?? "",
            unit: ingredient.unit ?? "",
            amountText: [
              ingredient.quantity,
              ingredient.unit,
            ].filter(Boolean).join(" "),
            aisle: ingredient.aisle?.trim() || "Other",
            mealName: meal.name,
            mealNames: [meal.name],
            plannedDate: entry.planned_date,
            mealSlot: slot,
            isChecked: Boolean(state?.is_checked),
            isDismissed: Boolean(state?.is_dismissed),
          });
        });
      });
    });

    // Combine meal-linked ingredients by normalized name and aisle.
    // Manual items are deliberately kept separate.
    const combinedMap = new Map();

    generatedItems.forEach((item) => {
      const groupKey = `${normalizeName(item.name)}::${normalizeName(item.aisle)}`;

      if (!combinedMap.has(groupKey)) {
        combinedMap.set(groupKey, []);
      }

      combinedMap.get(groupKey).push(item);
    });

    const combinedMealItems = [...combinedMap.values()].map((group) => {
      const first = group[0];
      const quantities = combineQuantities(group);
      const mealNames = [...new Set(group.map((item) => item.mealName))];
      const itemKeys = group.flatMap((item) => item.itemKeys);

      return {
        ...first,
        id: `combined:${normalizeName(first.name)}:${normalizeName(first.aisle)}`,
        itemKey: itemKeys.join("|"),
        itemKeys,
        quantity: quantities.quantity,
        unit: quantities.unit,
        amountText: quantities.amountText,
        mealNames,
mealName: mealNames.join(", "),
mealSources: [
  ...new Set(
    group.map(
      (item) => `${item.mealName} · ${item.plannedDate}`
    )
  ),
].map((source) => {
  const [mealName, date] = source.split(" · ");
  const [year, month, day] = date.split("-").map(Number);

  return `${mealName} · ${new Date(
    year,
    month - 1,
    day
  ).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  })}`;
}),
plannedDates: [...new Set(group.map((item) => item.plannedDate))],
        isChecked: group.every((item) => item.isChecked),
        isDismissed: group.every((item) => item.isDismissed),
      };
    });

    const savedManualItems = manualItems.map((item) => {
      const itemKey = `manual:${item.id}`;
      const state = itemStateMap.get(itemKey);

      return {
        id: item.id,
        itemKey,
        itemKeys: [itemKey],
        type: "manual",
        name: item.name,
        quantity: item.quantity ?? "",
        unit: item.unit ?? "",
        amountText: [item.quantity, item.unit].filter(Boolean).join(" "),
        aisle: item.aisle?.trim() || "Other",
        isChecked: Boolean(state?.is_checked),
        isDismissed: Boolean(state?.is_dismissed),
      };
    });

    return [...combinedMealItems, ...savedManualItems];
  }, [cycle, meals, calendarEntries, manualItems, itemStateMap]);

  const visibleItems = useMemo(
    () => items.filter((item) => !item.isDismissed),
    [items]
  );

  const checkedCount = visibleItems.filter(
    (item) => item.isChecked
  ).length;

  const totalCount = visibleItems.length;

  const groupedItems = useMemo(() => {
    const groups = new Map();

    visibleItems.forEach((item) => {
      const aisle = item.aisle || "Other";

      if (!groups.has(aisle)) groups.set(aisle, []);
      groups.get(aisle).push(item);
    });

    return [...groups.entries()]
      .sort(([a], [b]) => {
        if (a === "Other") return 1;
        if (b === "Other") return -1;
        return a.localeCompare(b);
      })
      .map(([aisle, aisleItems]) => ({
        aisle,
        items: aisleItems.sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, [visibleItems]);

  const setDateRange = useCallback(async (startDate, endDate) => {
    if (!householdId || !cycle) return;

    setError("");

    try {
      const updatedCycle = await saveShoppingDateRange(
        householdId,
        cycle.cycle_id,
        startDate,
        endDate
      );

      setCycle(updatedCycle);
      await refresh();
    } catch (saveError) {
      console.error("Shopping date update error:", saveError);
      setError(saveError.message || "Unable to update the dates.");
      throw saveError;
    }
  }, [householdId, cycle, refresh]);

  const addManualItem = useCallback(async (item) => {
    if (!householdId || !cycle) return;

    const savedItem = await addManualShoppingItem(householdId, cycle, item);
    await refresh();
    return savedItem;
  }, [householdId, cycle, refresh]);

  const editManualItem = useCallback(async (itemId, item) => {
    if (!householdId || !cycle) return;

    const savedItem = await updateManualShoppingItem(
      householdId,
      cycle.cycle_id,
      itemId,
      item
    );

    await refresh();
    return savedItem;
  }, [householdId, cycle, refresh]);

  const removeManualItem = useCallback(async (itemId) => {
    if (!householdId || !cycle) return;

    await deleteManualShoppingItem(householdId, cycle.cycle_id, itemId);
    await refresh();
  }, [householdId, cycle, refresh]);

  const updateItemState = useCallback(async (item, changes) => {
    if (!householdId || !cycle) return;

    const keys = item.itemKeys?.length ? item.itemKeys : [item.itemKey];

    const updates = keys.map((itemKey) => {
      const currentState = itemStateMap.get(itemKey);

      return {
        itemKey,
        nextState: {
          is_checked:
            changes.is_checked ?? Boolean(currentState?.is_checked),
          is_dismissed:
            changes.is_dismissed ?? Boolean(currentState?.is_dismissed),
        },
      };
    });

    await Promise.all(
      updates.map(({ itemKey, nextState }) =>
        saveShoppingItemState(householdId, cycle, itemKey, nextState)
      )
    );

    setItemStates((current) => {
      const next = [...current];

      updates.forEach(({ itemKey, nextState }) => {
        const index = next.findIndex((state) => state.item_key === itemKey);
        const savedState = {
          household_id: householdId,
          cycle_id: cycle.cycle_id,
          week_start: cycle.start_date,
          item_key: itemKey,
          is_checked: nextState.is_checked,
          is_dismissed: nextState.is_dismissed,
        };

        if (index >= 0) next[index] = savedState;
        else next.push(savedState);
      });

      return next;
    });
  }, [householdId, cycle, itemStateMap]);

  const toggleChecked = useCallback(async (item) => {
    await updateItemState(item, {
      is_checked: !item.isChecked,
    });
  }, [updateItemState]);

  const dismissItem = useCallback(async (item) => {
    await updateItemState(item, { is_dismissed: true });
  }, [updateItemState]);

  const restoreItem = useCallback(async (item) => {
    await updateItemState(item, { is_dismissed: false });
  }, [updateItemState]);

  const finishShopping = useCallback(async () => {
    if (!householdId || !cycle) return;

    const updatedCycle = await completeShoppingCycle(householdId, cycle);
    setCycle(updatedCycle);
    await refresh();
  }, [householdId, cycle, refresh]);

  return {
    cycle,
    items,
    visibleItems,
    groupedItems,
    manualItems,
    history,
    loading,
    error,
    checkedCount,
    totalCount,
    refresh,
    setDateRange,
    addManualItem,
    editManualItem,
    removeManualItem,
    toggleChecked,
    dismissItem,
    restoreItem,
    finishShopping,
  };
}
