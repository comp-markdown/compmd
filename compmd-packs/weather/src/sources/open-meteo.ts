// Open-Meteo (open-meteo.com): a forecast imported with any of `current=`, `hourly=` and `daily=`, one list per field,
// its weather WMO codes, its times in the place's own (`timezone=auto`).
import { wmoCondition, type Day, type Hour, type Now } from "../forecast.ts";
import { dayOf, listOf, numberOf, recordOf, SourceError, textOf, withDefined, type Forecast } from "./source.ts";

/** What to import for each view, as the parts of Open-Meteo's URL. */
export const OPEN_METEO_NEEDS = {
  daily: "`daily=weather_code,temperature_2m_max,temperature_2m_min`",
  hourly: "`hourly=weather_code,temperature_2m,precipitation_probability,is_day`",
  now: "`current=weather_code,temperature_2m,is_day` and `daily=temperature_2m_max,temperature_2m_min`",
  today: "`current=weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day` and `daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max`",
};

/** Open-Meteo's `is_day`, 1 or 0, as whether it is night. */
const nightOf = (isDay: unknown): boolean | undefined => (isDay === 0 ? true : isDay === 1 ? false : undefined);

function daysOf(daily: Record<string, unknown>): Day[] {
  const [codes, highs, lows] = [listOf(daily.weather_code), listOf(daily.temperature_2m_max), listOf(daily.temperature_2m_min)];
  return listOf(daily.time).map((time, i) => withDefined<Day>({ date: dayOf(time) }, { condition: wmoCondition(numberOf(codes[i])), high: numberOf(highs[i]), low: numberOf(lows[i]) }));
}

function hoursOf(hourly: Record<string, unknown>): Hour[] {
  const [codes, temperatures, chances, days] = [listOf(hourly.weather_code), listOf(hourly.temperature_2m), listOf(hourly.precipitation_probability), listOf(hourly.is_day)];
  return listOf(hourly.time).map((time, i) =>
    withDefined<Hour>({ time: String(time) }, { condition: wmoCondition(numberOf(codes[i])), temperature: numberOf(temperatures[i]), rainChance: numberOf(chances[i]), night: nightOf(days[i]) }),
  );
}

/** The weather now, from `current`, with today's chance of rain, sunrise and sunset from `daily`'s first day. */
function nowOf(current: Record<string, unknown>, daily: Record<string, unknown>): Now {
  return withDefined<Now>(
    {},
    {
      time: textOf(current.time),
      condition: wmoCondition(numberOf(current.weather_code)),
      temperature: numberOf(current.temperature_2m),
      feelsLike: numberOf(current.apparent_temperature),
      windSpeed: numberOf(current.wind_speed_10m),
      windDirection: numberOf(current.wind_direction_10m),
      humidity: numberOf(current.relative_humidity_2m),
      night: nightOf(current.is_day),
      rainChance: numberOf(listOf(daily.precipitation_probability_max)[0]),
      sunrise: textOf(listOf(daily.sunrise)[0]),
      sunset: textOf(listOf(daily.sunset)[0]),
    },
  );
}

/**
 * The weather now, the hours and the days of Open-Meteo's response, as much as it holds, with the units it gives.
 *
 * @example
 * fromOpenMeteo({ daily: { time: ["2026-12-01"], weather_code: [61], temperature_2m_max: [6], temperature_2m_min: [2] } });
 */
export function fromOpenMeteo(response: unknown): Forecast {
  const given = recordOf(response);
  const [daily, hourly, current] = [recordOf(given.daily), recordOf(given.hourly), recordOf(given.current)];
  if (!Array.isArray(daily.time) && !Array.isArray(hourly.time) && given.current === undefined) throw new SourceError(`An Open-Meteo forecast needs its \`daily\`, \`hourly\` or \`current\`: import it with ${OPEN_METEO_NEEDS.daily}.`);
  const unit = textOf(recordOf(given.daily_units).temperature_2m_max) ?? textOf(recordOf(given.hourly_units).temperature_2m) ?? textOf(recordOf(given.current_units).temperature_2m) ?? "°C";
  const windUnit = textOf(recordOf(given.current_units).wind_speed_10m) ?? "km/h";
  const forecast: Forecast = { days: daysOf(daily), hours: hoursOf(hourly), unit, windUnit };
  if (given.current !== undefined) forecast.now = nowOf(current, daily);
  return forecast;
}
