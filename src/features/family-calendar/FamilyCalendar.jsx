
import { useCallback, useMemo, useState } from "react";

import CalendarEventForm from "./CalendarEventForm";
import useFamilyCalendar from "./useFamilyCalendar";

import {
  dateKey,
  emptyEventForm,
  monthStart,
  parseDateKey,
} from "./calendarUtilities";

import { calendarStyles } from "./calendarStyles";

function formatLongDate(value) {
  return parseDateKey(value).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatEventTime(event) {
  if (event.is_all_day || !event.start_time) {
    return "All day";
  }

  return event.end_time
    ? `${event.start_time.slice(0, 5)} – ${event.end_time.slice(0, 5)}`
    : event.start_time.slice(0, 5);
}

function formatBirthdayDate(date) {
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
  });
}

function FamilyCalendar({ householdId, userId }) {
  const [visibleMonth, setVisibleMonth] = useState(
    () => monthStart(new Date())
  );

  const [selectedDate, setSelectedDate] = useState(
    () => dateKey(new Date())
  );

  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  const [formData, setFormData] = useState(
    () => emptyEventForm(dateKey(new Date()), null)
  );

  const [editScope, setEditScope] = useState("occurrence");

  const {
    categories,
    profiles,
    loading,
    saving,
    error,
    setError,
    calendarDays,
    visibleEvents,
    upcomingBirthdays,
    eventsByDate,
    categoryById,
    participantsForEvent,
    participantIdsForEvent,
    saveEvent,
    removeEvent,
    baseEvents,
  } = useFamilyCalendar({
    householdId,
    visibleMonth,
  });

  const creatorProfile = profiles.find(
    (profile) => profile.user_id === userId
  );

  const eventsForSelectedDate = useMemo(
    () =>
      visibleEvents.filter(
        (event) =>
          event.start_date <= selectedDate &&
          (event.end_date || event.start_date) >= selectedDate
      ),
    [visibleEvents, selectedDate]
  );

  const closeForm = useCallback(() => {
    setShowForm(false);
    setEditingEvent(null);
    setError("");
  }, [setError]);

  function openAddForm(date = selectedDate) {
  setEditingEvent(null);
  setEditScope("occurrence");

  const otherCategory = categories.find(
    (category) => category.name?.trim().toLowerCase() === "other"
  );

  setFormData({
    ...emptyEventForm(date, null),
    category_id: otherCategory?.id || "",
    participant_ids: [],
  });

  setError("");
  setShowForm(true);
}

  function openEditForm(event) {
    if (event._birthday) return;

    const participantIds = participantIdsForEvent(event);

    setEditingEvent(event);
    setEditScope(
      event._isOccurrence ? "occurrence" : "series"
    );

    const rootEvent = event._isOccurrence
      ? baseEvents.find(
          (item) => item.id === event._seriesId
        )
      : null;

    const storedRoot = rootEvent || event;

    setFormData({
      title: event.title || "",
      start_date: event.start_date,
      end_date: event.end_date || event.start_date,
      is_all_day: event.is_all_day,
      start_time: event.start_time || "",
      end_time: event.end_time || "",
      category_id: event.category_id || "",
      location: event.location || "",
      notes: event.notes || "",
      participant_ids: participantIds,
      recurrence_rule:
        storedRoot.recurrence_rule || event.recurrence_rule || "",
      recurrence_until:
        storedRoot.recurrence_until || event.recurrence_until || "",
      recurrence_count:
        storedRoot.recurrence_count || event.recurrence_count || "",
    });

    setError("");
    setShowForm(true);
  }

  async function handleSave() {
    try {
      await saveEvent({
        formData,
        editingEvent,
        editScope,
      });

      setSelectedDate(formData.start_date);
      setVisibleMonth(
        monthStart(parseDateKey(formData.start_date))
      );

      setShowForm(false);
      setEditingEvent(null);
    } catch {
      // The hook stores the error for display in the form.
    }
  }

  async function handleDelete() {
    try {
      await removeEvent(editingEvent, editScope);

      setShowForm(false);
      setEditingEvent(null);
    } catch {
      // The hook stores the error for display in the form.
    }
  }

  function changeMonth(amount) {
    setVisibleMonth(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() + amount,
          1
        )
    );
  }

  function goToToday() {
    const today = new Date();

    setVisibleMonth(monthStart(today));
    setSelectedDate(dateKey(today));
  }

  function renderEventRow(item) {
    const category = categoryById.get(item.category_id);
    const people = participantsForEvent(item);

    const content = (
      <>
        <div
          className="calendar-event-dot"
          style={{
            backgroundColor: item._birthday
              ? "#E9A4B8"
              : category?.color_hex || "#A6AAA6",
          }}
        />

        <div>
          <strong>
            {item._birthdayProfile
              ? `${item._birthdayProfile.avatar || "🎂"} ${item.title} (${item._birthdayAge})`
              : item.title}
          </strong>

          <small>
            {item._birthday
              ? "Birthday"
              : formatEventTime(item)}
            {category && !item._birthday
              ? ` · ${category.name}`
              : ""}
          </small>

          {people.length > 0 && (
            <small>
              {people
                .map((person) => person.display_name)
                .join(", ")}
            </small>
          )}

          {item.location && <small>{item.location}</small>}

          {item._isOccurrence && (
            <small>
              Recurring event ·{" "}
              {item._isOverride
                ? "This occurrence was changed"
                : "Part of a series"}
            </small>
          )}
        </div>
      </>
    );

    if (item._birthday) {
      return (
        <div
          className="calendar-event-row"
          key={item.id}
          aria-label={`${item.title}, birthday`}
          style={{ cursor: "default" }}
        >
          {content}
        </div>
      );
    }

    return (
      <button
        type="button"
        className="calendar-event-row"
        key={item.id}
        onClick={() => openEditForm(item)}
        aria-label={`Edit event: ${item.title}`}
      >
        {content}
      </button>
    );
  }

  return (
    <section className="calendar-page">
      <style>{calendarStyles}</style>

      <div className="calendar-page-header">
        <div>
          <div className="eyebrow">YOUR HOUSEHOLD</div>
          <h1>Family Calendar</h1>
          <p>
            One shared calendar for everything happening in your family.
          </p>
        </div>

        <button
          className="calendar-toolbar calendar-add-button"
          onClick={() => openAddForm()}
        >
          + Add Event
        </button>
      </div>

      <div
        className="calendar-toolbar"
        style={{ marginBottom: 16 }}
      >
        <button
          onClick={() => changeMonth(-1)}
          aria-label="Previous month"
        >
          ‹
        </button>

        <button onClick={goToToday}>Today</button>

        <button
          onClick={() => changeMonth(1)}
          aria-label="Next month"
        >
          ›
        </button>

        <div className="calendar-month-label">
          {visibleMonth.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </div>
      </div>

      {error && !showForm && (
        <div className="calendar-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="calendar-panel">
          Loading your family calendar...
        </div>
      ) : (
        <div className="calendar-layout">
          <div className="calendar-panel">
            <div className="calendar-weekdays">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                (day) => (
                  <div className="calendar-weekday" key={day}>
                    {day}
                  </div>
                )
              )}
            </div>

            <div className="calendar-grid">
              {calendarDays.map((day) => {
                const key = dateKey(day);
                const dayEvents = eventsByDate.get(key) || [];

                const isOutside =
                  day.getMonth() !== visibleMonth.getMonth();

                const isToday =
                  key === dateKey(new Date());

                return (
                  <button
                    key={key}
                    className={`calendar-day ${
                      isOutside ? "outside" : ""
                    } ${
                      selectedDate === key ? "selected" : ""
                    } ${isToday ? "today" : ""}`}
                    onClick={() => setSelectedDate(key)}
                    onDoubleClick={() => openAddForm(key)}
                    aria-label={`${formatLongDate(key)}${
                      dayEvents.length
                        ? `, ${dayEvents.length} events`
                        : ""
                    }`}
                  >
                    <span className="calendar-day-number">
                      {day.getDate()}
                    </span>

                    {dayEvents.slice(0, 3).map((item) => {
                      const category = categoryById.get(
                        item.category_id
                      );

                      const color = item._birthday
                        ? "#E9A4B8"
                        : category?.color_hex || "#A6AAA6";

                      return (
                        <span
                          key={item.id}
                          className={`calendar-event-chip ${
                            item._birthday ? "birthday" : ""
                          }`}
                          style={{
                            backgroundColor: `${color}30`,
                            color: "#34453a",
                            borderLeft: `3px solid ${color}`,
                          }}
                          title={item.title}
                        >
                          {item.title}
                        </span>
                      );
                    })}

                    {dayEvents.length > 3 && (
                      <div className="calendar-more">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="calendar-side-panel">
            <h2>Events</h2>

            <div className="calendar-selected-date">
              {formatLongDate(selectedDate)}
            </div>

            {eventsForSelectedDate.length === 0 ? (
              <div className="calendar-empty">
                Nothing planned for this day yet.
              </div>
            ) : (
              eventsForSelectedDate.map(renderEventRow)
            )}

            <button
              className="secondary-button"
              style={{ width: "100%", marginTop: 13 }}
              onClick={() => openAddForm(selectedDate)}
            >
              + Add to this day
            </button>

            <div className="calendar-birthday-list">
              <h2>Upcoming Birthdays</h2>

              {upcomingBirthdays.length === 0 ? (
                <div className="calendar-empty">
                  Add birthdays in Family Members or create a
                  Birthday-category event to see them here.
                </div>
              ) : (
                upcomingBirthdays.map((birthday) => (
                  <div
                    className="calendar-birthday-item"
                    key={birthday.id}
                  >
                    <span
                      className={`calendar-birthday-avatar ${
                        birthday.type === "manual" ? "manual" : ""
                      }`}
                    >
                      {birthday.avatar}
                    </span>

                    <div>
                      <strong>{birthday.name}</strong>

                      <small>
                        {birthday.days === 0
                          ? "Today"
                          : birthday.days === 1
                            ? "Tomorrow"
                            : `In ${birthday.days} days`}
                        {" · "}
                        {formatBirthdayDate(birthday.date)}
                      </small>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {showForm && (
        <CalendarEventForm
          categories={categories}
          profiles={profiles}
          formData={formData}
          setFormData={setFormData}
          editingEvent={editingEvent}
          editScope={editScope}
          setEditScope={setEditScope}
          saving={saving}
          error={error}
          onClose={closeForm}
          onSubmit={handleSave}
          onDelete={handleDelete}
        />
      )}
    </section>
  );
}

export default FamilyCalendar;
