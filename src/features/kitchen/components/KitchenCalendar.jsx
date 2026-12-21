
import { useEffect, useMemo, useState } from "react";
import { toDateKey } from "../hooks/useKitchenCalendar";

const VIEW_STORAGE_KEY = "vermeulenKitchenCalendarView";
const MEAL_DATALIST_ID = "kitchen-calendar-saved-meals";

const SLOT_LABELS = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

const SLOT_FIELDS = {
  breakfast: {
    meal: "breakfast_meal_id",
    custom: "breakfast_custom_meal",
  },
  lunch: {
    meal: "lunch_meal_id",
    custom: "lunch_custom_meal",
  },
  dinner: {
    meal: "meal_id",
    custom: "custom_meal",
  },
};

function getMonthDates(year, month) {
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, index) => index + 1);
}

function getDateLabel(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getInitialView() {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) || "month";
  } catch {
    return "month";
  }
}

export default function KitchenCalendar({
  meals,
  calendar,
  addMealRequest,
  onAddMealRequestHandled,
}) {
  const {
    entries,
    loading,
    error,
    saving,
    weekdays,
    saveEntry,
    deleteEntry,
    addMealToDate,
    quickFillMonth,
    getMealForSlot,
    getThemeForDate,
  } = calendar;

  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [viewMode, setViewMode] = useState(getInitialView);
  const [selectedDate, setSelectedDate] = useState("");

  const [draftMeals, setDraftMeals] = useState({
    breakfast_meal_id: "",
    breakfast_custom_meal: "",
    lunch_meal_id: "",
    lunch_custom_meal: "",
    meal_id: "",
    custom_meal: "",
    notes: "",
  });

  const [quickFillMessage, setQuickFillMessage] = useState("");
  const [quickFillError, setQuickFillError] = useState("");
  const [addMealDialog, setAddMealDialog] = useState(false);
  const [addMealDate, setAddMealDate] = useState("");
  const [addMealSlot, setAddMealSlot] = useState("dinner");
  const [addMealId, setAddMealId] = useState("");
  const [editorError, setEditorError] = useState("");

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const monthName = currentMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const monthDates = useMemo(
    () => getMonthDates(year, month),
    [year, month]
  );

  const firstWeekday = new Date(year, month, 1).getDay();
  const todayKey = toDateKey(new Date());

  const calendarDays = [
    ...Array(firstWeekday).fill(null),
    ...monthDates,
  ];

  function changeView(nextView) {
    setViewMode(nextView);

    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      // The calendar still works if browser storage is unavailable.
    }
  }

  function goToToday() {
    const today = new Date();
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  }

  function previousMonth() {
    setCurrentMonth(new Date(year, month - 1, 1));
  }

  function nextMonth() {
    setCurrentMonth(new Date(year, month + 1, 1));
  }

  function openDateEditor(dateKey) {
    const entry = entries[dateKey] || {};

    setDraftMeals({
      breakfast_meal_id: entry.breakfast_meal_id || "",
      breakfast_custom_meal: entry.breakfast_custom_meal || "",
      lunch_meal_id: entry.lunch_meal_id || "",
      lunch_custom_meal: entry.lunch_custom_meal || "",
      meal_id: entry.meal_id || "",
      custom_meal: entry.custom_meal || "",
      notes: entry.notes || "",
    });

    setEditorError("");
    setSelectedDate(dateKey);
  }

  function closeDateEditor() {
    setSelectedDate("");
    setEditorError("");
  }

  function updateDraft(field, value) {
    setDraftMeals((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // Display either the selected saved meal or the custom meal text.
  function getSlotInputValue(slot) {
    const fields = SLOT_FIELDS[slot];
    const selectedMealId = draftMeals[fields.meal];

    if (selectedMealId) {
      const selectedMeal = meals.find(
        (meal) => String(meal.id) === String(selectedMealId)
      );

      if (selectedMeal) return selectedMeal.name;
    }

    return draftMeals[fields.custom] || "";
  }

  // Match typed text to an existing saved meal where possible.
  // Otherwise, keep it as a custom meal.
  function updateSlotInput(slot, value) {
    const fields = SLOT_FIELDS[slot];

    const matchingMeal = meals.find(
      (meal) =>
        meal.name.trim().toLowerCase() === value.trim().toLowerCase()
    );

    if (matchingMeal && value.trim()) {
      setDraftMeals((previous) => ({
        ...previous,
        [fields.meal]: String(matchingMeal.id),
        [fields.custom]: "",
      }));
    } else {
      setDraftMeals((previous) => ({
        ...previous,
        [fields.meal]: "",
        [fields.custom]: value,
      }));
    }
  }

  async function handleSaveDate(event) {
    event.preventDefault();
    if (!selectedDate) return;

    setEditorError("");

    try {
      await saveEntry(selectedDate, {
        breakfast_meal_id: draftMeals.breakfast_meal_id || null,
        breakfast_custom_meal:
          draftMeals.breakfast_custom_meal.trim() || null,
        lunch_meal_id: draftMeals.lunch_meal_id || null,
        lunch_custom_meal:
          draftMeals.lunch_custom_meal.trim() || null,
        meal_id: draftMeals.meal_id || null,
        custom_meal: draftMeals.custom_meal.trim() || null,
        notes: draftMeals.notes.trim() || null,
      });

      closeDateEditor();
    } catch (saveError) {
      setEditorError(saveError.message || "Could not save this day.");
    }
  }

  async function handleDeleteDate() {
    if (!selectedDate) return;

    if (!window.confirm("Remove all planned meals for this date?")) {
      return;
    }

    try {
      await deleteEntry(selectedDate);
      closeDateEditor();
    } catch (deleteError) {
      setEditorError(
        deleteError.message || "Could not remove this calendar entry."
      );
    }
  }

  async function handleQuickFill() {
    setQuickFillMessage("");
    setQuickFillError("");

    if (
      !window.confirm(
        `Fill empty dates in ${monthName} using your weekly themes? Existing calendar entries will not be changed.`
      )
    ) {
      return;
    }

    try {
      const result = await quickFillMonth(year, month);
      setQuickFillMessage(result.message);
    } catch (fillError) {
      setQuickFillError(
        fillError.message || "Quick Fill could not complete."
      );
    }
  }

  useEffect(() => {
    if (!addMealRequest?.meal) return;

    const today = toDateKey(new Date());

    setAddMealDate(addMealRequest.date || today);
    setAddMealSlot(addMealRequest.slot || "dinner");
    setAddMealId(addMealRequest.meal.id);
    setAddMealDialog(true);
  }, [addMealRequest]);

  async function handleAddMealToCalendar(event) {
    event.preventDefault();

    if (!addMealDate || !addMealId) return;

    try {
      await addMealToDate(addMealDate, addMealSlot, addMealId);
      setAddMealDialog(false);
      setAddMealId("");
      setEditorError("");
      onAddMealRequestHandled?.();
    } catch (addError) {
      setEditorError(addError.message || "Could not add this meal.");
    }
  }

  function getDayMeals(dateKey) {
    const entry = entries[dateKey];

    return {
      breakfast: getMealForSlot(entry, "breakfast"),
      lunch: getMealForSlot(entry, "lunch"),
      dinner: getMealForSlot(entry, "dinner"),
    };
  }

  function renderMealLine(slot, meal, compact = false) {
    if (!meal) return null;

    const label = compact
      ? slot === "breakfast"
        ? "B"
        : slot === "lunch"
          ? "L"
          : "D"
      : SLOT_LABELS[slot];

    return (
      <span
        className={`kitchen-calendar-meal-line kitchen-calendar-meal-${slot}`}
        key={slot}
      >
        <strong>{label}:</strong> {meal.name}
      </span>
    );
  }

  if (loading) {
    return (
      <div className="kitchen-status">
        <div className="kitchen-spinner" />
        <p>Loading your meal calendar...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="kitchen-error">
        <h3>We couldn't load your meal calendar</h3>
        <p>{error}</p>
        <button type="button" onClick={calendar.refreshCalendar}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <section className="kitchen-calendar">
      <div className="kitchen-calendar-toolbar">
        <div className="kitchen-calendar-month-navigation">
          <button
            type="button"
            aria-label="Previous month"
            onClick={previousMonth}
          >
            ‹
          </button>

          <h3>{monthName}</h3>

          <button
            type="button"
            aria-label="Next month"
            onClick={nextMonth}
          >
            ›
          </button>

          <button
            type="button"
            className="kitchen-calendar-today"
            onClick={goToToday}
          >
            Today
          </button>
        </div>

        <div className="kitchen-calendar-toolbar-actions">
          <button
            type="button"
            className="kitchen-quick-fill-button"
            onClick={handleQuickFill}
            disabled={saving}
          >
            {saving ? "Saving..." : "Quick Fill"}
          </button>

          <div className="kitchen-calendar-view-switch">
            <button
              type="button"
              className={viewMode === "month" ? "active" : ""}
              onClick={() => changeView("month")}
            >
              Month
            </button>

            <button
              type="button"
              className={viewMode === "list" ? "active" : ""}
              onClick={() => changeView("list")}
            >
              List
            </button>
          </div>
        </div>
      </div>

      {quickFillMessage && (
        <div className="kitchen-calendar-message">
          {quickFillMessage}
        </div>
      )}

      {quickFillError && (
        <div className="kitchen-calendar-error">
          {quickFillError}
        </div>
      )}

      {viewMode === "month" ? (
        <div className="kitchen-calendar-grid">
          {weekdays.map((weekday) => (
            <div className="kitchen-calendar-weekday" key={weekday}>
              {weekday.slice(0, 3)}
            </div>
          ))}

          {calendarDays.map((day, index) => {
            if (day === null) {
              return (
                <div
                  className="kitchen-calendar-day empty"
                  key={`empty-${index}`}
                />
              );
            }

            const dateKey = toDateKey(new Date(year, month, day));
            const dayMeals = getDayMeals(dateKey);
            const theme = getThemeForDate(dateKey);
            const isToday = dateKey === todayKey;

            return (
              <button
                type="button"
                className={`kitchen-calendar-day ${
                  isToday ? "today" : ""
                }`}
                key={dateKey}
                onClick={() => openDateEditor(dateKey)}
              >
                <span className="kitchen-calendar-date-number">
                  {day}
                </span>

                {theme && (
                  <span className="kitchen-calendar-theme">
                    {theme}
                  </span>
                )}

                {renderMealLine(
                  "breakfast",
                  dayMeals.breakfast,
                  true
                )}

                {renderMealLine("lunch", dayMeals.lunch, true)}

                {renderMealLine("dinner", dayMeals.dinner, true)}

                {!dayMeals.breakfast &&
                  !dayMeals.lunch &&
                  !dayMeals.dinner && (
                    <span className="kitchen-calendar-empty-label">
                      + Add a meal
                    </span>
                  )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="kitchen-calendar-list">
          {monthDates.map((day) => {
            const dateKey = toDateKey(new Date(year, month, day));
            const dayMeals = getDayMeals(dateKey);
            const theme = getThemeForDate(dateKey);
            const date = new Date(year, month, day);

            return (
              <button
                type="button"
                className={`kitchen-calendar-list-day ${
                  dateKey === todayKey ? "today" : ""
                }`}
                key={dateKey}
                onClick={() => openDateEditor(dateKey)}
              >
                <div className="kitchen-calendar-list-date">
                  <span>
                    {date.toLocaleDateString(undefined, {
                      weekday: "short",
                    })}
                  </span>
                  <strong>{day}</strong>
                </div>

                <div className="kitchen-calendar-list-content">
                  {theme && (
                    <span className="kitchen-calendar-theme">
                      {theme}
                    </span>
                  )}

                  {renderMealLine("breakfast", dayMeals.breakfast)}
                  {renderMealLine("lunch", dayMeals.lunch)}
                  {renderMealLine("dinner", dayMeals.dinner)}

                  {!dayMeals.breakfast &&
                    !dayMeals.lunch &&
                    !dayMeals.dinner && (
                      <span className="kitchen-calendar-empty-label">
                        + Add a meal
                      </span>
                    )}

                  {entries[dateKey]?.notes && (
                    <span className="kitchen-calendar-list-notes">
                      {entries[dateKey].notes}
                    </span>
                  )}
                </div>

                <span className="kitchen-calendar-list-arrow">›</span>
              </button>
            );
          })}
        </div>
      )}

      {selectedDate && (
        <div
          className="kitchen-calendar-backdrop"
          onClick={closeDateEditor}
        >
          <section
            className="kitchen-calendar-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kitchen-calendar-editor-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="kitchen-calendar-editor-header">
              <div>
                <h3 id="kitchen-calendar-editor-title">Plan a Day</h3>
                <p>{getDateLabel(selectedDate)}</p>
              </div>

              <button
                type="button"
                onClick={closeDateEditor}
                aria-label="Close editor"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveDate}>
              <datalist id={MEAL_DATALIST_ID}>
                {meals.map((meal) => (
                  <option value={meal.name} key={meal.id} />
                ))}
              </datalist>

              {["breakfast", "lunch", "dinner"].map((slot) => (
                <div
                  className={`kitchen-calendar-editor-slot kitchen-calendar-editor-${slot}`}
                  key={slot}
                >
                  <label htmlFor={`calendar-${slot}`}>
                    {SLOT_LABELS[slot]}
                  </label>

                  <input
                    id={`calendar-${slot}`}
                    type="text"
                    list={MEAL_DATALIST_ID}
                    autoComplete="off"
                    value={getSlotInputValue(slot)}
                    onChange={(event) =>
                      updateSlotInput(slot, event.target.value)
                    }
                    placeholder="Search saved meals or enter a custom meal"
                  />
                </div>
              ))}

              <div className="kitchen-calendar-editor-slot">
                <label htmlFor="calendar-day-notes">Notes</label>
                <textarea
                  id="calendar-day-notes"
                  rows="3"
                  value={draftMeals.notes}
                  onChange={(event) =>
                    updateDraft("notes", event.target.value)
                  }
                  placeholder="Notes for this day..."
                />
              </div>

              {editorError && (
                <div className="kitchen-calendar-error">
                  {editorError}
                </div>
              )}

              <div className="kitchen-calendar-editor-actions">
                <button
                  type="button"
                  className="kitchen-calendar-delete-button"
                  onClick={handleDeleteDate}
                  disabled={saving || !entries[selectedDate]}
                >
                  Clear Day
                </button>

                <div>
                  <button
                    type="button"
                    className="kitchen-secondary-button"
                    onClick={closeDateEditor}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="kitchen-add-meal-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Day"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {addMealDialog && (
        <div
          className="kitchen-calendar-backdrop"
          onClick={() => {
            setAddMealDialog(false);
            onAddMealRequestHandled?.();
          }}
        >
          <section
            className="kitchen-calendar-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kitchen-add-calendar-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="kitchen-calendar-editor-header">
              <div>
                <h3 id="kitchen-add-calendar-title">Add to Calendar</h3>
                <p>
                  {meals.find((meal) => meal.id === addMealId)?.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAddMealDialog(false);
                  onAddMealRequestHandled?.();
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddMealToCalendar}>
              <div className="kitchen-calendar-editor-slot">
                <label htmlFor="add-calendar-date">Date</label>
                <input
                  id="add-calendar-date"
                  type="date"
                  value={addMealDate}
                  onChange={(event) => setAddMealDate(event.target.value)}
                  required
                />
              </div>

              <div className="kitchen-calendar-editor-slot">
                <label htmlFor="add-calendar-slot">Meal slot</label>
                <select
                  id="add-calendar-slot"
                  value={addMealSlot}
                  onChange={(event) => setAddMealSlot(event.target.value)}
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                </select>
              </div>

              {editorError && (
                <div className="kitchen-calendar-error">
                  {editorError}
                </div>
              )}

              <div className="kitchen-calendar-editor-actions">
                <span />

                <div>
                  <button
                    type="button"
                    className="kitchen-secondary-button"
                    onClick={() => {
                      setAddMealDialog(false);
                      onAddMealRequestHandled?.();
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="kitchen-add-meal-button"
                    disabled={saving || !addMealId}
                  >
                    {saving ? "Adding..." : "Add Meal"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
