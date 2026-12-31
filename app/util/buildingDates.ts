/**
 * Dates as people at the building read them. Always in the building's own time
 * zone: the server runs on UTC, and guests may be anywhere, but "until Monday"
 * has to mean the same day for everyone.
 */
const TIME_ZONE = "America/Chicago";

const formatters = {
  /** Oct 3, or Oct 3, 2025 when it isn't this year. */
  short: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  }),
  shortWithYear: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: TIME_ZONE,
  }),
  long: new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }),
  longWithYear: new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: TIME_ZONE,
  }),
  day: new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  }),
  time: new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }),
  year: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    timeZone: TIME_ZONE,
  }),
};

/** "Oct 3", with the year added when it isn't the current one. */
export function formatShortDate(date: Date, now = new Date()): string {
  const isThisYear =
    formatters.year.format(date) === formatters.year.format(now);
  return isThisYear
    ? formatters.short.format(date)
    : formatters.shortWithYear.format(date);
}

/** "Monday, October 19" */
export function formatLongDate(date: Date): string {
  return formatters.long.format(date);
}

/** "April 9, 2027" */
export function formatFullDate(date: Date): string {
  return formatters.longWithYear.format(date);
}

/** "Thu, Oct 8 at 2:14 PM" */
export function formatDateTime(date: Date): string {
  return `${formatters.day.format(date)} at ${formatters.time.format(date)}`;
}
