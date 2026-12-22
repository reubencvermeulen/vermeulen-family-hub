
import { useCallback, useEffect, useState } from "react";
import { getDashboardKitchenPlan } from "../../services/kitchen/dashboardKitchenService";

function FamilyKitchenWidget({
  householdId,
  navigateTo,
  onSelectMeal,
}) {
  const [plan, setPlan] = useState({
    today: [],
    upcomingDinners: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPlan = useCallback(async () => {
    if (!householdId) {
      setPlan({ today: [], upcomingDinners: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await getDashboardKitchenPlan(householdId);
      setPlan(result);
    } catch (loadError) {
      console.error("Family Kitchen widget error:", loadError);
      setError("We couldn't load the meal plan.");
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  useEffect(() => {
    function handleFocus() {
      loadPlan();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadPlan();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [loadPlan]);

  function handleWidgetClick(event) {
    // Meal buttons handle their own clicks.
    if (event.target.closest("button")) return;

    navigateTo("kitchen");
  }

  function handleWidgetKeyDown(event) {
    if (event.target !== event.currentTarget) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      navigateTo("kitchen");
    }
  }

  function handleMealClick(event, meal) {
    event.stopPropagation();

    if (meal.mealId) {
      onSelectMeal(meal.mealId);
    } else {
      navigateTo("kitchen");
    }
  }

  return (
    <section
      className="dashboard-widget family-kitchen-widget"
      onClick={handleWidgetClick}
      onKeyDown={handleWidgetKeyDown}
      tabIndex={0}
      aria-label="Family Kitchen meal plan. Open Family Kitchen."
    >
      <div className="widget-top">
        <div className="module-icon" aria-hidden="true">
          ♨
        </div>

        <button
          type="button"
          className="widget-link family-kitchen-view-link"
          onClick={(event) => {
            event.stopPropagation();
            navigateTo("kitchen");
          }}
        >
          View Kitchen →
        </button>
      </div>

      <div className="widget-title">Family Kitchen</div>

      {loading ? (
        <p className="family-kitchen-widget-message">
          Loading your meals...
        </p>
      ) : error ? (
        <div className="family-kitchen-widget-empty">
          <p className="family-kitchen-widget-message">{error}</p>
          <button
            type="button"
            className="family-kitchen-retry"
            onClick={(event) => {
              event.stopPropagation();
              loadPlan();
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="family-kitchen-today">
            <div className="family-kitchen-section-label">
              TODAY
            </div>

            {plan.today.length > 0 ? (
              <div className="family-kitchen-today-list">
                {plan.today.map((meal) => (
                  <div
                    className="family-kitchen-today-item"
                    key={meal.slot}
                  >
                    <span className="family-kitchen-meal-slot">
                      {meal.slot}
                    </span>

                    <button
                      type="button"
                      className="family-kitchen-meal-link"
                      onClick={(event) =>
                        handleMealClick(event, meal)
                      }
                      title={
                        meal.mealId
                          ? `Open ${meal.name} recipe`
                          : "Open Family Kitchen"
                      }
                    >
                      {meal.name}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="family-kitchen-widget-message">
                No meals planned for today.
              </p>
            )}
          </div>

          {plan.upcomingDinners.length > 0 && (
            <div className="family-kitchen-upcoming">
              <div className="family-kitchen-section-label">
                UPCOMING DINNERS
              </div>

              <div className="family-kitchen-upcoming-list">
                {plan.upcomingDinners.map((meal) => (
                  <div
                    className="family-kitchen-upcoming-item"
                    key={meal.date}
                  >
                    <span className="family-kitchen-upcoming-day">
                      {meal.day}
                    </span>

                    <button
                      type="button"
                      className="family-kitchen-meal-link"
                      onClick={(event) =>
                        handleMealClick(event, meal)
                      }
                      title={
                        meal.mealId
                          ? `Open ${meal.name} recipe`
                          : "Open Family Kitchen"
                      }
                    >
                      {meal.name}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {plan.today.length === 0 &&
            plan.upcomingDinners.length === 0 && (
              <p className="family-kitchen-widget-message">
                No meals planned yet. Open Family Kitchen to get started.
              </p>
            )}
        </>
      )}
    </section>
  );
}

export default FamilyKitchenWidget;
