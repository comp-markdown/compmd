// The US National Weather Service (api.weather.gov), in three responses: a gridpoint's forecast, its periods a day and a
// night each (a day takes its daytime period's high and weather, and the night after it's low); its hourly forecast,
// an hour a period; and a station's latest observation, the weather now. The weather is in words (`shortForecast`,
// `textDescription`).
import { dayCondition, type Condition, type Day, type Hour, type Now } from "../forecast.ts";
import { dayOf, daysOfHours, listOf, numberOf, recordOf, SourceError, textOf, withDefined, type Forecast } from "./source.ts";

/** What to import for each view. */
export const NWS_NEEDS = {
  daily: "a gridpoint's forecast, `https://api.weather.gov/gridpoints/{office}/{x},{y}/forecast`",
  hourly: "a gridpoint's hourly forecast, `https://api.weather.gov/gridpoints/{office}/{x},{y}/forecast/hourly`",
  now: "a gridpoint's hourly forecast, `…/forecast/hourly`, or a station's latest observation, `https://api.weather.gov/stations/{station}/observations/latest`",
  today: "a gridpoint's hourly forecast, `…/forecast/hourly`, or a station's latest observation, `https://api.weather.gov/stations/{station}/observations/latest`",
};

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

/** The compass points the NWS writes a wind's direction in, from the north, a sixteenth of a turn each. */
const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** A compass point's direction in degrees: `NW` is 315. */
export const degreesOf = (point: unknown): number | undefined => {
  const index = typeof point === "string" ? POINTS.indexOf(point.trim().toUpperCase()) : -1;
  return index === -1 ? undefined : index * 22.5;
};

/** A period's wind speed, the first number of its text (`"10 mph"`, `"5 to 10 mph"`), and its unit. */
function windOf(text: unknown): { speed?: number; unit?: string } {
  const match = typeof text === "string" ? /(\d+(?:\.\d+)?)(?:\s*to\s*\d+(?:\.\d+)?)?\s*([a-z/]+)?/i.exec(text) : null;
  return match ? { speed: Number(match[1]), unit: match[2] } : {};
}

/** A quantity of the NWS's, `{ value }`, as its number. */
const valueOf = (quantity: unknown): number | undefined => numberOf(recordOf(quantity).value);

/** Whether a period is an hour long: an hourly forecast's. */
function isHourly(periods: Record<string, unknown>[]): boolean {
  const first = periods[0];
  if (!first || typeof first.startTime !== "string" || typeof first.endTime !== "string") return false;
  return Date.parse(first.endTime) - Date.parse(first.startTime) <= 3_600_000;
}

/** The days of a gridpoint's forecast, a day's period paired with the night after it. */
function daysOfPeriods(periods: Record<string, unknown>[]): Day[] {
  const days = new Map<string, Day>();
  for (const period of periods) {
    const date = dayOf(period.startTime);
    const day = days.get(date) ?? { date };
    days.set(date, day);
    const temperature = numberOf(period.temperature);
    const condition = nwsCondition(period.shortForecast);
    if (period.isDaytime === true) withDefined(day, { high: temperature, condition });
    // A night alone, as the forecast's first period in the evening: its weather is the day's.
    else withDefined(day, { low: temperature, condition: day.condition ?? condition });
  }
  return [...days.values()];
}

/** The hours of an hourly forecast. */
const hoursOfPeriods = (periods: Record<string, unknown>[]): Hour[] =>
  periods.map((period) =>
    withDefined<Hour>({ time: String(period.startTime) }, { temperature: numberOf(period.temperature), condition: nwsCondition(period.shortForecast), rainChance: valueOf(period.probabilityOfPrecipitation), night: period.isDaytime === false ? true : undefined }),
  );

/** The weather now, from an hourly forecast's first period. */
function nowOfPeriod(period: Record<string, unknown>): Now {
  return withDefined<Now>(
    {},
    {
      time: textOf(period.startTime),
      temperature: numberOf(period.temperature),
      condition: nwsCondition(period.shortForecast),
      windSpeed: windOf(period.windSpeed).speed,
      windDirection: degreesOf(period.windDirection),
      humidity: valueOf(period.relativeHumidity),
      rainChance: valueOf(period.probabilityOfPrecipitation),
      night: period.isDaytime === false ? true : undefined,
    },
  );
}

/** The weather now, from a station's latest observation, which is in °C and km/h. */
function fromObservation(observation: Record<string, unknown>): Forecast {
  const feelsLike = valueOf(observation.heatIndex) ?? valueOf(observation.windChill);
  const now = withDefined<Now>(
    {},
    {
      time: textOf(observation.timestamp),
      temperature: valueOf(observation.temperature),
      feelsLike,
      condition: nwsCondition(observation.textDescription),
      windSpeed: valueOf(observation.windSpeed),
      windDirection: valueOf(observation.windDirection),
      humidity: valueOf(observation.relativeHumidity),
    },
  );
  return { days: [], hours: [], now, unit: "°C", windUnit: "km/h" };
}

/**
 * The weather now, the hours and the days of a NWS response: a gridpoint's forecast gives days, its hourly forecast
 * hours (and the days they make, and the weather now), a station's latest observation the weather now.
 *
 * @example
 * fromNws({ properties: { periods: [{ startTime: "2026-12-01T06:00:00-05:00", isDaytime: true, temperature: 49, temperatureUnit: "F", shortForecast: "Mostly Sunny" }] } });
 */
export function fromNws(response: unknown): Forecast {
  const properties = recordOf(recordOf(response).properties);
  if (properties.textDescription !== undefined || properties.temperature !== undefined) return fromObservation(properties);
  if (!Array.isArray(properties.periods)) throw new SourceError(`A National Weather Service forecast needs its \`properties.periods\`: import ${NWS_NEEDS.daily}.`);
  const periods = listOf(properties.periods).map(recordOf);
  const unit = periods.some((period) => period.temperatureUnit === "C") ? "°C" : "°F";
  const windUnit = windOf(periods[0]?.windSpeed).unit ?? "mph";
  if (!isHourly(periods)) return { days: daysOfPeriods(periods), hours: [], unit, windUnit };
  const hours = hoursOfPeriods(periods);
  const first = periods[0];
  const forecast: Forecast = { days: daysOfHours(hours, dayCondition), hours, unit, windUnit };
  if (first) forecast.now = nowOfPeriod(first);
  return forecast;
}
