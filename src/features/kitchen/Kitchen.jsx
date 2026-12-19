
import { useState } from "react";
import useKitchenData from "./hooks/useKitchenData";
import KitchenMeals from "./components/KitchenMeals";
import KitchenRecipe from "./components/KitchenRecipe";
import "./styles/kitchen.css";

export default function Kitchen({ householdId }) {
  const { meals, loading, error, refreshMeals } =
    useKitchenData(householdId);

  const [selectedMeal, setSelectedMeal] = useState(null);

  const ingredientCount = meals.reduce(
    (total, meal) => total + (meal.meal_ingredients?.length ?? 0),
    0
  );

  return (
    <div className="kitchen-page">
      <div className="kitchen-page-header">
        <div>
          <div className="kitchen-eyebrow">FAMILY HUB</div>
          <h1>Family Kitchen</h1>
          <p>Your household's shared collection of meals and recipes.</p>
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
      ) : selectedMeal ? (
        <KitchenRecipe
          meal={selectedMeal}
          onBack={() => setSelectedMeal(null)}
        />
      ) : (
        <>
          <div className="kitchen-summary">
            <div className="kitchen-summary-card">
              <span className="kitchen-summary-label">SAVED MEALS</span>
              <strong>{meals.length}</strong>
            </div>

            <div className="kitchen-summary-card">
              <span className="kitchen-summary-label">INGREDIENTS</span>
              <strong>{ingredientCount}</strong>
            </div>
          </div>

          <KitchenMeals
            meals={meals}
            onSelectMeal={setSelectedMeal}
          />
        </>
      )}
    </div>
  );
}
