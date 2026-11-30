// Bright Sky (brightsky.dev): the German Weather Service's (DWD) forecast, an hour a record, each with its `icon`.
// Imported with `&tz=` the place's time zone, so its hours are grouped into the place's days.
import type { Condition, Day } from "../forecast.ts";
import { dayOf, listOf, numberOf, recordOf, SourceError, type Forecast } from "./source.ts";

/** Bright Sky's icons, as the pack's conditions; `wind` and nothing say nothing of the sky. */
const BY_ICON: Record<string, Condition> = {
  "clear-day": "clear",
  "clear-night": "clear",
  "partly-cloudy-day": "cloudy",
  "partly-cloudy-night": "cloudy",
  cloudy: "overcast",
  fog: "fog",
  rain: "rain",
  sleet: "sleet",
  snow: "snow",
  hail: "hail",
  thunderstorm: "thunder",
};

/** The conditions from mildest to most telling: a day is its most telling one that lasts two hours or more. */
const TELLING: Condition[] = ["clear", "cloudy", "overcast", "fog", "drizzle", "showers", "snow-showers", "rain", "sleet", "snow", "hail", "thunder"];

/** The condition of a day's hours: the most telling that two hours or more have, else the most telling of all. */
export function dayCondition(hours: Condition[]): Condition | undefined {
  const count = new Map<Condition, number>();
  for (const hour of hours) count.set(hour, (count.get(hour) ?? 0) + 1);
  const ranked = [...count.keys()].sort((a, b) => TELLING.indexOf(b) - TELLING.indexOf(a));
  return ranked.find((condition) => (count.get(condition) ?? 0) >= 2) ?? ranked[0];
}

/**
 * The days of Bright Sky's `/weather` response, its hours grouped by the date each starts, as written: each day's
 * highest and lowest temperature, and its weather.
 *
 * @example
 * fromBrightSky({ weather: [{ timestamp: "2026-12-01T13:00:00+01:00", temperature: 4.2, icon: "rain" }] });
 */
export function fromBrightSky(response: unknown): Forecast {
  const hours = recordOf(response).weather;
  if (!Array.isArray(hours)) throw new SourceError("A Bright Sky forecast needs its `weather`: import `https://api.brightsky.dev/weather?lat=…&lon=…&date=…&last_date=…&tz=…`.");
  const days = new Map<string, { day: Day; conditions: Condition[] }>();
  for (const given of listOf(hours)) {
    const hour = recordOf(given);
    const date = dayOf(hour.timestamp);
    const entry = days.get(date) ?? { day: { date }, conditions: [] };
    days.set(date, entry);
    const temperature = numberOf(hour.temperature);
    if (temperature !== undefined) {
      entry.day.high = Math.max(entry.day.high ?? temperature, temperature);
      entry.day.low = Math.min(entry.day.low ?? temperature, temperature);
    }
    const condition = typeof hour.icon === "string" ? BY_ICON[hour.icon] : undefined;
    if (condition !== undefined) entry.conditions.push(condition);
  }
  const forecast = [...days.values()].map(({ day, conditions }) => {
    const condition = dayCondition(conditions);
    return condition === undefined ? day : { ...day, condition };
  });
  return { days: forecast, unit: "°C" };
}
