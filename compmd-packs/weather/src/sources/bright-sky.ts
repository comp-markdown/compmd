// Bright Sky (brightsky.dev): the German Weather Service's (DWD) data, in two responses: `/weather`, an hour a record,
// each with its `icon`, imported with `&tz=` the place's time zone so its hours fall in the place's days; and
// `/current_weather`, the weather now. Temperatures in °C, winds in km/h.
import { dayCondition, type Condition, type Hour, type Now } from "../forecast.ts";
import { daysOfHours, listOf, numberOf, recordOf, SourceError, textOf, withDefined, type Forecast } from "./source.ts";

/** What to import for each view. */
export const BRIGHT_SKY_NEEDS = {
  daily: "`https://api.brightsky.dev/weather?lat=…&lon=…&date=…&last_date=…&tz=…`",
  hourly: "`https://api.brightsky.dev/weather?lat=…&lon=…&date=…&tz=…`",
  now: "`https://api.brightsky.dev/current_weather?lat=…&lon=…&tz=…`, or its `/weather`",
  today: "`https://api.brightsky.dev/current_weather?lat=…&lon=…&tz=…`, or its `/weather`",
};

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

const conditionOf = (icon: unknown): Condition | undefined => (typeof icon === "string" ? BY_ICON[icon] : undefined);
const nightOf = (icon: unknown): boolean | undefined => (typeof icon === "string" && icon.endsWith("-night") ? true : undefined);

/** A record of Bright Sky's as an hour. */
const hourOf = (record: Record<string, unknown>): Hour =>
  withDefined<Hour>({ time: String(record.timestamp) }, { temperature: numberOf(record.temperature), condition: conditionOf(record.icon), rainChance: numberOf(record.precipitation_probability), night: nightOf(record.icon) });

/** A record of Bright Sky's as the weather now. */
const nowOf = (record: Record<string, unknown>): Now =>
  withDefined<Now>(
    {},
    {
      time: textOf(record.timestamp),
      temperature: numberOf(record.temperature),
      condition: conditionOf(record.icon),
      windSpeed: numberOf(record.wind_speed) ?? numberOf(record.wind_speed_10),
      windDirection: numberOf(record.wind_direction) ?? numberOf(record.wind_direction_10),
      humidity: numberOf(record.relative_humidity),
      rainChance: numberOf(record.precipitation_probability),
      night: nightOf(record.icon),
    },
  );

/**
 * The weather now, the hours and the days of a Bright Sky response: `/weather`'s hours, the days they make (each its
 * highest, lowest and most telling weather) and its first hour as now; or `/current_weather`'s weather now.
 *
 * @example
 * fromBrightSky({ weather: [{ timestamp: "2026-12-01T13:00:00+01:00", temperature: 4.2, icon: "rain" }] });
 */
export function fromBrightSky(response: unknown): Forecast {
  const weather = recordOf(response).weather;
  if (!Array.isArray(weather)) {
    if (typeof weather === "object" && weather !== null) return { days: [], hours: [], now: nowOf(recordOf(weather)), unit: "°C", windUnit: "km/h" };
    throw new SourceError(`A Bright Sky forecast needs its \`weather\`: import ${BRIGHT_SKY_NEEDS.daily}.`);
  }
  const records = listOf(weather).map(recordOf);
  const hours = records.map(hourOf);
  const forecast: Forecast = { days: daysOfHours(hours, dayCondition), hours, unit: "°C", windUnit: "km/h" };
  const first = records[0];
  if (first) forecast.now = nowOf(first);
  return forecast;
}
