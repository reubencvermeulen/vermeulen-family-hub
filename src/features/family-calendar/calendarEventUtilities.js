import {
  addDays,
  dateKey,
  parseDateKey,
  recurrenceMatches,
  observedBirthdayDate,
  nextBirthdayForProfile,
  nextBirthdayForEvent,
  normalizeBirthdayName,
} from "./calendarUtilities";
import { buildPublicHolidays } from "./publicHolidays";

const DAY_MS = 86400000;

function eventOverlapsRange(event, startKey, endKey) {
  return (
    event.start_date <= endKey &&
    (event.end_date || event.start_date) >= startKey
  );
}

export function buildVisibleEvents({
  baseEvents,
  exceptions,
  profiles,
  categories,
  calendarStart,
  calendarEnd,
  visibleMonth,
}) {
  const roots = baseEvents.filter(
    (event) => !event.recurrence_parent_id
  );

  const overrides = baseEvents.filter(
    (event) => event.recurrence_parent_id
  );

  const rootsById = new Map(
    roots.map((event) => [event.id, event])
  );

  const overridesById = new Map(
    overrides.map((event) => [event.id, event])
  );

  const exceptionsByOccurrence = new Map();

  for (const exception of exceptions) {
    exceptionsByOccurrence.set(
      `${exception.series_event_id}:${exception.occurrence_date}`,
      exception
    );
  }

  const result = [];
  const resultOccurrenceKeys = new Set();
  const startKey = dateKey(calendarStart);
  const endKey = calendarEnd;

  for (const root of roots) {
    const isRecurring = Boolean(root.recurrence_rule);
    const first = parseDateKey(root.start_date);
    const duration = Math.max(
      0,
      Math.round(
        (
          parseDateKey(root.end_date || root.start_date) -
          first
        ) / DAY_MS
      )
    );

    let occurrenceIndex = 0;

    // Start at the original series date so recurrence_count remains correct.
    for (
      let cursor = new Date(first);
      dateKey(cursor) <= endKey;
      cursor = addDays(cursor, 1)
    ) {
      const key = dateKey(cursor);

      if (!recurrenceMatches(root, key)) continue;

      occurrenceIndex += 1;

      if (
        root.recurrence_count &&
        occurrenceIndex > root.recurrence_count
      ) {
        break;
      }

      if (root.recurrence_until && key > root.recurrence_until) {
        break;
      }

      const occurrenceEnd = dateKey(addDays(cursor, duration));

      if (occurrenceEnd < startKey) continue;

      const exception = exceptionsByOccurrence.get(
        `${root.id}:${key}`
      );

      if (exception?.is_cancelled) continue;

      const override = exception?.override_event_id
        ? overridesById.get(exception.override_event_id)
        : null;

      const occurrence = override
        ? {
            ...root,
            ...override,
            id: `occ:${root.id}:${key}`,
            _seriesId: root.id,
            _occurrenceDate: key,
            _overrideEventId: override.id,
            _isOccurrence: true,
            _isOverride: true,
          }
        : {
            ...root,
            id: isRecurring ? `occ:${root.id}:${key}` : root.id,
            start_date: key,
            end_date: occurrenceEnd,
            _seriesId: isRecurring ? root.id : null,
            _occurrenceDate: isRecurring ? key : null,
            _isOccurrence: isRecurring,
            _isOverride: false,
          };

      if (eventOverlapsRange(occurrence, startKey, endKey)) {
        result.push(occurrence);

        if (isRecurring) {
          resultOccurrenceKeys.add(`${root.id}:${key}`);
        }
      }
    }
  }

  // Include overrides whose changed dates fall inside this month,
  // even when their original occurrence date falls outside the grid.
  for (const exception of exceptions) {
    if (!exception.override_event_id) continue;

    const override = overridesById.get(exception.override_event_id);
    const root = rootsById.get(exception.series_event_id);

    if (!override || !root) continue;
    if (!eventOverlapsRange(override, startKey, endKey)) continue;

    const occurrenceKey =
      `${root.id}:${exception.occurrence_date}`;

    if (resultOccurrenceKeys.has(occurrenceKey)) continue;

    result.push({
      ...root,
      ...override,
      id: `occ:${root.id}:${exception.occurrence_date}`,
      _seriesId: root.id,
      _occurrenceDate: exception.occurrence_date,
      _overrideEventId: override.id,
      _isOccurrence: true,
      _isOverride: true,
    });

    resultOccurrenceKeys.add(occurrenceKey);
  }

  // Public holidays are generated locally and never stored as family events.
  result.push(
    ...buildPublicHolidays({ calendarStart, calendarEnd, categories })
  );

  // Generate profile birthdays for the visible calendar grid.
  const birthdayCategory = categories.find((category) => {
    const name = category.name?.trim().toLowerCase();
    return name === "birthdays" || name === "birthday";
  });

  for (const profile of profiles) {
    if (!profile.date_of_birth) continue;

    for (
      let year = visibleMonth.getFullYear() - 1;
      year <= visibleMonth.getFullYear() + 1;
      year += 1
    ) {
      const birthday = observedBirthdayDate(
        profile.date_of_birth,
        year
      );

      const key = dateKey(birthday);

      if (key < startKey || key > endKey) continue;

      const age =
        year - Number(profile.date_of_birth.slice(0, 4));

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

  return result.sort(
    (a, b) =>
      a.start_date.localeCompare(b.start_date) ||
      (a.start_time || "").localeCompare(b.start_time || "") ||
      a.title.localeCompare(b.title)
  );
}

export function buildUpcomingBirthdays({
  profiles,
  categories,
  baseEvents,
}) {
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
      .filter((category) =>
        ["birthday", "birthdays"].includes(
          category.name?.trim().toLowerCase()
        )
      )
      .map((category) => category.id)
  );

  const profileNames = profiles
    .filter((profile) => profile.date_of_birth)
    .map((profile) => normalizeBirthdayName(profile.display_name))
    .filter(Boolean);

  const manualBirthdays = baseEvents
    .filter(
      (event) =>
        !event.recurrence_parent_id &&
        event.category_id &&
        birthdayCategoryIds.has(event.category_id) &&
        event.start_date
    )
    .filter((event) => {
      const eventName = normalizeBirthdayName(event.title);

      return !profileNames.some(
        (profileName) =>
          profileName && eventName === profileName
      );
    })
    .map((event) => ({
      id: `event:${event.id}`,
      type: "manual",
      name: event.title,
      avatar:
        Array.from(event.title?.trim() || "?")[0]
          ?.toLocaleUpperCase() || "?",
      ...nextBirthdayForEvent(event),
    }))
    .filter((item) => item.date);

  return [...profileBirthdays, ...manualBirthdays]
    .sort(
      (a, b) =>
        a.days - b.days ||
        a.name.localeCompare(b.name)
    )
    .slice(0, 5);
}
