import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getFamilyProfiles } from "../../services/household/familyProfileService";

import {
  getCalendarCategories,
  getCalendarEventData,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  replaceCalendarEventParticipants,
  saveCalendarEventException,
  getCalendarPendingApprovals,
  markCalendarApprovalApproved,
} from "../../services/household/calendarService";

import {
  buildVisibleEvents,
  buildUpcomingBirthdays,
} from "./calendarEventUtilities";

import {
  addDays,
  dateKey,
  monthStart,
  parseDateKey,
} from "./calendarUtilities";

export default function useFamilyCalendar({
  householdId,
  visibleMonth,
}) {
  const [categories, setCategories] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [baseEvents, setBaseEvents] = useState([]);
  const [participantsByEvent, setParticipantsByEvent] = useState({});
  const [exceptions, setExceptions] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const requestIdRef = useRef(0);

  const calendarStart = useMemo(() => {
    const first = monthStart(visibleMonth);
    return addDays(first, -first.getDay());
  }, [visibleMonth]);

  const calendarDays = useMemo(
    () =>
      Array.from(
        { length: 42 },
        (_, index) => addDays(calendarStart, index)
      ),
    [calendarStart]
  );

  const calendarEnd = dateKey(
    addDays(calendarStart, 41)
  );

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    try {
      setLoading(true);
      setError("");

      const [
        categoryRows,
        profileRows,
        eventData,
        approvalRows,
      ] = await Promise.all([
        getCalendarCategories(householdId),
        getFamilyProfiles(householdId),
        getCalendarEventData(householdId),
        getCalendarPendingApprovals(householdId),
      ]);

      if (requestId !== requestIdRef.current) return;

      setCategories(categoryRows);
      setProfiles(profileRows);
      setBaseEvents(eventData.events);
      setExceptions(eventData.exceptions);
      setParticipantsByEvent(eventData.participantsByEvent);
      setPendingApprovals(approvalRows);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      setError(
        err.message || "Unable to load the family calendar."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [householdId]);

  useEffect(() => {
    refresh();

    return () => {
      // Invalidate any request still running when the component
      // unmounts or the household changes.
      requestIdRef.current += 1;
    };
  }, [refresh]);

  const visibleEvents = useMemo(
    () =>
      buildVisibleEvents({
        baseEvents,
        exceptions,
        profiles,
        categories,
        calendarStart,
        calendarEnd,
        visibleMonth,
      }),
    [
      baseEvents,
      exceptions,
      profiles,
      categories,
      calendarStart,
      calendarEnd,
      visibleMonth,
    ]
  );

  const upcomingBirthdays = useMemo(
    () =>
      buildUpcomingBirthdays({
        profiles,
        categories,
        baseEvents,
      }),
    [profiles, categories, baseEvents]
  );

  const categoryById = useMemo(
    () =>
      new Map(
        categories.map((category) => [
          category.id,
          category,
        ])
      ),
    [categories]
  );

  const profileById = useMemo(
    () =>
      new Map(
        profiles.map((profile) => [
          profile.id,
          profile,
        ])
      ),
    [profiles]
  );

    const eventsByDate = useMemo(() => {
    const result = new Map();
    const rangeStart = dateKey(calendarStart);

    for (const event of visibleEvents) {
      const startKey =
        event.start_date < rangeStart
          ? rangeStart
          : event.start_date;

      const eventEnd = event.end_date || event.start_date;

      const endKey =
        eventEnd > calendarEnd
          ? calendarEnd
          : eventEnd;

      for (
        let cursor = parseDateKey(startKey);
        dateKey(cursor) <= endKey;
        cursor = addDays(cursor, 1)
      ) {
        const key = dateKey(cursor);

        if (!result.has(key)) {
          result.set(key, []);
        }

        result.get(key).push(event);
      }
    }

    return result;
  }, [visibleEvents, calendarStart, calendarEnd]);

  function participantsForEvent(event) {
    if (event._birthday) {
      return event._birthdayProfile
        ? [event._birthdayProfile]
        : [];
    }

    const ids = event._isOverride
      ? participantsByEvent[event._overrideEventId] || []
      : event._isOccurrence
        ? participantsByEvent[event._seriesId] || []
        : participantsByEvent[event.id] || [];

    return ids
      .map((id) => profileById.get(id))
      .filter(Boolean);
  }

  function participantIdsForEvent(event) {
    if (event._isOverride) {
      return participantsByEvent[event._overrideEventId] || [];
    }

    if (event._isOccurrence) {
      return participantsByEvent[event._seriesId] || [];
    }

    return participantsByEvent[event.id] || [];
  }

  async function saveEvent({
    formData,
    editingEvent,
    editScope,
    approvalId = null,
  }) {
    if (!formData.title.trim()) {
      throw new Error("Please enter an event title.");
    }

    if (formData.end_date < formData.start_date) {
      throw new Error(
        "The end date cannot be before the start date."
      );
    }

    if (
      !formData.is_all_day &&
      formData.end_time &&
      formData.start_time &&
      formData.end_time <= formData.start_time &&
      formData.end_date === formData.start_date
    ) {
      throw new Error(
        "The end time must be after the start time."
      );
    }

    if (
      !editingEvent &&
      formData.recurrence_until &&
      formData.recurrence_until < formData.start_date
    ) {
      throw new Error(
        "The recurrence end date must be on or after the event start date."
      );
    }

    if (
      !editingEvent &&
      formData.recurrence_count &&
      (
        !Number.isInteger(Number(formData.recurrence_count)) ||
        Number(formData.recurrence_count) < 1
      )
    ) {
      throw new Error(
        "The number of occurrences must be at least one."
      );
    }

    const eventData = {
      title: formData.title.trim(),
      start_date: formData.start_date,
      end_date: formData.end_date || formData.start_date,
      is_all_day: formData.is_all_day,
      start_time: formData.is_all_day
        ? null
        : formData.start_time || null,
      end_time: formData.is_all_day
        ? null
        : formData.end_time || null,
      category_id: formData.category_id || null,
      is_important: Boolean(formData.is_important),
      location: formData.location.trim() || null,
      notes: formData.notes.trim() || null,
    };

    const recurrenceData = {
      recurrence_rule: formData.recurrence_rule || null,
      recurrence_until: formData.recurrence_rule
        ? formData.recurrence_until || null
        : null,
      recurrence_count:
        formData.recurrence_rule && formData.recurrence_count
          ? Number(formData.recurrence_count)
          : null,
    };

    setSaving(true);
    setError("");

    try {
      let savedEventId = null;
      if (!editingEvent) {
        const savedEvent = await createCalendarEvent({
          ...eventData,
          ...recurrenceData,
          household_id: householdId,
        });

        savedEventId = savedEvent.id;
        await replaceCalendarEventParticipants(
          householdId,
          savedEvent.id,
          formData.participant_ids
        );
      } else if (
        editingEvent._isOccurrence &&
        editScope === "occurrence"
      ) {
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

        const overrideRow = editingEvent._overrideEventId
          ? await updateCalendarEvent(
              editingEvent._overrideEventId,
              householdId,
              overrideData
            )
          : await createCalendarEvent(overrideData);

        savedEventId = overrideRow.id;
        await replaceCalendarEventParticipants(
          householdId,
          overrideRow.id,
          formData.participant_ids
        );

        await saveCalendarEventException({
          household_id: householdId,
          series_event_id: seriesId,
          occurrence_date: occurrenceDate,
          is_cancelled: false,
          override_event_id: overrideRow.id,
        });
      } else {
        const seriesId = editingEvent._isOccurrence
          ? editingEvent._seriesId
          : editingEvent.id;

        const updatedEvent = await updateCalendarEvent(
          seriesId,
          householdId,
          {
            ...eventData,
            ...recurrenceData,
          }
        );
        savedEventId = updatedEvent.id;

        await replaceCalendarEventParticipants(
          householdId,
          seriesId,
          formData.participant_ids
        );
      }

      if (approvalId && savedEventId) {
        await markCalendarApprovalApproved(
          approvalId,
          householdId,
          savedEventId
        );
      }

      await refresh();
    } catch (err) {
      setError(err.message || "Unable to save this event.");
      throw err;
    } finally {
      setSaving(false);
    }
  }

  async function removeEvent(editingEvent, editScope) {
    if (!editingEvent || editingEvent._birthday) return;

    const occurrenceOnly =
      editingEvent._isOccurrence &&
      editScope === "occurrence";

    setSaving(true);
    setError("");

    try {
      if (occurrenceOnly) {
        const seriesId = editingEvent._seriesId;
        const occurrenceDate = editingEvent._occurrenceDate;

        if (editingEvent._overrideEventId) {
          await deleteCalendarEvent(
            editingEvent._overrideEventId,
            householdId
          );
        }

        await saveCalendarEventException({
          household_id: householdId,
          series_event_id: seriesId,
          occurrence_date: occurrenceDate,
          is_cancelled: true,
          override_event_id: null,
        });
      } else {
        const seriesId = editingEvent._isOccurrence
          ? editingEvent._seriesId
          : editingEvent.id;

        await deleteCalendarEvent(seriesId, householdId);
      }

      await refresh();
    } catch (err) {
      setError(err.message || "Unable to delete this event.");
      throw err;
    } finally {
      setSaving(false);
    }
  }

  return {
    categories,
    profiles,
    baseEvents,
    pendingApprovals,
    participantsByEvent,
    loading,
    saving,
    error,
    setError,

    calendarStart,
    calendarDays,
    calendarEnd,

    visibleEvents,
    upcomingBirthdays,
    eventsByDate,

    categoryById,
    profileById,
    participantsForEvent,
    participantIdsForEvent,

    refresh,
    saveEvent,
    removeEvent,
  };
}