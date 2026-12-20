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
    {
      slot: "breakfast",
      mealId: entry.breakfast_meal_id,
    },
    {
      slot: "lunch",
      mealId: entry.lunch_meal_id,
    },
    {
      slot: "dinner",
      mealId: entry.meal_id,
    },
  ];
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

  // Refresh when the user returns to the app or switches back to this tab.
  useEffect(() => {
    if (!householdId) return undefined;

    function handleFocus() {
      refresh();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [householdId, refresh]);

  const itemStateMap = useMemo(() => {
    return new Map(
      itemStates.map((state) => [state.item_key, state])
    );
  }, [itemStates]);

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
          if (
            ingredient.ingredient_type?.toLowerCase() === "pantry"
          ) {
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
            type: "meal",
            name: ingredient.name,
            quantity: ingredient.quantity ?? "",
            unit: ingredient.unit ?? "",
            aisle: ingredient.aisle?.trim() || "Other",
            mealName: meal.name,
            plannedDate: entry.planned_date,
            mealSlot: slot,
            isChecked: Boolean(state?.is_checked),
            isDismissed: Boolean(state?.is_dismissed),
          });
        });
      });
    });

    const savedManualItems = manualItems.map((item) => {
      const itemKey = `manual:${item.id}`;
      const state = itemStateMap.get(itemKey);

      return {
        id: item.id,
        itemKey,
        type: "manual",
        name: item.name,
        quantity: item.quantity ?? "",
        unit: item.unit ?? "",
        aisle: item.aisle?.trim() || "Other",
        isChecked: Boolean(state?.is_checked),
        isDismissed: Boolean(state?.is_dismissed),
      };
    });

    return [...generatedItems, ...savedManualItems];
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

      if (!groups.has(aisle)) {
        groups.set(aisle, []);
      }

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
        items: aisleItems.sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
      }));
  }, [visibleItems]);

  const setDateRange = useCallback(
    async (startDate, endDate) => {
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
    },
    [householdId, cycle, refresh]
  );

  const addManualItem = useCallback(
    async (item) => {
      if (!householdId || !cycle) return;

      const savedItem = await addManualShoppingItem(
        householdId,
        cycle,
        item
      );

      await refresh();
      return savedItem;
    },
    [householdId, cycle, refresh]
  );

  const editManualItem = useCallback(
    async (itemId, item) => {
      if (!householdId || !cycle) return;

      const savedItem = await updateManualShoppingItem(
        householdId,
        cycle.cycle_id,
        itemId,
        item
      );

      await refresh();
      return savedItem;
    },
    [householdId, cycle, refresh]
  );

  const removeManualItem = useCallback(
    async (itemId) => {
      if (!householdId || !cycle) return;

      await deleteManualShoppingItem(
        householdId,
        cycle.cycle_id,
        itemId
      );

      await refresh();
    },
    [householdId, cycle, refresh]
  );

  const updateItemState = useCallback(
    async (item, changes) => {
      if (!householdId || !cycle) return;

      const currentState = itemStateMap.get(item.itemKey);

      const nextState = {
        is_checked:
          changes.is_checked ?? Boolean(currentState?.is_checked),
        is_dismissed:
          changes.is_dismissed ?? Boolean(currentState?.is_dismissed),
      };

      await saveShoppingItemState(
        householdId,
        cycle,
        item.itemKey,
        nextState
      );

      setItemStates((current) => {
        const next = current.filter(
          (state) => state.item_key !== item.itemKey
        );

        next.push({
          household_id: householdId,
          cycle_id: cycle.cycle_id,
          week_start: cycle.start_date,
          item_key: item.itemKey,
          is_checked: nextState.is_checked,
          is_dismissed: nextState.is_dismissed,
        });

        return next;
      });
    },
    [householdId, cycle, itemStateMap]
  );

  const toggleChecked = useCallback(
    async (item) => {
      await updateItemState(item, {
        is_checked: !item.isChecked,
      });
    },
    [updateItemState]
  );

  const dismissItem = useCallback(
    async (item) => {
      await updateItemState(item, {
        is_dismissed: true,
      });
    },
    [updateItemState]
  );

  const restoreItem = useCallback(
    async (item) => {
      await updateItemState(item, {
        is_dismissed: false,
      });
    },
    [updateItemState]
  );

  const finishShopping = useCallback(async () => {
    if (!householdId || !cycle) return;

    const updatedCycle = await completeShoppingCycle(
      householdId,
      cycle
    );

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