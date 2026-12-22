export const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function emptyEventForm(date, creatorProfileId) {
  return {
    title: "",
    start_date: date,
    end_date: date,
    is_all_day: true,
    start_time: "",
    end_time: "",
    category_id: "",
    is_important: false,
    location: "",
    notes: "",
    participant_ids: creatorProfileId ? [creatorProfileId] : [],
    recurrence_rule: "",
    recurrence_until: "",
    recurrence_count: "",
  };
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function addMonthsClamped(date, amount) {
  const targetMonth = date.getMonth() + amount;
  const first = new Date(date.getFullYear(), targetMonth, 1);

  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(
      date.getDate(),
      daysInMonth(first.getFullYear(), first.getMonth())
    )
  );
}

export function addYearsClamped(date, amount) {
  const year = date.getFullYear() + amount;

  return new Date(
    year,
    date.getMonth(),
    Math.min(date.getDate(), daysInMonth(year, date.getMonth()))
  );
}

export function recurrenceMatches(root, occurrenceDate) {
  const start = parseDateKey(root.start_date);
  const current = parseDateKey(occurrenceDate);

  if (current < start) return false;

  const diffDays = Math.round((current - start) / 86400000);
  const rule = root.recurrence_rule;

  if (!rule) return occurrenceDate === root.start_date;
  if (rule === "daily") return true;
  if (rule === "weekly") return diffDays % 7 === 0;
  if (rule === "biweekly") return diffDays % 14 === 0;

  if (rule === "monthly") {
    const months =
      (current.getFullYear() - start.getFullYear()) * 12 +
      current.getMonth() -
      start.getMonth();

    return (
      months >= 0 &&
      dateKey(addMonthsClamped(start, months)) === occurrenceDate
    );
  }

  if (rule === "yearly") {
    const years = current.getFullYear() - start.getFullYear();

    return (
      years >= 0 &&
      dateKey(addYearsClamped(start, years)) === occurrenceDate
    );
  }

  return false;
}

export function observedBirthdayDate(dateOfBirth, year) {
  const [, month, day] = dateOfBirth.split("-").map(Number);

  if (
    month === 2 &&
    day === 29 &&
    !(
      (year % 4 === 0 && year % 100 !== 0) ||
      year % 400 === 0
    )
  ) {
    return new Date(year, 2, 1);
  }

  return new Date(year, month - 1, day);
}

export function nextBirthdayForProfile(profile, fromDate = new Date()) {
  if (!profile.date_of_birth) return null;

  const today = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );

  let candidate = observedBirthdayDate(
    profile.date_of_birth,
    today.getFullYear()
  );

  if (candidate < today) {
    candidate = observedBirthdayDate(
      profile.date_of_birth,
      today.getFullYear() + 1
    );
  }

  const days = Math.round((candidate - today) / 86400000);

  return { date: candidate, days };
}

export function nextBirthdayForEvent(event, fromDate = new Date()) {
  if (!event.start_date) return null;

  const today = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );

  let candidate = observedBirthdayDate(
    event.start_date,
    today.getFullYear()
  );

  if (candidate < today) {
    candidate = observedBirthdayDate(
      event.start_date,
      today.getFullYear() + 1
    );
  }

  const days = Math.round((candidate - today) / 86400000);

  return { date: candidate, days };
}

export function normalizeBirthdayName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}