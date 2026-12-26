
import { useCallback, useMemo, useState } from "react";

import CalendarEventForm from "./CalendarEventForm";
import CalendarApprovalInbox from "./CalendarApprovalInbox";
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

function isMultiDayEvent(event) {
  return Boolean(event.end_date && event.end_date > event.start_date);
}

function compareSingleDayEvents(a, b) {
  // All-day events appear before timed events. Timed events are chronological.
  const allDayOrder = Number(Boolean(b.is_all_day)) - Number(Boolean(a.is_all_day));
  if (allDayOrder !== 0) return allDayOrder;

  if (!a.is_all_day && !b.is_all_day) {
    const timeOrder = (a.start_time || "").localeCompare(b.start_time || "");
    if (timeOrder !== 0) return timeOrder;
  }

  return (a.title || "").localeCompare(b.title || "") ||
    String(a.id || "").localeCompare(String(b.id || ""));
}

function buildMultiDayWeekRows(events, calendarDays) {
  return Array.from({ length: 6 }, (_, weekIndex) => {
    const weekDays = calendarDays.slice(weekIndex * 7, weekIndex * 7 + 7);
    const weekStart = dateKey(weekDays[0]);
    const weekEnd = dateKey(weekDays[6]);

    const segments = events
      .filter(isMultiDayEvent)
      .filter((event) =>
        event.start_date <= weekEnd &&
        (event.end_date || event.start_date) >= weekStart
      )
      .map((event) => {
        const segmentStart = event.start_date < weekStart
          ? weekStart
          : event.start_date;
        const segmentEnd = event.end_date > weekEnd
          ? weekEnd
          : event.end_date;
        const startColumn = Math.round(
          (parseDateKey(segmentStart) - parseDateKey(weekStart)) / 86400000
        );
        const span = Math.round(
          (parseDateKey(segmentEnd) - parseDateKey(segmentStart)) / 86400000
        ) + 1;

        return {
          event,
          segmentStart,
          segmentEnd,
          startColumn,
          span,
          startsAtEvent: segmentStart === event.start_date,
          endsAtEvent: segmentEnd === event.end_date,
          startsLine: startColumn === 0 || segmentStart === event.start_date,
          showTitle: startColumn === 0 || segmentStart === event.start_date,
        };
      })
      .sort((a, b) => a.startColumn - b.startColumn || b.span - a.span);

    const laneEnds = [];
    for (const segment of segments) {
      let lane = laneEnds.findIndex(
        (lastColumn) => lastColumn < segment.startColumn
      );
      if (lane === -1) lane = laneEnds.length;
      segment.lane = lane;
      laneEnds[lane] = segment.startColumn + segment.span - 1;
    }

    return { segments, laneCount: laneEnds.length };
  });
}

const VIEW_STORAGE_KEY = "vermeulenFamilyCalendarView";

function getInitialView() {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) || "month";
  } catch {
    return "month";
  }
}

