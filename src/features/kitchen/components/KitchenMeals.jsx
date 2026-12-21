
import { useMemo, useState } from "react";

const MEAL_TYPE_FILTERS = [
  "All",
  "Breakfast",
  "Lunch",
  "Dinner",
];

export default function KitchenMeals({
  meals,
  onSelectMeal,
  onAddMeal,
  onEditMeal,
  onAddToCalendar,
  onRateMeal,
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [mealTypeFilter, setMealTypeFilter] = useState("All");
  const [ratingPickerMealId, setRatingPickerMealId] = useState(null);
  const [savingRatings, setSavingRatings] = useState({});
  const [ratingErrors, setRatingErrors] = useState({});

  const categories = useMemo(() => {
    const values = meals.flatMap((meal) =>
      meal.food_categories?.length
        ? meal.food_categories
        : meal.category
          ? [meal.category]
          : []
    );

    return [
      "All",
      ...new Set(values.filter(Boolean)),
    ].sort((a, b) => {
      if (a === "All") return -1;
      return a.localeCompare(b);
    });
  }, [meals]);

  const filteredMeals = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return meals.filter((meal) => {
      const mealCategories = meal.food_categories?.length
        ? meal.food_categories
        : meal.category
          ? [meal.category]
          : [];

      const matchesSearch =
        !searchTerm ||
        meal.name?.toLowerCase().includes(searchTerm) ||
        meal.notes?.toLowerCase().includes(searchTerm) ||
        meal.theme?.toLowerCase().includes(searchTerm) ||
        meal.meal_ingredients?.some((ingredient) =>
          ingredient.name?.toLowerCase().includes(searchTerm)
        );

      const matchesCategory =
        categoryFilter === "All" ||
        mealCategories.includes(categoryFilter);

      const matchesMealType =
        mealTypeFilter === "All" ||
        (meal.meal_types ?? []).some(
          (type) =>
            type.toLowerCase() === mealTypeFilter.toLowerCase()
        );

      return (
        matchesSearch &&
        matchesCategory &&
        matchesMealType
      );
    });
  }, [meals, search, categoryFilter, mealTypeFilter]);

  const hasActiveFilters =
    Boolean(search) ||
    categoryFilter !== "All" ||
    mealTypeFilter !== "All";

  function clearFilters() {
    setSearch("");
    setCategoryFilter("All");
    setMealTypeFilter("All");
  }

  async function handleRating(meal, rating) {
    if (!onRateMeal || savingRatings[meal.id]) {
      return;
    }

    setSavingRatings((current) => ({
      ...current,
      [meal.id]: true,
    }));

    setRatingErrors((current) => ({
      ...current,
      [meal.id]: "",
    }));

    try {
      await onRateMeal(meal.id, rating);
      setRatingPickerMealId(null);
    } catch (error) {
      console.error("Could not save meal rating:", error);

      setRatingErrors((current) => ({
        ...current,
        [meal.id]:
          error.message || "Could not save rating. Please try again.",
      }));
    } finally {
      setSavingRatings((current) => ({
        ...current,
        [meal.id]: false,
      }));
    }
  }

  return (
    <section className="kitchen-meals">
      <div className="kitchen-meals-toolbar">
        <div className="kitchen-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search meals or ingredients..."
            aria-label="Search meals or ingredients"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(event) =>
            setCategoryFilter(event.target.value)
          }
          aria-label="Filter meals by food category"
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category === "All"
                ? "All categories"
                : category}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="kitchen-add-meal-button"
          onClick={onAddMeal}
        >
          + Add Meal
        </button>
      </div>

      <div
        className="kitchen-meal-type-filters"
        role="group"
        aria-label="Filter saved meals by meal type"
      >
        {MEAL_TYPE_FILTERS.map((type) => (
          <button
            key={type}
            type="button"
            className={
              mealTypeFilter === type ? "active" : ""
            }
            onClick={() => setMealTypeFilter(type)}
            aria-pressed={mealTypeFilter === type}
          >
            {type}
          </button>
        ))}
      </div>

      <div className="kitchen-results-heading">
        <span>
          {filteredMeals.length}{" "}
          {filteredMeals.length === 1 ? "meal" : "meals"}
        </span>

        {hasActiveFilters && (
          <button type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {filteredMeals.length === 0 ? (
        <div className="kitchen-empty">
          <div className="kitchen-empty-icon">⌕</div>
          <h3>No meals found</h3>
          <p>
            {meals.length === 0
              ? "Start building your family collection by adding your first meal."
              : "Try another search or adjust your filters."}
          </p>

          {meals.length === 0 && (
            <button
              type="button"
              className="kitchen-add-meal-button"
              onClick={onAddMeal}
            >
              + Add Your First Meal
            </button>
          )}
        </div>
      ) : (
        <div className="kitchen-meal-grid">
          {filteredMeals.map((meal) => {
            const ingredients = meal.meal_ingredients ?? [];
            const hasImage = Boolean(
              meal.display_image_url || meal.image_url
            );
            const hasRating = meal.rating != null;
            const isRatingPickerOpen =
              ratingPickerMealId === meal.id;
            const isSavingRating = Boolean(
              savingRatings[meal.id]
            );

            const foodCategories = meal.food_categories?.length
              ? meal.food_categories
              : [meal.category || "Other"];

            return (
              <article
                className="kitchen-meal-card"
                key={meal.id}
              >
                {hasImage ? (
                  <>
                    <img
                      className="kitchen-meal-card-image"
                      src={
                        meal.display_image_url || meal.image_url
                      }
                      alt={meal.name}
                      loading="lazy"
                    />

                    {hasRating ? (
                      <div
                        className="kitchen-meal-rating"
                        role="group"
                        aria-label={`Rating for ${meal.name}: ${meal.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`kitchen-meal-rating-star ${
                              star <= meal.rating ? "is-active" : ""
                            }`}
                            onClick={() =>
                              handleRating(meal, star)
                            }
                            disabled={isSavingRating}
                            aria-label={`Rate ${meal.name} ${star} out of 5 stars`}
                            aria-pressed={star === meal.rating}
                            title={`${star} out of 5 stars`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="kitchen-meal-rating">
                        {isRatingPickerOpen ? (
                          [1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              className="kitchen-meal-rating-star"
                              onClick={() =>
                                handleRating(meal, star)
                              }
                              disabled={isSavingRating}
                              aria-label={`Rate ${meal.name} ${star} out of 5 stars`}
                              title={`${star} out of 5 stars`}
                            >
                              ★
                            </button>
                          ))
                        ) : (
                          <button
                            type="button"
                            className="kitchen-meal-rate-trigger"
                            onClick={() =>
                              setRatingPickerMealId(meal.id)
                            }
                            disabled={isSavingRating}
                            aria-label={`Rate ${meal.name}`}
                          >
                            Rate
                          </button>
                        )}
                      </div>
                    )}

                    {ratingErrors[meal.id] && (
                      <div
                        className="kitchen-meal-rating-error"
                        role="alert"
                      >
                        {ratingErrors[meal.id]}
                      </div>
                    )}
                  </>
                ) : null}

                <div className="kitchen-meal-card-content">
                  <div className="kitchen-meal-type-row">
                    {(meal.meal_types ?? []).map((type) => (
                      <span
                        className="kitchen-meal-type"
                        key={type}
                      >
                        {type}
                      </span>
                    ))}
                  </div>

                  <h3>{meal.name}</h3>

                  {meal.theme && (
                    <div className="kitchen-meal-theme">
                      {meal.theme}
                    </div>
                  )}

                  {meal.notes && <p>{meal.notes}</p>}

                  {ingredients.length > 0 && (
                    <div className="kitchen-card-ingredients">
                      <div className="kitchen-card-ingredients-heading">
                        Ingredients ({ingredients.length})
                      </div>

                      <ul>
                        {ingredients.map((ingredient) => (
                          <li key={ingredient.id}>
                            <span>{ingredient.name}</span>
                            <span>
                              {[
                                ingredient.quantity,
                                ingredient.unit,
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="kitchen-meal-actions">
                  <button
                    type="button"
                    className="kitchen-secondary-button"
                    onClick={() => onSelectMeal(meal)}
                  >
                    View Recipe
                  </button>

                  <button
                    type="button"
                    className="kitchen-secondary-button"
                    onClick={() => onAddToCalendar?.(meal)}
                  >
                    Add to Calendar
                  </button>

                  <button
                    type="button"
                    className="kitchen-secondary-button"
                    onClick={() => onEditMeal(meal)}
                  >
                    Edit Meal
                  </button>
                </div>

                <div className="kitchen-meal-category-list">
                  {foodCategories.map((category) => (
                    <span key={category}>{category}</span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
