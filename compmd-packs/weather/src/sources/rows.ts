// Rows, from any source a document imports, their fields named by the use; a condition's name or a WMO code. A row
// with a `date` is a day; one with a `time` an hour; the first row is the weather now, its details in fields of their
// own names (`feels-like`, `wind`, `wind-direction`, `humidity`, `rain-chance`, `sunrise`, `sunset`).
import { conditionOf, type Day, type Hour, type Now } from "../forecast.ts";
import { listOf, numberOf, recordOf, textOf, withDefined, type Forecast } from "./source.ts";

/** Which field of a row is which. */
export interface Fields {
  date: string;
  condition: string;
  high: string;
  low: string;
  time: string;
  temperature: string;
}

/** A wind's speed and unit: a number, in km/h, or its text with its unit, `12 mph`. */
function windOf(value: unknown): { speed?: number; unit?: string } {
  const number = numberOf(value);
  if (number !== undefined) return { speed: number };
  const match = typeof value === "string" ? /^\s*(\d+(?:\.\d+)?)\s*([a-z/]+)\s*$/i.exec(value) : null;
  return match ? { speed: Number(match[1]), unit: match[2] } : {};
}

/**
 * The weather now, the hours and the days of `rows`, read by `fields`, with `unit`. A field a row doesn't have, or
 * that isn't what it should be, is left out; rows that aren't a list are no weather.
 *
 * @example
 * fromRows([{ date: "2026-12-01", condition: "rain", high: 6, low: 2 }], { date: "date", condition: "condition", high: "high", low: "low", time: "time", temperature: "temperature" }, "°C");
 */
export function fromRows(rows: unknown, fields: Fields, unit: string): Forecast {
  const records = listOf(rows).map(recordOf);
  const days = records
    .filter((row) => typeof row[fields.date] === "string")
    .map((row) => withDefined<Day>({ date: String(row[fields.date]) }, { condition: conditionOf(row[fields.condition]), high: numberOf(row[fields.high]), low: numberOf(row[fields.low]) }));
  const hours = records
    .filter((row) => typeof row[fields.time] === "string")
    .map((row) => withDefined<Hour>({ time: String(row[fields.time]) }, { condition: conditionOf(row[fields.condition]), temperature: numberOf(row[fields.temperature]), rainChance: numberOf(row["rain-chance"]) }));
  const forecast: Forecast = { days, hours, unit, windUnit: "km/h" };
  const first = records[0];
  if (first) {
    const wind = windOf(first.wind);
    if (wind.unit) forecast.windUnit = wind.unit;
    forecast.now = withDefined<Now>(
      {},
      {
        time: textOf(first[fields.time]),
        condition: conditionOf(first[fields.condition]),
        temperature: numberOf(first[fields.temperature]),
        feelsLike: numberOf(first["feels-like"]),
        windSpeed: wind.speed,
        windDirection: numberOf(first["wind-direction"]),
        humidity: numberOf(first.humidity),
        rainChance: numberOf(first["rain-chance"]),
        sunrise: textOf(first.sunrise),
        sunset: textOf(first.sunset),
      },
    );
  }
  return forecast;
}
