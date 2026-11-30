// The US National Weather Service (api.weather.gov): a gridpoint's forecast, its periods a day and a night each, the
// weather in words (`shortForecast`). A day takes its daytime period's high and weather, and the night after it's low.
import type { Condition, Day } from "../forecast.ts";
import { dayOf, listOf, numberOf, recordOf, SourceError, type Forecast } from "./source.ts";

/** The words of a period's forecast, most telling first: "Chance Showers And Thunderstorms" is thunder. */
const BY_WORDS: [words: RegExp, condition: Condition][] = [
  [/thunder|t-storm/i, "thunder"],
  [/hail/i, "hail"],
  [/snow shower/i, "snow-showers"],
  [/snow|flurr|blizzard/i, "snow"],
  [/sleet|freezing|ice/i, "sleet"],
  [/shower/i, "showers"],
  [/drizzle/i, "drizzle"],
  [/rain/i, "rain"],
  [/fog|haze|smoke|mist/i, "fog"],
  [/partly|mostly cloudy|partly sunny/i, "cloudy"],
  [/cloudy|overcast/i, "overcast"],
  [/sunny|clear|fair/i, "clear"],
];

/** A period's weather, from the words of its `shortForecast`. */
export const nwsCondition = (words: unknown): Condition | undefined => (typeof words === "string" ? BY_WORDS.find(([pattern]) => pattern.test(words))?.[1] : undefined);

/**
 * The days of a NWS gridpoint forecast (`/gridpoints/{office}/{x},{y}/forecast`), by the date each period starts, in
 * its own time zone, and the unit of its temperatures.
 *
 * @example
 * fromNws({ properties: { periods: [{ startTime: "2026-12-01T06:00:00-05:00", isDaytime: true, temperature: 49, temperatureUnit: "F", shortForecast: "Mostly Sunny" }] } });
 */
export function fromNws(response: unknown): Forecast {
  const periods = recordOf(recordOf(response).properties).periods;
  if (!Array.isArray(periods)) throw new SourceError("A National Weather Service forecast needs its `properties.periods`: import a gridpoint's forecast, `https://api.weather.gov/gridpoints/{office}/{x},{y}/forecast`.");
  const days = new Map<string, Day>();
  let unit = "°F";
  for (const given of listOf(periods)) {
    const period = recordOf(given);
    const date = dayOf(period.startTime);
    const day = days.get(date) ?? { date };
    days.set(date, day);
    const temperature = numberOf(period.temperature);
    if (period.temperatureUnit === "C") unit = "°C";
    const condition = nwsCondition(period.shortForecast);
    if (period.isDaytime === true) {
      if (temperature !== undefined) day.high = temperature;
      if (condition !== undefined) day.condition = condition;
    } else {
      if (temperature !== undefined) day.low = temperature;
      // A night alone, as the forecast's first period in the evening: its weather is the day's.
      if (day.condition === undefined && condition !== undefined) day.condition = condition;
    }
  }
  return { days: [...days.values()], unit };
}