function FamilyCalendar({ householdId, userId }) {
  const [visibleMonth, setVisibleMonth] = useState(
    () => monthStart(new Date())
  );

  const [selectedDate, setSelectedDate] = useState(
    () => dateKey(new Date())
  );

  const [viewMode, setViewMode] = useState(getInitialView);

  const [showForm, setShowForm] = useState(false);
  const [showApprovalInbox, setShowApprovalInbox] = useState(false);
  const [activeApproval, setActiveApproval] = useState(null);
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
    pendingApprovals,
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

  const multiDayWeekRows = useMemo(
    () => buildMultiDayWeekRows(visibleEvents, calendarDays),
    [visibleEvents, calendarDays]
  );

  const closeForm = useCallback(() => {
    setShowForm(false);
    setEditingEvent(null);
    setActiveApproval(null);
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
    if (event._birthday || event._publicHoliday) return;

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
      is_important: Boolean(event.is_important),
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
        approvalId: activeApproval?.id || null,
      });

      setSelectedDate(formData.start_date);
      setVisibleMonth(
        monthStart(parseDateKey(formData.start_date))
      );

      setShowForm(false);
      setEditingEvent(null);
      setActiveApproval(null);
    } catch {
      // The hook stores the error for display in the form.
    }
  }

  function openApproval(approval) {
    const proposed = approval.proposed_event || {};
    const date = proposed.start_date || dateKey(new Date());
    setEditingEvent(null);
    setEditScope("occurrence");
    setActiveApproval(approval);
    setFormData({
      ...emptyEventForm(date, null),
      title: proposed.title || "",
      start_date: date,
      end_date: proposed.end_date || date,
      is_all_day: proposed.is_all_day ?? true,
      start_time: proposed.start_time || "",
      end_time: proposed.end_time || "",
      category_id: proposed.category_id || "",
      is_important: Boolean(proposed.is_important),
      location: proposed.location || "",
      notes: proposed.notes || "",
      participant_ids: Array.isArray(proposed.participant_ids)
        ? proposed.participant_ids
        : [],
      recurrence_rule: proposed.recurrence_rule || "",
      recurrence_until: proposed.recurrence_until || "",
      recurrence_count: proposed.recurrence_count || "",
    });
    setError("");
    setShowApprovalInbox(false);
    setShowForm(true);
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

  function changeView(nextView) {
    setViewMode(nextView);

    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      // The calendar still works if browser storage is unavailable.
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
        <span
          className="calendar-event-dot"
          style={{
            backgroundColor: item._birthday
              ? "#E9A4B8"
              : item._publicHoliday
                ? category?.color_hex || "#D8B779"
                : category?.color_hex || "#A6AAA6",
          }}
        />

        <span className="calendar-event-row-main">
          <span className="calendar-event-row-heading">
            <strong>
              {item._birthdayProfile
                ? `${item._birthdayProfile.avatar || "🎂"} ${item.title} (${item._birthdayAge})`
                : item.title}
            </strong>
            {item.is_important && !item._birthday && (
              <span className="calendar-important-badge">
                <span aria-hidden="true">★</span> Important
              </span>
            )}
          </span>

          <span className="calendar-event-row-meta">
            {item._birthday ? "Birthday" : item._publicHoliday ? "Public holiday" : formatEventTime(item)}
            {category && !item._birthday ? ` · ${category.name}` : ""}
          </span>

          {people.length > 0 && (
            <span className="calendar-event-row-meta">
              {people.map((person) => person.display_name).join(", ")}
            </span>
          )}
          {item.location && (
            <span className="calendar-event-row-meta">{item.location}</span>
          )}
          {item._isOccurrence && (
            <span className="calendar-event-row-meta calendar-event-recurring">
              Recurring event · {item._isOverride ? "This occurrence was changed" : "Part of a series"}
            </span>
          )}
        </span>
        {!item._birthday && !item._publicHoliday && <span className="calendar-event-row-arrow" aria-hidden="true">›</span>}
      </>
    );

    if (item._birthday || item._publicHoliday) {
      return (
        <div
          className="calendar-event-row"
          key={item.id}
          aria-label={`${item.title}${item._birthday ? ", birthday" : ", public holiday"}`}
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
          <h1 className="hub-page-title">Family Calendar</h1>
          <p>
            One shared calendar for everything happening in your family.
          </p>
        </div>
      </div>

      <div className="calendar-toolbar">
        <div className="calendar-month-navigation">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
          >
            ‹
          </button>

          <div className="calendar-month-label">
            {visibleMonth.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </div>

          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
          >
            ›
          </button>

          <button
            type="button"
            className="calendar-today-button"
            onClick={goToToday}
          >
            Today
          </button>
        </div>

        <div className="calendar-toolbar-actions">
          <button
            type="button"
            className="calendar-add-button"
            onClick={() => openAddForm()}
          >
            + Add Event
          </button>
          <button
            type="button"
            className="calendar-approval-inbox-button"
            onClick={() => setShowApprovalInbox(true)}
            aria-label={`Open pending approvals, ${pendingApprovals.filter((item) => item.status === "pending").length} pending`}
            title="Pending event approvals"
          >
            <svg
  width="18"
  height="18"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  strokeWidth="1.8"
  strokeLinecap="round"
  strokeLinejoin="round"
  aria-hidden="true"
>
  <path d="M22 12h-6l-2 3h-4l-2-3H2" />
  <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
</svg>
            <span className="calendar-approval-count">
              {pendingApprovals.filter((item) => item.status === "pending").length}
            </span>
          </button>

          <div className="calendar-view-switch" aria-label="Calendar view">
            <button
              type="button"
              className={viewMode === "month" ? "active" : ""}
              aria-pressed={viewMode === "month"}
              onClick={() => changeView("month")}
            >
              Month
            </button>

            <button
              type="button"
              className={viewMode === "list" ? "active" : ""}
              aria-pressed={viewMode === "list"}
              onClick={() => changeView("list")}
            >
              List
            </button>
          </div>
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
          <div className={`calendar-panel ${viewMode === "month" ? "calendar-month-panel" : ""}`}>
            {viewMode === "month" ? (
              <>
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
                  {Array.from({ length: 6 }, (_, weekIndex) => {
                    const weekDays = calendarDays.slice(
                      weekIndex * 7,
                      weekIndex * 7 + 7
                    );
                    const weekLayout = multiDayWeekRows[weekIndex];

                    return (
                      <div className="calendar-week-row" key={weekIndex}>
                        {weekDays.map((day, dayColumn) => {
                          const key = dateKey(day);
                          const dayEvents = eventsByDate.get(key) || [];
                          const singleDayEvents = dayEvents
                            .filter((item) => !isMultiDayEvent(item))
                            .sort(compareSingleDayEvents);
                          const dayMultiDayLaneCount = weekLayout.segments
                            .filter((segment) =>
                              dayColumn >= segment.startColumn &&
                              dayColumn < segment.startColumn + segment.span
                            )
                            .reduce(
                              (count, segment) => Math.max(count, segment.lane + 1),
                              0
                            );
                          const isOutside =
                            day.getMonth() !== visibleMonth.getMonth();
                          const isToday = key === dateKey(new Date());

                          return (
                            <button
                              type="button"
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
                              style={{
                                "--multi-day-lane-count": dayMultiDayLaneCount,
                              }}
                            >
                              <span className="calendar-day-number">
                                {day.getDate()}
                              </span>
                              {dayMultiDayLaneCount > 0 && (
                                <span className="calendar-multiday-spacer" />
                              )}

                              {singleDayEvents.slice(0, 3).map((item) => {
                                const category = categoryById.get(
                                  item.category_id
                                );
                                const color = item._birthday
                                  ? "#E9A4B8"
                                  : item._publicHoliday
                                    ? category?.color_hex || "#D8B779"
                                    : category?.color_hex || "#A6AAA6";

                                return (
                                  <span
                                    key={item.id}
                                    className={`calendar-event-chip ${
                                      item._birthday ? "birthday" : ""
                                    } ${item._publicHoliday ? "public-holiday" : ""}`}
                                    style={{
                                      backgroundColor: `${color}30`,
                                      color: "#34453a",
                                      borderLeft: `3px solid ${color}`,
                                    }}
                                    title={item.title}
                                  >
                                    {item.is_important ? `★ ${item.title}` : item.title}
                                  </span>
                                );
                              })}

                              {singleDayEvents.length > 3 && (
                                <div className="calendar-more">
                                  +{singleDayEvents.length - 3} more
                                </div>
                              )}
                            </button>
                          );
                        })}

                        {weekLayout.segments.length > 0 && (
                          <div className="calendar-week-event-overlay" aria-hidden="true">
                            {weekLayout.segments.map((segment) => {
                              const category = categoryById.get(
                                segment.event.category_id
                              );
                              const color = segment.event._birthday
                                ? "#E9A4B8"
                                : segment.event._publicHoliday
                                  ? category?.color_hex || "#D8B779"
                                  : category?.color_hex || "#A6AAA6";

                              return (
                                <span
                                  key={`${segment.event.id}-${weekIndex}`}
                                  className={`calendar-multiday-bar ${
                                    segment.startsAtEvent ? "starts-event" : ""
                                  } ${segment.endsAtEvent ? "ends-event" : ""}`}
                                  style={{
                                    gridColumn: `${segment.startColumn + 1} / span ${segment.span}`,
                                    // Keep normal insets at real event boundaries, but let
                                    // continuing segments reach the calendar week edges.
                                    marginLeft: segment.startColumn === 0 && !segment.startsAtEvent ? 0 : 8,
                                    marginRight: segment.startColumn + segment.span === 7 && !segment.endsAtEvent ? 0 : 8,
                                    "--event-lane": segment.lane,
                                    backgroundColor: `${color}38`,
                                    borderLeft: segment.startsAtEvent
                                      ? `3px solid ${color}`
                                      : "none",
                                    color: "#34453a",
                                  }}
                                  title={segment.event.title}
                                >
                                  {segment.showTitle
                                    ? `${segment.event.is_important ? "★ " : ""}${segment.event.title}`
                                    : ""}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="calendar-list">
                {calendarDays
                  .filter(
                    (day) =>
                      day.getMonth() === visibleMonth.getMonth() &&
                      day.getFullYear() === visibleMonth.getFullYear()
                  )
                  .map((day) => {
                    const key = dateKey(day);
                    const dayEvents = eventsByDate.get(key) || [];
                    const isToday = key === dateKey(new Date());

                    return (
                      <button
                        type="button"
                        key={key}
                        className={`calendar-list-day ${
                          isToday ? "today" : ""
                        } ${selectedDate === key ? "selected" : ""}`}
                        onClick={() => setSelectedDate(key)}
                        aria-label={`${formatLongDate(key)}${
                          dayEvents.length
                            ? `, ${dayEvents.length} events`
                            : ", no events"
                        }`}
                      >
                        <span className="calendar-list-date">
                          <span>
                            {day.toLocaleDateString(undefined, {
                              weekday: "short",
                            })}
                          </span>
                          <strong>{day.getDate()}</strong>
                        </span>

                        <span className="calendar-list-content">
                          {dayEvents.length > 0 ? (
                            dayEvents.map((item) => {
                              const category = categoryById.get(
                                item.category_id
                              );
                              const color = item._birthday
                                ? "#E9A4B8"
                                : item._publicHoliday
                                  ? category?.color_hex || "#D8B779"
                                  : category?.color_hex || "#A6AAA6";

                              return (
                                <span
                                  className="calendar-list-event"
                                  key={item.id}
                                >
                                  <span
                                    className="calendar-list-event-dot"
                                    style={{ backgroundColor: color }}
                                  />
                                  <span className="calendar-list-event-title">
                                    {item.is_important && !item._birthday && (
                                      <span className="calendar-important-inline" aria-label="Important event">★ </span>
                                    )}
                                    {item.title}
                                  </span>
                                  <small>
                                    {item._birthday
                                      ? "Birthday"
                                      : item._publicHoliday
                                        ? "Public holiday"
                                        : formatEventTime(item)}
                                    {category && !item._birthday
                                      ? ` · ${category.name}`
                                      : ""}
                                  </small>
                                </span>
                              );
                            })
                          ) : (
                            <span className="calendar-list-empty">
                              No events
                            </span>
                          )}
                        </span>

                        <span className="calendar-list-arrow">›</span>
                      </button>
                    );
                  })}
              </div>
            )}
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
              className="calendar-add-to-day-button"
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

      {showApprovalInbox && (
        <CalendarApprovalInbox
          approvals={pendingApprovals}
          onClose={() => setShowApprovalInbox(false)}
          onOpenApproval={openApproval}
        />
      )}

      {showForm && (
        <CalendarEventForm
          categories={categories}
          profiles={profiles}
          formData={formData}
          setFormData={setFormData}
          editingEvent={editingEvent}
          originalApproval={activeApproval}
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
