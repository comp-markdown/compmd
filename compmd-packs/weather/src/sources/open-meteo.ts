// Open-Meteo (open-meteo.com): a daily forecast, imported with
// `daily=weather_code,temperature_2m_max,temperature_2m_min`, one list per field, its weather WMO codes.
import { wmoCondition, type Day } from "../forecast.ts";
import { dayOf, listOf, numberOf, recordOf, SourceError, type Forecast } from "./source.ts";

/**
 * The days of Open-Meteo's response, and the unit its `daily_units` gives.
 *
 * @example
 * fromOpenMeteo({ daily: { time: ["2026-12-01"], weather_code: [61], temperature_2m_max: [6], temperature_2m_min: [2] } });
 */
export function fromOpenMeteo(response: unknown): Forecast {
  const given = recordOf(response);
  const daily = recordOf(given.daily);
  if (!Array.isArray(daily.time)) throw new SourceError("An Open-Meteo forecast needs its `daily` with `time`: import it with `daily=weather_code,temperature_2m_max,temperature_2m_min`.");
  const [codes, highs, lows] = [listOf(daily.weather_code), listOf(daily.temperature_2m_max), listOf(daily.temperature_2m_min)];
  const days = daily.time.map((time, i): Day => {
    const day: Day = { date: dayOf(time) };
    const condition = wmoCondition(numberOf(codes[i]));
    const [high, low] = [numberOf(highs[i]), numberOf(lows[i])];
    if (condition !== undefined) day.condition = condition;
    if (high !== undefined) day.high = high;
    if (low !== undefined) day.low = low;
    return day;
  });
  const unit = recordOf(given.daily_units).temperature_2m_max;
  return { days, unit: typeof unit === "string" ? unit : "°C" };
}
