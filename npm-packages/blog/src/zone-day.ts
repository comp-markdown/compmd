// The day a moment falls on in a blog's time zone, for when a scheduled post appears (`timezone` in its config).

/** The time zone a blog without `timezone` keeps its days in. */
export const DEFAULT_TIMEZONE = "UTC";

/** Whether `name` is a time zone `Intl` knows: an IANA name, such as `Europe/Istanbul`, or `UTC`. */
export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/**
 * The day `moment` (RFC 3339) falls on in `timeZone`, `YYYY-MM-DD`.
 *
 * @example
 * zoneDay("2026-12-05T22:30:00Z", "Europe/Istanbul"); // "2026-12-06"
 */
export function zoneDay(moment: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(moment));
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((each) => each.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
