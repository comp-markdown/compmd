// A Meteocons icon (MIT, by Bas Milius, `@bybas/weather-icons`) for each condition, bundled into the pack's module, so
// a forecast draws with no network. Daytime icons: a daily forecast has no night.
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
import type { Condition } from "./forecast.ts";

const ICONS: Record<Condition, string> = {
  clear: clearDay,
  cloudy,
  overcast,
  fog,
  drizzle,
  sleet,
  rain,
  snow,
  showers,
  "snow-showers": snowShowers,
  thunder,
  hail,
};

/** The icon's SVG for a condition; Meteocons' "not available" for none. */
export function iconOf(condition: Condition | undefined): string {
  return condition === undefined ? unknown : ICONS[condition];
}

/** An SVG as a `data:` URL, so each icon is a document of its own: Meteocons' ids (`a`, `b`, …) repeat in every icon. */
export const dataUrlOf = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
