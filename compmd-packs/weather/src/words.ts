// What the views write, in the box's language: days, hours and numbers by `Intl`; the large view's few labels by a
// table of the languages the pack knows, English for any other.

/** The large view's labels. */
export interface Labels {
  feelsLike: string;
  wind: string;
  humidity: string;
  rainChance: string;
  sunrise: string;
  sunset: string;
}

const LABELS: Record<string, Labels> = {
  en: { feelsLike: "Feels like", wind: "Wind", humidity: "Humidity", rainChance: "Chance of rain", sunrise: "Sunrise", sunset: "Sunset" },
  de: { feelsLike: "Gefühlt", wind: "Wind", humidity: "Luftfeuchtigkeit", rainChance: "Regenrisiko", sunrise: "Sonnenaufgang", sunset: "Sonnenuntergang" },
  fr: { feelsLike: "Ressenti", wind: "Vent", humidity: "Humidité", rainChance: "Risque de pluie", sunrise: "Lever du soleil", sunset: "Coucher du soleil" },
  es: { feelsLike: "Sensación", wind: "Viento", humidity: "Humedad", rainChance: "Probabilidad de lluvia", sunrise: "Amanecer", sunset: "Atardecer" },
  it: { feelsLike: "Percepita", wind: "Vento", humidity: "Umidità", rainChance: "Probabilità di pioggia", sunrise: "Alba", sunset: "Tramonto" },
  nl: { feelsLike: "Voelt als", wind: "Wind", humidity: "Luchtvochtigheid", rainChance: "Kans op regen", sunrise: "Zonsopkomst", sunset: "Zonsondergang" },
  pt: { feelsLike: "Sensação", wind: "Vento", humidity: "Humidade", rainChance: "Probabilidade de chuva", sunrise: "Nascer do sol", sunset: "Pôr do sol" },
  tr: { feelsLike: "Hissedilen", wind: "Rüzgâr", humidity: "Nem", rainChance: "Yağış olasılığı", sunrise: "Gün doğumu", sunset: "Gün batımı" },
};

/** The labels in `lang`'s language, English where the pack doesn't know it. */
export const labelsFor = (lang: string): Labels => LABELS[lang.toLowerCase().split("-")[0] ?? "en"] ?? (LABELS.en as Labels);

/** A day's name, as its language writes a weekday short: `Mon`, `lun.`. */
export function dayName(date: string, lang: string): string {
  const day = new Date(`${date.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(day.getTime()) ? date : new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(day);
}

/**
 * A time's clock, as its language writes it, in the place's time it is written in (`2026-12-01T13:00+01:00` is
 * `1 PM`, `13:00`): `minutes` writes them too; a time it can't read is written as it is.
 */
export function clockOf(time: string, lang: string, minutes = false): string {
  const match = /T(\d{2}):(\d{2})/.exec(time);
  if (!match) return time;
  const at = new Date(`1970-01-01T${match[1] ?? "00"}:${match[2] ?? "00"}:00Z`);
  return new Intl.DateTimeFormat(lang, minutes ? { hour: "numeric", minute: "2-digit", timeZone: "UTC" } : { hour: "numeric", timeZone: "UTC" }).format(at);
}

/** A temperature as its language writes a whole number, with its unit: `12°C`, `−3°C`. */
export function degrees(value: number | undefined, unit: string, lang: string): string {
  return value === undefined ? "–" : `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value)}${unit}`;
}

/** A percentage as its language writes one: `82 %`, `82%`. */
export const percent = (value: number, lang: string): string => new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 0 }).format(value / 100);

/** A wind's speed, a whole number with its unit: `12 km/h`. */
export const speedOf = (value: number, unit: string, lang: string): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value)} ${unit}`;
