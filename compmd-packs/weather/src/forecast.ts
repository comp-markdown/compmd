// A forecast's days, whatever their source: each a date, the weather as one of the conditions the pack draws, and its
// high and low. A source's own codes are read into a condition by its adapter (`sources/`).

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
