
import { useEffect, useState } from "react";
import useKitchenData from "./hooks/useKitchenData";
import useKitchenCalendar from "./hooks/useKitchenCalendar";
import useShoppingList from "./hooks/useShoppingList";
import KitchenMeals from "./components/KitchenMeals";
import KitchenRecipe from "./components/KitchenRecipe";
import KitchenMealEditor from "./components/KitchenMealEditor";
import KitchenCalendar from "./components/KitchenCalendar";
import KitchenShoppingList from "./components/KitchenShoppingList";
import "./styles/kitchen.css";

export default function Kitchen({
  householdId,
  requestedMealId = null,
  onRequestedMealOpened,
}) {
  const {
    meals,
    loading,
    error,
    refreshMeals,
    updateMealRating,
    foodCategories,
    measurementUnits,
  } = useKitchenData(householdId);

  const calendar = useKitchenCalendar(householdId, meals);
  const shopping = useShoppingList(householdId, meals);

  const themeOptions = [
    ...new Set([
      ...Object.values(calendar.weeklyThemes || {}),
      ...meals.map((meal) => meal.theme),
    ]),
  ]
    .map((theme) => theme?.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  const storageKey = `family-kitchen-active-tab-${householdId || "default"}`;
  const editorKey = `family-kitchen-editor-${householdId || "default"}`;

  const [activeTab, setActiveTab] = useState(() => {
    const savedTab = localStorage.getItem(storageKey);

    return ["calendar", "meals", "shopping"].includes(savedTab)
      ? savedTab
      : "calendar";
  });

  const [selectedMeal, setSelectedMeal] = useState(null);

  const [editingMeal, setEditingMeal] = useState(() => {
    try {
      const savedEditor = JSON.parse(
        localStorage.getItem(editorKey) || "null"
      );

      if (!savedEditor?.isOpen) return undefined;

      if (savedEditor.mealId) {
        return { id: savedEditor.mealId };
      }

      return null;
    } catch {
      return undefined;
    }
  });

  const [addMealRequest, setAddMealRequest] = useState(null);

  useEffect(() => {
    localStorage.setItem(storageKey, activeTab);
  }, [storageKey, activeTab]);

  useEffect(() => {
    if (editingMeal === undefined) {
      localStorage.removeItem(editorKey);
      return;
    }

    localStorage.setItem(
      editorKey,
      JSON.stringify({
        isOpen: true,
        mealId: editingMeal?.id || null,
      })
    );
  }, [editorKey, editingMeal]);

  // Resolve a restored meal ID to its complete saved record.
  useEffect(() => {
    if (loading || editingMeal === undefined || !editingMeal?.id) {
      return;
    }

    const completeMeal = meals.find(
      (item) => item.id === editingMeal.id
    );

    if (completeMeal && completeMeal !== editingMeal) {
      setEditingMeal(completeMeal);
    }
  }, [loading, meals, editingMeal]);

  // Open a recipe requested by the Dashboard.
  useEffect(() => {
    if (!requestedMealId || loading) return;

    const requestedMeal = meals.find(
      (meal) => meal.id === requestedMealId
    );

    if (requestedMeal) {
      localStorage.removeItem(editorKey);
      setEditingMeal(undefined);
      setActiveTab("meals");
      setSelectedMeal(requestedMeal);
    }

    onRequestedMealOpened?.();
  }, [
    requestedMealId,
    loading,
    meals,
    editorKey,
    onRequestedMealOpened,
  ]);

  const editorMeal =
    editingMeal?.id
      ? meals.find((item) => item.id === editingMeal.id) || null
      : editingMeal;

  const editorReady =
    editingMeal !== undefined &&
    (!editingMeal?.id || Boolean(editorMeal));

  async function handleSaved() {
    localStorage.removeItem(editorKey);
    setEditingMeal(undefined);
    setSelectedMeal(null);
    await refreshMeals();
  }

  async function handleDeleted() {
    localStorage.removeItem(editorKey);
    setEditingMeal(undefined);
    setSelectedMeal(null);
    await refreshMeals();
  }

  function handleCancelEditor() {
    localStorage.removeItem(editorKey);
    setEditingMeal(undefined);
  }

  function handleAddToCalendar(meal) {
    localStorage.removeItem(editorKey);
    setSelectedMeal(null);
    setEditingMeal(undefined);
    setActiveTab("calendar");
    setAddMealRequest({
      meal,
      requestId: Date.now(),
    });
  }

  function handleAddMealRequestHandled() {
    setAddMealRequest(null);
  }

  return (
    <div className="kitchen-page">
      <div className="kitchen-page-header">
        <div className="kitchen-page-heading">
          <h1 className="hub-page-title">Family Kitchen</h1>
          <p>
            Plan your family's meals and manage your recipes.
          </p>
        </div>

        {!loading && !error && editingMeal === undefined && !selectedMeal && (
          <nav className="kitchen-main-tabs" aria-label="Kitchen sections">
            <button
              type="button"
              className={activeTab === "calendar" ? "active" : ""}
              onClick={() => setActiveTab("calendar")}
            >
              Meal Calendar
            </button>

            <button
              type="button"
              className={activeTab === "meals" ? "active" : ""}
              onClick={() => setActiveTab("meals")}
            >
              Saved Meals
            </button>

            <button
              type="button"
              className={activeTab === "shopping" ? "active" : ""}
              onClick={() => setActiveTab("shopping")}
            >
              Shopping List
            </button>
          </nav>
        )}
      </div>

      {loading ? (
        <div className="kitchen-status">
          <div className="kitchen-spinner" />
          <p>Loading your family meals...</p>
        </div>
      ) : error ? (
        <div className="kitchen-error">
          <h3>We couldn't load your meals</h3>
          <p>{error}</p>
          <button type="button" onClick={refreshMeals}>
            Try again
          </button>
        </div>
      ) : editingMeal !== undefined ? (
        editorReady ? (
          <KitchenMealEditor
            key={editingMeal?.id || "new-meal"}
            householdId={householdId}
            meal={editorMeal}
            foodCategories={foodCategories}
            measurementUnits={measurementUnits}
            themes={themeOptions}
            onCancel={handleCancelEditor}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
          />
        ) : (
          <div className="kitchen-status">
            <div className="kitchen-spinner" />
            <p>Restoring your meal...</p>
          </div>
        )
      ) : selectedMeal ? (
        <KitchenRecipe
          meal={selectedMeal}
          onBack={() => setSelectedMeal(null)}
          onAddToCalendar={handleAddToCalendar}
        />
      ) : (
        <>
          {activeTab === "calendar" ? (
            <KitchenCalendar
              meals={meals}
              calendar={calendar}
              addMealRequest={addMealRequest}
              onAddMealRequestHandled={handleAddMealRequestHandled}
            />
          ) : activeTab === "meals" ? (
            <KitchenMeals
              meals={meals}
              onSelectMeal={setSelectedMeal}
              onAddMeal={() => setEditingMeal(null)}
              onEditMeal={(meal) => setEditingMeal(meal)}
              onAddToCalendar={handleAddToCalendar}
              onRateMeal={updateMealRating}
            />
          ) : (
            <KitchenShoppingList shopping={shopping} measurementUnits={measurementUnits} />
          )}
        </>
      )}
    </div>
  );
}
