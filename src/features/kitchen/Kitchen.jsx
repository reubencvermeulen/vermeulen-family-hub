import { useState } from "react";
import useKitchenData from "./hooks/useKitchenData";
import useKitchenCalendar from "./hooks/useKitchenCalendar";
import useShoppingList from "./hooks/useShoppingList";
import KitchenMeals from "./components/KitchenMeals";
import KitchenRecipe from "./components/KitchenRecipe";
import KitchenMealEditor from "./components/KitchenMealEditor";
import KitchenCalendar from "./components/KitchenCalendar";
import KitchenShoppingList from "./components/KitchenShoppingList";
import "./styles/kitchen.css";

export default function Kitchen({ householdId }) {
  const {
    meals,
    loading,
    error,
    refreshMeals,
    foodCategories,
    measurementUnits,
  } = useKitchenData(householdId);

  const calendar = useKitchenCalendar(householdId, meals);
  const shopping = useShoppingList(householdId, meals);

  const [activeTab, setActiveTab] = useState("calendar");
  const [selectedMeal, setSelectedMeal] = useState(null);
  const [editingMeal, setEditingMeal] = useState(undefined);
  const [addMealRequest, setAddMealRequest] = useState(null);

  async function handleSaved() {
    setEditingMeal(undefined);
    setSelectedMeal(null);
    await refreshMeals();
  }

  async function handleDeleted() {
    setEditingMeal(undefined);
    setSelectedMeal(null);
    await refreshMeals();
  }

  function handleAddToCalendar(meal) {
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
        <div>
          <div className="kitchen-eyebrow">FAMILY HUB</div>
          <h1>Family Kitchen</h1>
          <p>
            Plan your household's meals and manage your collection
            of recipes.
          </p>
        </div>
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
        <KitchenMealEditor
          householdId={householdId}
          meal={editingMeal}
          foodCategories={foodCategories}
          measurementUnits={measurementUnits}
          onCancel={() => setEditingMeal(undefined)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      ) : selectedMeal ? (
        <KitchenRecipe
          meal={selectedMeal}
          onBack={() => setSelectedMeal(null)}
          onAddToCalendar={handleAddToCalendar}
        />
      ) : (
        <>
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
            />
          ) : (
            <KitchenShoppingList shopping={shopping} />
          )}
        </>
      )}
    </div>
  );
}