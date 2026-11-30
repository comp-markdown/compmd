// A forecast, whatever its source: the weather now, its hours and its days, each with the weather as one of the
// conditions the pack draws. A source's own codes are read into a condition by its adapter (`sources/`). Times are as
// the source writes them, in the place's own time: `2026-12-01T13:00`, with an offset or not.

/** The conditions the forecast draws, each with its icon. */
export const CONDITIONS = ["clear", "cloudy", "overcast", "fog", "drizzle", "sleet", "rain", "snow", "showers", "snow-showers", "thunder", "hail"] as const;
export type Condition = (typeof CONDITIONS)[number];

/** One day of the forecast. */
export interface Day {
  /** Its date, `2026-11-30`. */
  date: string;
  /** Its weather, when its source says one this knows. */
  condition?: Condition;
  high?: number;
  low?: number;
}

/** One hour of the forecast. */
export interface Hour {
  /** Its start, `2026-12-01T13:00`, in the place's time. */
  time: string;
  condition?: Condition;
  temperature?: number;
  /** The chance of rain, a percentage. */
  rainChance?: number;
  /** Whether it is day, for a night's icons; day when the source doesn't say. */
  night?: boolean;
}

/** The weather now, and what today's view shows of the day around it. */
export interface Now {
  /** When it is of, in the place's time. */
  time?: string;
  condition?: Condition;
  temperature?: number;
  feelsLike?: number;
  windSpeed?: number;
  /** Where the wind blows from, in degrees, 0 the north. */
  windDirection?: number;
  /** The relative humidity, a percentage. */
  humidity?: number;
  /** The chance of rain today, a percentage. */
  rainChance?: number;
  /** Today's sunrise and sunset, in the place's time. */
  sunrise?: string;
  sunset?: string;
  night?: boolean;
}

/** The conditions from mildest to most telling: a day of hours is its most telling one that lasts two hours or more. */
const TELLING: Condition[] = ["clear", "cloudy", "overcast", "fog", "drizzle", "showers", "snow-showers", "rain", "sleet", "snow", "hail", "thunder"];

/** The condition of a day's hours: the most telling that two hours or more have, else the most telling of all. */
export function dayCondition(hours: readonly Condition[]): Condition | undefined {
  const count = new Map<Condition, number>();
  for (const hour of hours) count.set(hour, (count.get(hour) ?? 0) + 1);
  const ranked = [...count.keys()].sort((a, b) => TELLING.indexOf(b) - TELLING.indexOf(a));
  return ranked.find((condition) => (count.get(condition) ?? 0) >= 2) ?? ranked[0];
}

/** WMO code table 4677's codes as daily forecasts use them, by the condition each is. */
const BY_CODE: [codes: number[], condition: Condition][] = [
  [[0], "clear"],
  [[1, 2], "cloudy"],
  [[3], "overcast"],
  [[45, 48], "fog"],
  [[51, 53, 55], "drizzle"],
  [[56, 57, 66, 67], "sleet"],
  [[61, 63, 65], "rain"],
  [[71, 73, 75, 77], "snow"],
  [[80, 81, 82], "showers"],
  [[85, 86], "snow-showers"],
  [[95], "thunder"],
  [[96, 99], "hail"],
];

/** A WMO weather code's condition; nothing for a code a daily forecast doesn't use. */
export const wmoCondition = (code: number | undefined): Condition | undefined => (code === undefined ? undefined : BY_CODE.find(([codes]) => codes.includes(code))?.[1]);

/** A condition's name, or a WMO weather code as a number or as text; nothing for anything else. */
export function conditionOf(value: unknown): Condition | undefined {
  if (typeof value === "string" && (CONDITIONS as readonly string[]).includes(value.trim().toLowerCase())) return value.trim().toLowerCase() as Condition;
  const code = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : undefined;
  return wmoCondition(code);
}
