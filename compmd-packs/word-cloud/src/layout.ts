// The cloud's layout, by d3-cloud: each word sized by its weight, the heaviest placed first, nearest the middle, in the
// font it is drawn in, the host's. The layout is the same each time for the same words and font: its random numbers
// come from a seed.
import { CloudLayout } from "d3-cloud";
import type { Word } from "./words.ts";

/** The font where the host gives none. */
export const DEFAULT_FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/** The smallest and largest font size, in the layout's units. */
const SMALLEST = 13;
const LARGEST = 60;

/** A word placed: its text and size, its anchor (the middle of its text, on its baseline), and its weight's share. */
export interface PlacedWord {
  text: string;
  size: number;
  x: number;
  y: number;
  /** Its weight between the lightest's, 0, and the heaviest's, 1. */
  share: number;
  /** Its angle, in degrees, about its anchor. */
  rotate: number;
}

/** The words placed, the font they were measured in, and the box around them, its left and top edge and its size. */
export interface Cloud {
  words: PlacedWord[];
  font: string;
  box: { x: number; y: number; width: number; height: number };
}

/** Random numbers from `seed`, the same sequence each time (mulberry32). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How words turn: `none`, all level; `some`, about a third upright, read bottom to top; `any`, at any angle of a
 * quarter turn either way, in eighths. The heaviest word is always level, so the cloud's main word reads at a glance.
 */
export type Turns = "none" | "some" | "any";

/** The angle of the `index`th word, in degrees, by `turns`, from `random`. */
function angleOf(turns: Turns, index: number, random: () => number): number {
  if (turns === "none" || index === 0) return 0;
  if (turns === "some") return random() < 1 / 3 ? -90 : 0;
  return [-90, -45, 0, 45, 90][Math.floor(random() * 5)] ?? 0;
}

/**
 * Lays `words` out in a cloud about `width` by `height` (an aspect, not pixels: the drawing is fitted in its box), a
 * word's font size growing with the square root of its weight, so its area grows with its weight, each turned by
 * `turns`. A word that finds no place is left out.
 */
export function cloudOf(words: readonly Word[], turns: Turns = "some", font = DEFAULT_FONT, width = 640, height = 400): Cloud {
  const weights = words.map(({ weight }) => Math.sqrt(weight));
  const [least, most] = [Math.min(...weights), Math.max(...weights)];
  const shareOf = (weight: number) => (most === least ? 1 : (Math.sqrt(weight) - least) / (most - least));
  const layout = new CloudLayout().size([width, height]).random(seeded(7)).strategy("archimedean");
  // The angles from a seed of their own, so the same words turn the same way each time.
  const randomTurns = seeded(11);
  const placed: PlacedWord[] = [];
  for (const [index, word] of words.entries()) {
    const share = shareOf(word.weight);
    const size = Math.round(SMALLEST + share * (LARGEST - SMALLEST));
    const angle = angleOf(turns, index, randomTurns);
    const sprite = layout.getSprite(word.text, { font, weight: share > 0.5 ? 700 : 500, size, padding: 2, rotate: angle });
    const at = sprite && layout.place(sprite);
    if (at) placed.push({ text: word.text, size, x: at.x, y: at.y, share, rotate: angle });
  }
  const [min, max] = layout.bounds() ?? [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ];
  return { words: placed, font, box: { x: min.x, y: min.y, width: Math.max(1, max.x - min.x), height: Math.max(1, max.y - min.y) } };
}
