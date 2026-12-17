import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../../services/supabase/client";
import { getFamilyProfiles } from "../../services/household/familyProfileService";
import {
  getCalendarCategories,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from "../../services/household/calendarService";
import { calendarStyles } from "./calendarStyles";
import {
  dateKey,
  parseDateKey,
  monthStart,
  addDays,
  emptyEventForm,
  daysInMonth,
  addMonthsClamped,
  addYearsClamped,
  recurrenceMatches,
  observedBirthdayDate,
  nextBirthdayForProfile,
  nextBirthdayForEvent,
  normalizeBirthdayName,
} from "./calendarUtilities";

function FamilyCalendar({ householdId, userId }) {
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [categories, setCategories] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [baseEvents, setBaseEvents] = useState([]);
  const [participantsByEvent, setParticipantsByEvent] = useState({});
  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [formData, setFormData] = useState(emptyEventForm(dateKey(new Date()), null));
  const [editScope, setEditScope] = useState("occurrence");

  const creatorProfile = profiles.find((profile) => profile.user_id === userId);
  const calendarStart = useMemo(() => {
    const first = monthStart(visibleMonth);
    return addDays(first, -first.getDay());
  }, [visibleMonth]);
  const calendarDays = useMemo(() => Array.from({ length: 42 }, (_, index) => addDays(calendarStart, index)), [calendarStart]);
  const calendarEnd = dateKey(addDays(calendarStart, 41));

  async function loadCalendar() {
    try {
      setLoading(true);
      setError("");
      const [categoryRows, profileRows, eventResult, exceptionResult] = await Promise.all([
        getCalendarCategories(householdId),
        getFamilyProfiles(householdId),
        supabase.from("calendar_events").select("*").eq("household_id", householdId),
        supabase.from("calendar_event_exceptions").select("*").eq("household_id", householdId),
      ]);
      if (eventResult.error) throw eventResult.error;
      if (exceptionResult.error) throw exceptionResult.error;
      const eventRows = eventResult.data || [];
      setCategories(categoryRows);
      setProfiles(profileRows);
      setBaseEvents(eventRows);
      setExceptions(exceptionResult.data || []);

      if (eventRows.length) {
        const { data, error: participantError } = await supabase
          .from("calendar_event_participants")
          .select("event_id, profile_id")
          .eq("household_id", householdId)
          .in("event_id", eventRows.map((event) => event.id));
        if (participantError) throw participantError;
        const participantMap = {};
        for (const row of data || []) {
          if (!participantMap[row.event_id]) participantMap[row.event_id] = [];
          participantMap[row.event_id].push(row.profile_id);
        }
        setParticipantsByEvent(participantMap);
      } else {
        setParticipantsByEvent({});
      }
    } catch (err) {
      setError(err.message || "Unable to load the family calendar.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCalendar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId]);

  const visibleEvents = useMemo(() => {
    const roots = baseEvents.filter((event) => !event.recurrence_parent_id);
    const overrides = baseEvents.filter((event) => event.recurrence_parent_id);
    const result = [];

    for (const root of roots) {
      const isRecurring = Boolean(root.recurrence_rule);
      const first = parseDateKey(root.start_date);
      const duration = Math.max(0, Math.round((parseDateKey(root.end_date || root.start_date) - first) / 86400000));
      let occurrenceIndex = 0;

      for (let cursor = new Date(first); cursor <= parseDateKey(calendarEnd); cursor = addDays(cursor, 1)) {
        const key = dateKey(cursor);
        if (!recurrenceMatches(root, key)) continue;
        occurrenceIndex += 1;
        if (root.recurrence_count && occurrenceIndex > root.recurrence_count) break;
        if (root.recurrence_until && key > root.recurrence_until) break;
        const occurrenceEnd = dateKey(addDays(cursor, duration));
        if (occurrenceEnd < dateKey(calendarStart)) continue;
        const exception = exceptions.find((item) => item.series_event_id === root.id && item.occurrence_date === key);
        if (exception?.is_cancelled) continue;
        const override = exception?.override_event_id
          ? overrides.find((item) => item.id === exception.override_event_id)
          : null;
        const occurrence = override
          ? { ...root, ...override, id: `occ:${root.id}:${key}`, _seriesId: root.id, _occurrenceDate: key, _overrideEventId: override.id, _isOccurrence: true, _isOverride: true }
          : { ...root, id: isRecurring ? `occ:${root.id}:${key}` : root.id, start_date: key, end_date: occurrenceEnd, _seriesId: isRecurring ? root.id : null, _occurrenceDate: isRecurring ? key : null, _isOccurrence: isRecurring, _isOverride: false };
        if (occurrence.start_date <= calendarEnd && occurrence.end_date >= dateKey(calendarStart)) result.push(occurrence);
      }
    }

    for (const exception of exceptions.filter((item) => item.override_event_id)) {
      const override = overrides.find((item) => item.id === exception.override_event_id);
      const root = roots.find((item) => item.id === exception.series_event_id);
      if (!override || !root || override.start_date > calendarEnd || override.end_date < dateKey(calendarStart)) continue;
      if (result.some((item) => item._seriesId === root.id && item._occurrenceDate === exception.occurrence_date)) continue;
      result.push({ ...root, ...override, id: `occ:${root.id}:${exception.occurrence_date}`, _seriesId: root.id, _occurrenceDate: exception.occurrence_date, _overrideEventId: override.id, _isOccurrence: true, _isOverride: true });
    }

    for (const event of baseEvents.filter((item) => !item.recurrence_parent_id && !item.recurrence_rule)) {
      if (event.start_date <= calendarEnd && event.end_date >= dateKey(calendarStart) && !result.some((item) => item.id === event.id)) result.push(event);
    }

    const birthdayCategory = categories.find((item) => item.name?.toLowerCase() === "birthdays" || item.name?.toLowerCase() === "birthday");
    for (const profile of profiles) {
      if (!profile.date_of_birth) continue;
      for (let year = visibleMonth.getFullYear() - 1; year <= visibleMonth.getFullYear() + 1; year += 1) {
        const birthday = observedBirthdayDate(profile.date_of_birth, year);
        const key = dateKey(birthday);
        if (key < dateKey(calendarStart) || key > calendarEnd) continue;
        const age = year - Number(profile.date_of_birth.slice(0, 4));
        result.push({
          id: `birthday:${profile.id}:${year}`,
          title: `${profile.display_name}'s Birthday`,
          start_date: key,
          end_date: key,
          is_all_day: true,
          category_id: birthdayCategory?.id || null,
          _birthday: true,
          _birthdayProfile: profile,
          _birthdayAge: age,
        });
      }
    }

    return result.sort((a, b) =>
      a.start_date.localeCompare(b.start_date) ||
      (a.start_time || "").localeCompare(b.start_time || "") ||
      a.title.localeCompare(b.title)
    );
  }, [baseEvents, exceptions, profiles, categories, calendarStart, calendarEnd, visibleMonth]);

  const eventsForSelectedDate = visibleEvents.filter((event) => event.start_date <= selectedDate && event.end_date >= selectedDate);

  const upcomingBirthdays = useMemo(() => {
    const profileBirthdays = profiles
      .filter((profile) => profile.date_of_birth)
      .map((profile) => ({
        id: `profile:${profile.id}`,
        type: "profile",
        profile,
        name: profile.display_name,
        avatar: profile.avatar || "🎂",
        ...nextBirthdayForProfile(profile),
      }))
      .filter((item) => item.date);

    const birthdayCategoryIds = new Set(
      categories
        .filter((category) => ["birthday", "birthdays"].includes(category.name?.trim().toLowerCase()))
        .map((category) => category.id)
    );

    const profileNames = profiles
      .filter((profile) => profile.date_of_birth)
      .map((profile) => normalizeBirthdayName(profile.display_name))
      .filter(Boolean);

    const manualBirthdays = baseEvents
      .filter((event) => !event.recurrence_parent_id && event.category_id && birthdayCategoryIds.has(event.category_id) && event.start_date)
      .filter((event) => {
        const eventName = normalizeBirthdayName(event.title);
        return !profileNames.some((profileName) => profileName && eventName === profileName);
      })
      .map((event) => ({
        id: `event:${event.id}`,
        type: "manual",
        name: event.title,
        avatar: Array.from(event.title?.trim() || "?")[0]?.toLocaleUpperCase() || "?",
        ...nextBirthdayForEvent(event),
      }))
      .filter((item) => item.date);

    return [...profileBirthdays, ...manualBirthdays]
      .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [profiles, categories, baseEvents]);

  function categoryFor(event) {
    return categories.find((category) => category.id === event.category_id);
  }

  function openAddForm(date = selectedDate) {
    setEditingEvent(null);
    setEditScope("occurrence");
    setFormData({ ...emptyEventForm(date, creatorProfile?.id), category_id: categories[0]?.id || "" });
    setError("");
    setShowForm(true);
  }

  function openEditForm(event) {
    if (event._birthday) return;
    const participantIds = event._isOverride
      ? participantsByEvent[event._overrideEventId] || []
      : event._isOccurrence
        ? participantsByEvent[event._seriesId] || []
        : participantsByEvent[event.id] || [];
    setEditingEvent(event);
    setEditScope(event._isOccurrence ? "occurrence" : "series");
    const rootEvent = event._isOccurrence ? baseEvents.find((item) => item.id === event._seriesId) : null;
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
      recurrence_rule: rootEvent?.recurrence_rule || event.recurrence_rule || "",
      recurrence_until: rootEvent?.recurrence_until || event.recurrence_until || "",
      recurrence_count: rootEvent?.recurrence_count || event.recurrence_count || "",
    });
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingEvent(null);
  }

  function toggleParticipant(profileId) {
    setFormData((previous) => ({
      ...previous,
      participant_ids: previous.participant_ids.includes(profileId)
        ? previous.participant_ids.filter((id) => id !== profileId)
        : [...previous.participant_ids, profileId],
    }));
  }

  async function replaceParticipants(eventId, participantIds) {
    const { error: clearError } = await supabase.from("calendar_event_participants")
      .delete().eq("household_id", householdId).eq("event_id", eventId);
    if (clearError) throw clearError;
    const uniqueIds = [...new Set(participantIds)];
    if (uniqueIds.length) {
      const { error: insertError } = await supabase.from("calendar_event_participants").insert(
        uniqueIds.map((profileId) => ({ household_id: householdId, event_id: eventId, profile_id: profileId }))
      );
      if (insertError) throw insertError;
    }
  }

  function getEventData() {
    return {
      title: formData.title.trim(),
      start_date: formData.start_date,
      end_date: formData.end_date || formData.start_date,
      is_all_day: formData.is_all_day,
      start_time: formData.is_all_day ? null : formData.start_time || null,
      end_time: formData.is_all_day ? null : formData.end_time || null,
      category_id: formData.category_id || null,
      location: formData.location.trim() || null,
      notes: formData.notes.trim() || null,
    };
  }

  async function saveEvent(event) {
    event.preventDefault();
    if (!formData.title.trim()) return setError("Please enter an event title.");
    if (formData.end_date < formData.start_date) return setError("The end date cannot be before the start date.");
    if (!formData.is_all_day && formData.end_time && formData.start_time && formData.end_time <= formData.start_time && formData.end_date === formData.start_date) {
      return setError("The end time must be after the start time.");
    }
    if (!editingEvent && formData.recurrence_until && formData.recurrence_until < formData.start_date) {
      return setError("The recurrence end date must be on or after the event start date.");
    }
    if (!editingEvent && formData.recurrence_count && Number(formData.recurrence_count) < 1) {
      return setError("The number of occurrences must be at least one.");
    }

    setSaving(true);
    setError("");
    const eventData = getEventData();

    try {
      let savedEvent;
      if (!editingEvent) {
        const recurrenceData = {
          recurrence_rule: formData.recurrence_rule || null,
          recurrence_until: formData.recurrence_rule ? formData.recurrence_until || null : null,
          recurrence_count: formData.recurrence_rule && formData.recurrence_count ? Number(formData.recurrence_count) : null,
        };
        savedEvent = await createCalendarEvent({ ...eventData, ...recurrenceData, household_id: householdId });
        await replaceParticipants(savedEvent.id, formData.participant_ids);
      } else if (editingEvent._isOccurrence && editScope === "occurrence") {
        const seriesId = editingEvent._seriesId;
        const occurrenceDate = editingEvent._occurrenceDate;
        const overrideData = {
          ...eventData,
          household_id: householdId,
          recurrence_parent_id: seriesId,
          original_occurrence_date: occurrenceDate,
          recurrence_rule: null,
          recurrence_until: null,
          recurrence_count: null,
        };
        let overrideRow;
        if (editingEvent._overrideEventId) {
          overrideRow = await updateCalendarEvent(editingEvent._overrideEventId, householdId, overrideData);
        } else {
          overrideRow = await createCalendarEvent(overrideData);
        }
        await replaceParticipants(overrideRow.id, formData.participant_ids);
        const { error: exceptionError } = await supabase.from("calendar_event_exceptions").upsert({
          household_id: householdId,
          series_event_id: seriesId,
          occurrence_date: occurrenceDate,
          is_cancelled: false,
          override_event_id: overrideRow.id,
          updated_at: new Date().toISOString(),
        }, { onConflict: "series_event_id,occurrence_date" });
        if (exceptionError) throw exceptionError;
      } else {
        const seriesId = editingEvent._isOccurrence ? editingEvent._seriesId : editingEvent.id;
        savedEvent = await updateCalendarEvent(seriesId, householdId, {
          ...eventData,
          recurrence_rule: formData.recurrence_rule || null,
          recurrence_until: formData.recurrence_rule ? formData.recurrence_until || null : null,
          recurrence_count: formData.recurrence_rule && formData.recurrence_count ? Number(formData.recurrence_count) : null,
        });
        await replaceParticipants(seriesId, formData.participant_ids);
      }

      setSelectedDate(formData.start_date);
      setVisibleMonth(monthStart(parseDateKey(formData.start_date)));
      closeForm();
      await loadCalendar();
    } catch (err) {
      setError(err.message || "Unable to save this event.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEvent() {
    if (!editingEvent || editingEvent._birthday) return;
    const occurrenceOnly = editingEvent._isOccurrence && editScope === "occurrence";
    const message = occurrenceOnly
      ? `Delete only this occurrence of "${editingEvent.title}"?`
      : `Delete "${editingEvent.title}"${editingEvent._isOccurrence ? " and its entire recurring series" : ""}?`;
    if (!window.confirm(message)) return;

    setSaving(true);
    setError("");

    try {
      if (occurrenceOnly) {
        const seriesId = editingEvent._seriesId;
        const occurrenceDate = editingEvent._occurrenceDate;
        if (editingEvent._overrideEventId) await deleteCalendarEvent(editingEvent._overrideEventId, householdId);
        const { error: exceptionError } = await supabase.from("calendar_event_exceptions").upsert({
          household_id: householdId,
          series_event_id: seriesId,
          occurrence_date: occurrenceDate,
          is_cancelled: true,
          override_event_id: null,
          updated_at: new Date().toISOString(),
        }, { onConflict: "series_event_id,occurrence_date" });
        if (exceptionError) throw exceptionError;
      } else {
        const seriesId = editingEvent._isOccurrence ? editingEvent._seriesId : editingEvent.id;
        await deleteCalendarEvent(seriesId, householdId);
      }
      closeForm();
      await loadCalendar();
    } catch (err) {
      setError(err.message || "Unable to delete this event.");
    } finally {
      setSaving(false);
    }
  }

  function changeMonth(amount) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function goToToday() {
    const today = new Date();
    setVisibleMonth(monthStart(today));
    setSelectedDate(dateKey(today));
  }

  function formatEventTime(event) {
    if (event.is_all_day || !event.start_time) return "All day";
    return event.end_time
      ? `${event.start_time.slice(0, 5)} – ${event.end_time.slice(0, 5)}`
      : event.start_time.slice(0, 5);
  }

  function formatLongDate(value) {
    return parseDateKey(value).toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatBirthdayDate(date) {
    return date.toLocaleDateString(undefined, { day: "numeric", month: "long" });
  }

  return (
    <section className="calendar-page">
      <style>{calendarStyles}</style>
      <div className="calendar-page-header">
        <div>
          <div className="eyebrow">YOUR HOUSEHOLD</div>
          <h1>Family Calendar</h1>
          <p>One shared calendar for everything happening in your family.</p>
        </div>
        <button className="calendar-toolbar calendar-add-button" onClick={() => openAddForm()}>+ Add Event</button>
      </div>

      <div className="calendar-toolbar" style={{ marginBottom: 16 }}>
        <button onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
        <button onClick={goToToday}>Today</button>
        <button onClick={() => changeMonth(1)} aria-label="Next month">›</button>
        <div className="calendar-month-label">{visibleMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
      </div>

      {error && !showForm && <div className="calendar-error">{error}</div>}
      {loading ? <div className="calendar-panel">Loading your family calendar...</div> : (
        <div className="calendar-layout">
          <div className="calendar-panel">
            <div className="calendar-weekdays">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div className="calendar-weekday" key={day}>{day}</div>
              ))}
            </div>
            <div className="calendar-grid">
              {calendarDays.map((day) => {
                const key = dateKey(day);
                const dayEvents = visibleEvents.filter((item) => item.start_date <= key && item.end_date >= key);
                const isOutside = day.getMonth() !== visibleMonth.getMonth();
                const isToday = key === dateKey(new Date());

                return (
                  <button
                    key={key}
                    className={`calendar-day ${isOutside ? "outside" : ""} ${selectedDate === key ? "selected" : ""} ${isToday ? "today" : ""}`}
                    onClick={() => setSelectedDate(key)}
                    onDoubleClick={() => openAddForm(key)}
                    aria-label={`${formatLongDate(key)}${dayEvents.length ? `, ${dayEvents.length} events` : ""}`}
                  >
                    <span className="calendar-day-number">{day.getDate()}</span>
                    {dayEvents.slice(0, 3).map((item) => {
                      const category = categoryFor(item);
                      const color = item._birthday ? "#E9A4B8" : category?.color_hex || "#A6AAA6";
                      return (
                        <span
                          key={item.id}
                          className={`calendar-event-chip ${item._birthday ? "birthday" : ""}`}
                          style={{ backgroundColor: `${color}30`, color: "#34453a", borderLeft: `3px solid ${color}` }}
                          title={item.title}
                        >
                          {item.title}
                        </span>
                      );
                    })}
                    {dayEvents.length > 3 && <div className="calendar-more">+{dayEvents.length - 3} more</div>}
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="calendar-side-panel">
            <h2>Events</h2>
            <div className="calendar-selected-date">{formatLongDate(selectedDate)}</div>
            {eventsForSelectedDate.length === 0 ? (
              <div className="calendar-empty">Nothing planned for this day yet.</div>
            ) : (
              eventsForSelectedDate.map((item) => {
                const category = categoryFor(item);
                const ids = item._birthday ? [item._birthdayProfile.id]
                  : item._isOverride ? participantsByEvent[item._overrideEventId] || []
                  : item._isOccurrence ? participantsByEvent[item._seriesId] || []
                  : participantsByEvent[item.id] || [];
                const people = ids.map((id) => profiles.find((profile) => profile.id === id)).filter(Boolean);

                return (
                  <div
                    className="calendar-event-row"
                    key={item.id}
                    onClick={() => openEditForm(item)}
                    role="button"
                    tabIndex={item._birthday ? -1 : 0}
                    onKeyDown={(keyEvent) => !item._birthday && keyEvent.key === "Enter" && openEditForm(item)}
                    style={{ cursor: item._birthday ? "default" : "pointer" }}
                  >
                    <div className="calendar-event-dot" style={{ backgroundColor: item._birthday ? "#E9A4B8" : category?.color_hex || "#A6AAA6" }} />
                    <div>
                      <strong>{item._birthdayProfile ? `${item._birthdayProfile.avatar || "🎂"} ${item.title} (${item._birthdayAge})` : item.title}</strong>
                      <small>{item._birthday ? "Birthday" : formatEventTime(item)}{category && !item._birthday ? ` · ${category.name}` : ""}</small>
                      {people.length > 0 && <small>{people.map((person) => person.display_name).join(", ")}</small>}
                      {item.location && <small>{item.location}</small>}
                      {item._isOccurrence && <small>Recurring event · {item._isOverride ? "This occurrence was changed" : "Part of a series"}</small>}
                    </div>
                  </div>
                );
              })
            )}

            <button className="secondary-button" style={{ width: "100%", marginTop: 13 }} onClick={() => openAddForm(selectedDate)}>+ Add to this day</button>

            <div className="calendar-birthday-list">
              <h2>Upcoming Birthdays</h2>
              {upcomingBirthdays.length === 0 ? (
                <div className="calendar-empty">Add birthdays in Family Members or create a Birthday-category event to see them here.</div>
              ) : (
                upcomingBirthdays.map((birthday) => (
                  <div className="calendar-birthday-item" key={birthday.id}>
                    <span className={`calendar-birthday-avatar ${birthday.type === "manual" ? "manual" : ""}`}>{birthday.avatar}</span>
                    <div>
                      <strong>{birthday.name}</strong>
                      <small>{birthday.days === 0 ? "Today" : birthday.days === 1 ? "Tomorrow" : `In ${birthday.days} days`} · {formatBirthdayDate(birthday.date)}</small>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {showForm && (
        <div className="calendar-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
          <div className="calendar-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-form-title">
            <h2 id="calendar-form-title">{editingEvent ? "Edit Event" : "Add an Event"}</h2>
            <form onSubmit={saveEvent}>
              {editingEvent?._isOccurrence && (
                <div className="calendar-field full" style={{ marginBottom: 14 }}>
                  <label htmlFor="calendar-edit-scope">Apply changes to</label>
                  <select id="calendar-edit-scope" value={editScope} onChange={(event) => setEditScope(event.target.value)}>
                    <option value="occurrence">Only this occurrence ({editingEvent._occurrenceDate})</option>
                    <option value="series">The entire recurring series</option>
                  </select>
                </div>
              )}

              <div className="calendar-form-grid">
                <div className="calendar-field full">
                  <label htmlFor="calendar-title">Event title</label>
                  <input id="calendar-title" value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} placeholder="e.g. Dentist appointment" required autoFocus />
                </div>
                <div className="calendar-field">
                  <label htmlFor="calendar-start-date">Start date</label>
                  <input id="calendar-start-date" type="date" value={formData.start_date} onChange={(event) => setFormData({ ...formData, start_date: event.target.value, end_date: formData.end_date < event.target.value ? event.target.value : formData.end_date })} required />
                </div>
                <div className="calendar-field">
                  <label htmlFor="calendar-end-date">End date</label>
                  <input id="calendar-end-date" type="date" min={formData.start_date} value={formData.end_date} onChange={(event) => setFormData({ ...formData, end_date: event.target.value })} required />
                </div>
                <div className="calendar-field full">
                  <label className="calendar-checkline">
                    <input type="checkbox" checked={formData.is_all_day} onChange={(event) => setFormData({ ...formData, is_all_day: event.target.checked })} />
                    All-day event
                  </label>
                </div>
                {!formData.is_all_day && (
                  <>
                    <div className="calendar-field">
                      <label htmlFor="calendar-start-time">Start time</label>
                      <input id="calendar-start-time" type="time" value={formData.start_time} onChange={(event) => setFormData({ ...formData, start_time: event.target.value })} />
                    </div>
                    <div className="calendar-field">
                      <label htmlFor="calendar-end-time">End time</label>
                      <input id="calendar-end-time" type="time" value={formData.end_time} onChange={(event) => setFormData({ ...formData, end_time: event.target.value })} />
                    </div>
                  </>
                )}
                <div className="calendar-field">
                  <label htmlFor="calendar-category">Category</label>
                  <select id="calendar-category" value={formData.category_id} onChange={(event) => setFormData({ ...formData, category_id: event.target.value })}>
                    <option value="">No category</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </div>
                <div className="calendar-field">
                  <label htmlFor="calendar-location">Location</label>
                  <input id="calendar-location" value={formData.location} onChange={(event) => setFormData({ ...formData, location: event.target.value })} placeholder="Optional" />
                </div>

                {(!editingEvent || editScope === "series") && (
                  <>
                    <div className="calendar-field full">
                      <label htmlFor="calendar-recurrence">Repeat</label>
                      <select id="calendar-recurrence" value={formData.recurrence_rule} onChange={(event) => setFormData({ ...formData, recurrence_rule: event.target.value, recurrence_until: "", recurrence_count: "" })}>
                        <option value="">Does not repeat</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="biweekly">Every 2 weeks</option>
                        <option value="monthly">Monthly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>
                    {formData.recurrence_rule && (
                      <>
                        <div className="calendar-field">
                          <label htmlFor="calendar-repeat-until">Repeat until (optional)</label>
                          <input id="calendar-repeat-until" type="date" min={formData.start_date} value={formData.recurrence_until} onChange={(event) => setFormData({ ...formData, recurrence_until: event.target.value, recurrence_count: "" })} />
                        </div>
                        <div className="calendar-field">
                          <label htmlFor="calendar-repeat-count">Number of occurrences (optional)</label>
                          <input id="calendar-repeat-count" type="number" min="1" step="1" value={formData.recurrence_count} onChange={(event) => setFormData({ ...formData, recurrence_count: event.target.value, recurrence_until: "" })} placeholder="e.g. 10" />
                        </div>
                        <div className="calendar-field full">
                          <div className="calendar-series-note">Leave both limits blank to repeat indefinitely. You can later edit or delete one occurrence without changing the rest of the series.</div>
                        </div>
                      </>
                    )}
                  </>
                )}

                <div className="calendar-field full">
                  <label>Family members involved</label>
                  <div className="calendar-participants">
                    {profiles.map((profile) => {
                      const selected = formData.participant_ids.includes(profile.id);
                      return (
                        <button type="button" key={profile.id} className={`calendar-person ${selected ? "selected" : ""}`} onClick={() => toggleParticipant(profile.id)} aria-pressed={selected}>
                          <span className="calendar-person-avatar">{profile.avatar || "😊"}</span>
                          {profile.display_name}
                        </button>
                      );
                    })}
                  </div>
                  <small style={{ color: "#7b887e" }}>Everyone in the household can see every event. These selections show who is involved.</small>
                </div>
                <div className="calendar-field full">
                  <label htmlFor="calendar-notes">Notes</label>
                  <textarea id="calendar-notes" value={formData.notes} onChange={(event) => setFormData({ ...formData, notes: event.target.value })} placeholder="Optional details..." />
                </div>
              </div>

              {error && <div className="calendar-error">{error}</div>}
              <div className="calendar-modal-actions">
                {editingEvent ? (
                  <button type="button" className="delete" onClick={removeEvent} disabled={saving}>
                    Delete {editingEvent._isOccurrence && editScope === "occurrence" ? "this occurrence" : "event"}
                  </button>
                ) : <span />}
                <div className="calendar-modal-actions-right">
                  <button type="button" onClick={closeForm} disabled={saving}>Cancel</button>
                  <button type="submit" className="save" disabled={saving}>{saving ? "Saving..." : "Save Event"}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}


export default FamilyCalendar;
