
import React, { useEffect, useMemo, useState } from "react";

import { getFamilyProfiles } from "../../services/household/familyProfileService";

import {
  getCalendarCategories,
  getCalendarEventData,
} from "../../services/household/calendarService";

import {
  buildVisibleEvents,
} from "../family-calendar/calendarEventUtilities";

import {
  addDays,
  dateKey,
  parseDateKey,
} from "../family-calendar/calendarUtilities";

function formatDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatEventTime(event) {
  if (event.is_all_day || !event.start_time) {
    return "All day";
  }

  function formatTime(time) {
    const date = new Date(`2000-01-01T${time}`);

    if (Number.isNaN(date.getTime())) return time;

    return date.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const start = formatTime(event.start_time);

  if (!event.end_time) return start;

  return `${start} – ${formatTime(event.end_time)}`;
}

function getEventDateLabel(event, todayKey, tomorrowKey) {
  const start = event.start_date;
  const end = event.end_date || start;

  if (start <= todayKey && end >= todayKey) {
    return "Today";
  }

  if (start === tomorrowKey) {
    return "Tomorrow";
  }

  if (end > start) {
    return `${formatDate(parseDateKey(start))} – ${formatDate(parseDateKey(end))}`;
  }

  return formatDate(parseDateKey(start));
}

export default function UpcomingEventsWidget({
  householdId,
  navigateTo,
}) {
  const [baseEvents, setBaseEvents] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const todayKey = dateKey(new Date());
  const todayDate = parseDateKey(todayKey);
  const tomorrowKey = dateKey(addDays(todayDate, 1));
  const endKey = dateKey(addDays(todayDate, 6));

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      if (!householdId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [
          categoryRows,
          profileRows,
          eventData,
        ] = await Promise.all([
          getCalendarCategories(householdId),
          getFamilyProfiles(householdId),
          getCalendarEventData(householdId),
        ]);

        if (!active) return;

        setCategories(categoryRows);
        setProfiles(profileRows);
        setBaseEvents(eventData.events);
        setExceptions(eventData.exceptions);
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load upcoming events."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadEvents();

    return () => {
      active = false;
    };
  }, [householdId]);

  const upcomingEvents = useMemo(() => {
    const events = buildVisibleEvents({
      baseEvents,
      exceptions,
      profiles,
      categories,
      calendarStart: todayDate,
      calendarEnd: endKey,
      visibleMonth: todayDate,
    });

    return events
      .filter((event) => {
        const eventEnd = event.end_date || event.start_date;
        return eventEnd >= todayKey;
      })
      .sort(
        (a, b) =>
          a.start_date.localeCompare(b.start_date) ||
          (a.start_time || "").localeCompare(b.start_time || "") ||
          a.title.localeCompare(b.title)
      );
  }, [
    baseEvents,
    exceptions,
    profiles,
    categories,
    todayKey,
    endKey,
  ]);

  const displayedEvents = upcomingEvents.slice(0, 4);
  const hiddenCount = Math.max(
    0,
    upcomingEvents.length - displayedEvents.length
  );

  return (
    <button
      type="button"
      className="dashboard-widget upcoming-events-widget"
      onClick={() => navigateTo("calendar")}
      aria-label="Open Family Calendar to view upcoming events"
    >
      <div className="widget-top">
        <div className="module-icon">▦</div>
        <span className="widget-link">View calendar →</span>
      </div>

      <div className="widget-title">Upcoming Events</div>

      <p className="dashboard-widget-description">
        What's happening in your family this week.
      </p>

      {loading ? (
        <p className="dashboard-widget-message">
          Loading upcoming events...
        </p>
      ) : error ? (
        <p className="dashboard-widget-message">
          {error}
        </p>
      ) : upcomingEvents.length === 0 ? (
        <div className="dashboard-widget-empty">
          <span>🌿</span>
          <p>Nothing scheduled for the next seven days.</p>
        </div>
      ) : (
        <div className="dashboard-upcoming-event-list">
          {displayedEvents.map((event) => (
            <div
              className="dashboard-upcoming-event"
              key={event.id}
            >
              <span className="dashboard-event-icon">
                {event._birthday ? "🎂" : "📅"}
              </span>

              <div className="dashboard-event-details">
                <span className="dashboard-event-name">
                  {event.title}
                </span>

                <span className="dashboard-event-date">
                  {getEventDateLabel(
                    event,
                    todayKey,
                    tomorrowKey
                  )}
                  {" · "}
                  {formatEventTime(event)}
                </span>
              </div>
            </div>
          ))}

          {hiddenCount > 0 && (
            <div className="dashboard-more-items">
              +{hiddenCount} more{" "}
              {hiddenCount === 1 ? "event" : "events"}
            </div>
          )}
        </div>
      )}

      <div className="widget-status">Family Calendar</div>
    </button>
  );
}
