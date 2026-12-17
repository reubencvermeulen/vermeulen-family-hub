
function parseDateOnly(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function getAge(dateOfBirth, today = new Date()) {
  if (!dateOfBirth) return null;

  const birthDate = parseDateOnly(dateOfBirth);

  let age = today.getFullYear() - birthDate.getFullYear();

  const birthdayThisYear = new Date(
    today.getFullYear(),
    birthDate.getMonth(),
    birthDate.getDate()
  );

  // A February 29 birthday is celebrated on March 1
  // in years that are not leap years.
  if (birthDate.getMonth() === 1 && birthDate.getDate() === 29) {
    const isLeapYear =
      new Date(today.getFullYear(), 1, 29).getDate() === 29;

    if (!isLeapYear) {
      birthdayThisYear.setDate(1);
      birthdayThisYear.setMonth(2);
    }
  }

  if (today < birthdayThisYear) {
    age--;
  }

  return age;
}

export function getNextBirthday(dateOfBirth, today = new Date()) {
  if (!dateOfBirth) return null;

  const birthDate = parseDateOnly(dateOfBirth);
  const currentYear = today.getFullYear();

  function birthdayForYear(year) {
    if (birthDate.getMonth() === 1 && birthDate.getDate() === 29) {
      const isLeapYear =
        new Date(year, 1, 29).getDate() === 29;

      if (!isLeapYear) {
        return new Date(year, 2, 1);
      }
    }

    return new Date(
      year,
      birthDate.getMonth(),
      birthDate.getDate()
    );
  }

  let nextBirthday = birthdayForYear(currentYear);

  // Compare calendar dates, ignoring the current time.
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  if (nextBirthday < todayDate) {
    nextBirthday = birthdayForYear(currentYear + 1);
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  return Math.round(
    (nextBirthday - todayDate) / millisecondsPerDay
  );
}
