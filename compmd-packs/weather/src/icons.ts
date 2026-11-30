// Meteocons icons (MIT, by Bas Milius, `@bybas/weather-icons`), animated, bundled into the pack's module, so a forecast
// draws with no network: one for each condition, by day and, where the sky differs, by night; and the large view's
// details.
import clearDay from "@bybas/weather-icons/production/fill/all/clear-day.svg?raw";
import clearNight from "@bybas/weather-icons/production/fill/all/clear-night.svg?raw";
import cloudyDay from "@bybas/weather-icons/production/fill/all/partly-cloudy-day.svg?raw";
import cloudyNight from "@bybas/weather-icons/production/fill/all/partly-cloudy-night.svg?raw";
import overcast from "@bybas/weather-icons/production/fill/all/overcast.svg?raw";
import fog from "@bybas/weather-icons/production/fill/all/fog.svg?raw";
import drizzle from "@bybas/weather-icons/production/fill/all/drizzle.svg?raw";
import sleet from "@bybas/weather-icons/production/fill/all/sleet.svg?raw";
import rain from "@bybas/weather-icons/production/fill/all/rain.svg?raw";
import snow from "@bybas/weather-icons/production/fill/all/snow.svg?raw";
import showersDay from "@bybas/weather-icons/production/fill/all/partly-cloudy-day-rain.svg?raw";
import showersNight from "@bybas/weather-icons/production/fill/all/partly-cloudy-night-rain.svg?raw";
import snowShowersDay from "@bybas/weather-icons/production/fill/all/partly-cloudy-day-snow.svg?raw";
import snowShowersNight from "@bybas/weather-icons/production/fill/all/partly-cloudy-night-snow.svg?raw";
import thunderDay from "@bybas/weather-icons/production/fill/all/thunderstorms-day.svg?raw";
import thunderNight from "@bybas/weather-icons/production/fill/all/thunderstorms-night.svg?raw";
import hail from "@bybas/weather-icons/production/fill/all/hail.svg?raw";
import unknown from "@bybas/weather-icons/production/fill/all/not-available.svg?raw";
import humidity from "@bybas/weather-icons/production/fill/all/humidity.svg?raw";
import raindrops from "@bybas/weather-icons/production/fill/all/raindrops.svg?raw";
import sunrise from "@bybas/weather-icons/production/fill/all/sunrise.svg?raw";
import sunset from "@bybas/weather-icons/production/fill/all/sunset.svg?raw";
import wind from "@bybas/weather-icons/production/fill/all/wind.svg?raw";
import thermometer from "@bybas/weather-icons/production/fill/all/thermometer.svg?raw";
import type { Condition } from "./forecast.ts";

const BY_DAY: Record<Condition, string> = {
  clear: clearDay,
  cloudy: cloudyDay,
  overcast,
  fog,
  drizzle,
  sleet,
  rain,
  snow,
  showers: showersDay,
  "snow-showers": snowShowersDay,
  thunder: thunderDay,
  hail,
};

/** The conditions whose sky differs at night: the sun's place takes the moon. */
const BY_NIGHT: Partial<Record<Condition, string>> = {
  clear: clearNight,
  cloudy: cloudyNight,
  showers: showersNight,
  "snow-showers": snowShowersNight,
  thunder: thunderNight,
};

/** The large view's details' icons. */
export const DETAIL_ICONS = { feelsLike: thermometer, wind, humidity, rainChance: raindrops, sunrise, sunset };

/** The icon's SVG for a condition, by day or by `night`; Meteocons' "not available" for none. */
export function iconOf(condition: Condition | undefined, night = false): string {
  if (condition === undefined) return unknown;
  return (night ? BY_NIGHT[condition] : undefined) ?? BY_DAY[condition];
}

/** An SVG as a `data:` URL, so each icon is a document of its own: Meteocons' ids (`a`, `b`, …) repeat in every icon. */
export const dataUrlOf = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
