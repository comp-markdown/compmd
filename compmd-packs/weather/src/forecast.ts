// An Open-Meteo forecast, as a document imports it (docs/first-components.md, *Weather*): its daily series read into
// days. Only what the request's `daily` asked for is there, so each field may be missing.

/** One day of the forecast. */
export interface Day {
  /** Its date, `2026-11-30`. */
  date: string;
  /** Its WMO weather code, when the forecast has one. */
  code?: number;
  high?: number;
  low?: number;
}

/** The days of a forecast, and the unit of its temperatures (`°C`). */
export interface Forecast {
  days: Day[];
  unit: string;
}

/** What a forecast's data can't be read as: the host reports the message, and the reader sees the fallback. */
export class ForecastError extends Error {}

const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const numbers = (value: unknown): (number | undefined)[] => (Array.isArray(value) ? value.map((item) => (typeof item === "number" && Number.isFinite(item) ? item : undefined)) : []);

/**
 * The days of `forecast`, Open-Meteo's response with `daily` (`time`, and `weather_code`, `temperature_2m_max` and
 * `temperature_2m_min` when asked for), the first `days` of them when given.
 *
 * @example
 * forecastOf({ daily: { time: ["2026-11-30"], weather_code: [3] }, daily_units: { temperature_2m_max: "°C" } });
 * // { days: [{ date: "2026-11-30", code: 3 }], unit: "°C" }
 */
export function forecastOf(forecast: unknown, days?: number): Forecast {
  const given = record(forecast);
  const daily = record(given.daily);
  if (!Array.isArray(daily.time)) throw new ForecastError("A weather forecast needs Open-Meteo's `daily` with its `time`: import it with `daily=weather_code,temperature_2m_max,temperature_2m_min`.");
  const codes = numbers(daily.weather_code);
  const highs = numbers(daily.temperature_2m_max);
  const lows = numbers(daily.temperature_2m_min);
  const read = daily.time.map((date, i): Day => {
    const day: Day = { date: String(date) };
    const [code, high, low] = [codes[i], highs[i], lows[i]];
    if (code !== undefined) day.code = code;
    if (high !== undefined) day.high = high;
    if (low !== undefined) day.low = low;
    return day;
  });
  const units = record(given.daily_units);
  const unit = typeof units.temperature_2m_max === "string" ? units.temperature_2m_max : "°C";
  return { days: days === undefined ? read : read.slice(0, Math.max(0, Math.floor(days))), unit };
}
