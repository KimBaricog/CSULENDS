// Works out whether an item is lent out right now, and when it is free again.
// Dates are plain "YYYY-MM-DD" text, in the student's own time zone, so they
// compare correctly as strings.

export const toDateText = (date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

export const todayText = () => toDateText(new Date());

export const addDaysText = (text, amount) => {
  const date = new Date(`${text}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return toDateText(date);
};

export const formatShortDate = (text) =>
  new Date(`${text}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

// loans: the item's accepted, not-yet-returned loans ({ start_date, end_date }).
// Returns:
//   borrowed    – someone has it now (the loan has started and is not returned)
//   overdue     – it should have come back already, so we cannot promise a date
//   availableOn – the first day it is free again (null when not borrowed or overdue)
//   upcoming    – accepted bookings that have not started yet
export function availabilityOf(loans = [], today = todayText()) {
  const sorted = [...loans].sort((a, b) =>
    a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0,
  );
  const upcoming = sorted.filter((loan) => loan.start_date > today);
  const current = sorted.filter((loan) => loan.start_date <= today);

  if (current.length === 0) {
    return { borrowed: false, overdue: false, availableOn: null, upcoming };
  }

  let lastEnd = current.reduce(
    (max, loan) => (loan.end_date > max ? loan.end_date : max),
    current[0].end_date,
  );

  if (lastEnd < today) {
    return { borrowed: true, overdue: true, availableOn: null, upcoming };
  }

  // A booking that starts right when this loan ends keeps the item away longer.
  upcoming.forEach((loan) => {
    if (loan.start_date <= addDaysText(lastEnd, 1) && loan.end_date > lastEnd) {
      lastEnd = loan.end_date;
    }
  });

  return {
    borrowed: true,
    overdue: false,
    availableOn: addDaysText(lastEnd, 1),
    upcoming,
  };
}

// Short label for badges, e.g. "Available Dec 15" or "Return overdue".
export const availabilityLabel = (availability) =>
  availability.overdue
    ? "Return overdue"
    : `Available ${formatShortDate(availability.availableOn)}`;
