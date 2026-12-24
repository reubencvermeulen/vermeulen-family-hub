import React, { useEffect, useMemo, useState } from "react";
import { getFamilyProfiles } from "../../services/household/familyProfileService";
import { getCalendarEventData } from "../../services/household/calendarService";
import { buildVisibleEvents } from "../family-calendar/calendarEventUtilities";
import { dateKey, parseDateKey } from "../family-calendar/calendarUtilities";

const COUNTDOWN_LOOKAHEAD_YEARS = 5;

function formatEventDate(value) {
  return parseDateKey(value).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getCountdownLabel(days) {
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days`;
}

export default function ImportantEventCountdown({ householdId, navigateTo }) {
  const [eventData, setEventData] = useState({ events: [], exceptions: [] });
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadCountdownData() {
      if (!householdId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        const [profileRows, calendarData] = await Promise.all([
          getFamilyProfiles(householdId),
          getCalendarEventData(householdId),
        ]);

        if (!active) return;
        setProfiles(profileRows || []);
        setEventData({
          events: calendarData.events || [],
          exceptions: calendarData.exceptions || [],
        });
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load the next important event.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCountdownData();
    return () => {
      active = false;
    };
  }, [householdId]);

  const nextEvent = useMemo(() => {
    const todayKey = dateKey(today);
    const todayDate = parseDateKey(todayKey);
    const lookaheadEnd = dateKey(
      new Date(
        todayDate.getFullYear() + COUNTDOWN_LOOKAHEAD_YEARS,
        todayDate.getMonth(),
        todayDate.getDate()
      )
    );

    const visibleEvents = buildVisibleEvents({
      baseEvents: eventData.events,
      exceptions: eventData.exceptions,
      profiles,
      categories: [],
      calendarStart: todayDate,
      calendarEnd: lookaheadEnd,
      visibleMonth: todayDate,
    });

    return visibleEvents
      .filter((event) => {
        const eventEnd = event.end_date || event.start_date;
        return eventEnd >= todayKey && (event.is_important || event._birthday);
      })
      .sort(
        (a, b) =>
          a.start_date.localeCompare(b.start_date) ||
          (a.start_time || "").localeCompare(b.start_time || "") ||
          a.title.localeCompare(b.title)
      )[0] || null;
  }, [eventData, profiles, today]);

  const daysUntilEvent = nextEvent
    ? Math.max(
        0,
        Math.round(
          (parseDateKey(nextEvent.start_date) - parseDateKey(dateKey(today))) /
            86400000
        )
      )
    : null;

  return (
    <button
      type="button"
      className="important-countdown-card"
      onClick={() => navigateTo("calendar")}
      aria-label={
        nextEvent
          ? `Open Family Calendar. Next important event: ${nextEvent.title}, ${getCountdownLabel(daysUntilEvent)}.`
          : "Open Family Calendar"
      }
    >
      <span className="important-countdown-eyebrow">NEXT IMPORTANT EVENT</span>

      {loading ? (
        <strong className="important-countdown-message">Loading...</strong>
      ) : error ? (
        <strong className="important-countdown-message">Unavailable</strong>
      ) : nextEvent ? (
        <>
          <div className="important-countdown-main">
            <strong className="important-countdown-title">{nextEvent.title}</strong>
            <span className="important-countdown-value">
              {getCountdownLabel(daysUntilEvent)}
            </span>
          </div>
          <span className="important-countdown-date">
            {formatEventDate(nextEvent.start_date)}
          </span>
        </>
      ) : (
        <strong className="important-countdown-message">
          No upcoming important events
        </strong>
      )}
    </button>
  );
}
