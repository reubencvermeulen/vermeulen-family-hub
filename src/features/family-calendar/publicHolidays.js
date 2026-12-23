import { dateKey } from "./calendarUtilities.js";

// Gregorian Easter calculation (Meeus/Jones/Butcher algorithm).
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function nthWeekdayOfMonth(year, month, weekday, occurrence) {
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (occurrence - 1) * 7);
}

function lastMondayOnOrBefore(year, month, day) {
  const date = new Date(year, month, day);
  date.setDate(date.getDate() - ((date.getDay() - 1 + 7) % 7));
  return date;
}

function holiday(title, date, categoryId) {
  const key = dateKey(date);
  return {
    id: `public-holiday:${key}:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    title,
    start_date: key,
    end_date: key,
    is_all_day: true,
    start_time: null,
    end_time: null,
    category_id: categoryId || null,
    _publicHoliday: true,
  };
}

/** Returns Canadian federal public holidays plus Ontario Family Day in range. */
export function buildPublicHolidays({ calendarStart, calendarEnd, categories }) {
  const publicHolidayCategory = categories.find(
    (category) => category.name?.trim().toLowerCase() === "public holidays"
  );
  const categoryId = publicHolidayCategory?.id || null;
  const firstYear = calendarStart.getFullYear();
  const lastYear = Number(calendarEnd.slice(0, 4));
  const rangeStart = dateKey(calendarStart);
  const result = [];

  for (let year = firstYear; year <= lastYear; year += 1) {
    const easter = easterSunday(year);
    const goodFriday = new Date(easter);
    goodFriday.setDate(goodFriday.getDate() - 2);

    const dates = [
      holiday("New Year's Day", new Date(year, 0, 1), categoryId),
      holiday("Family Day", nthWeekdayOfMonth(year, 1, 1, 3), categoryId),
      holiday("Good Friday", goodFriday, categoryId),
      holiday("Victoria Day", lastMondayOnOrBefore(year, 4, 24), categoryId),
      holiday("Canada Day", new Date(year, 6, 1), categoryId),
      holiday("Labour Day", nthWeekdayOfMonth(year, 8, 1, 1), categoryId),
      holiday("Thanksgiving", nthWeekdayOfMonth(year, 9, 1, 2), categoryId),
      holiday("Remembrance Day", new Date(year, 10, 11), categoryId),
      holiday("Christmas Day", new Date(year, 11, 25), categoryId),
      holiday("Boxing Day", new Date(year, 11, 26), categoryId),
    ];

    result.push(...dates.filter(
      (item) => item.start_date >= rangeStart && item.start_date <= calendarEnd
    ));
  }

  return result;
}
