// A Meteocons icon (MIT, by Bas Milius, `@bybas/weather-icons`) for each WMO weather code Open-Meteo gives, bundled
// into the pack's module, so a forecast draws with no network. Daytime icons: a daily forecast has no night.
import clearDay from "@bybas/weather-icons/production/fill/all/clear-day.svg?raw";
import cloudy from "@bybas/weather-icons/production/fill/all/partly-cloudy-day.svg?raw";
import overcast from "@bybas/weather-icons/production/fill/all/overcast.svg?raw";
import fog from "@bybas/weather-icons/production/fill/all/fog.svg?raw";
import drizzle from "@bybas/weather-icons/production/fill/all/drizzle.svg?raw";
import sleet from "@bybas/weather-icons/production/fill/all/sleet.svg?raw";
import rain from "@bybas/weather-icons/production/fill/all/rain.svg?raw";
import snow from "@bybas/weather-icons/production/fill/all/snow.svg?raw";
import showers from "@bybas/weather-icons/production/fill/all/partly-cloudy-day-rain.svg?raw";
import snowShowers from "@bybas/weather-icons/production/fill/all/partly-cloudy-day-snow.svg?raw";
import thunder from "@bybas/weather-icons/production/fill/all/thunderstorms-day.svg?raw";
import hail from "@bybas/weather-icons/production/fill/all/hail.svg?raw";
import unknown from "@bybas/weather-icons/production/fill/all/not-available.svg?raw";

/** WMO code table 4677's codes as Open-Meteo uses them, by the icon that shows each. */
const BY_CODE: [codes: number[], icon: string][] = [
  [[0], clearDay],
  [[1, 2], cloudy],
  [[3], overcast],
  [[45, 48], fog],
  [[51, 53, 55], drizzle],
  [[56, 57, 66, 67], sleet],
  [[61, 63, 65], rain],
  [[71, 73, 75, 77], snow],
  [[80, 81, 82], showers],
  [[85, 86], snowShowers],
  [[95], thunder],
  [[96, 99], hail],
];

/** The icon's SVG for a WMO weather code; Meteocons' "not available" for one Open-Meteo doesn't use, or none. */
export function iconOf(code: number | undefined): string {
  return BY_CODE.find(([codes]) => code !== undefined && codes.includes(code))?.[1] ?? unknown;
}

/** An SVG as a `data:` URL, so each icon is a document of its own: Meteocons' ids (`a`, `b`, …) repeat in every icon. */
export const dataUrlOf = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
