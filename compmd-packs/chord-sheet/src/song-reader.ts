// Reads the part of ChordPro songs use: `[C]` chords in a line of lyrics, the heading's directives (title, subtitle,
// artist, key, capo, tempo, time), comments, the start and end of a verse, a chorus, a bridge, a tab and a grid,
// `{chorus}`, and a strumming pattern in the pack's own `{x_strum}`. Any other directive is skipped, as ChordPro's own readers skip what they don't know; a line ChordPro
// can't be (an unclosed `[` or `{`, a part ended that isn't open) is an error, with its line number.
import type { LyricRun, PartKind, Song, SongLine, SongPart, Stroke } from "./song.ts";

/** Each directive's long name, by its short one. */
const SHORT_NAMES: Readonly<Record<string, string>> = {
  t: "title",
  st: "subtitle",
  su: "subtitle",
  c: "comment",
  ci: "comment_italic",
  cb: "comment_box",
  soc: "start_of_chorus",
  eoc: "end_of_chorus",
  sov: "start_of_verse",
  eov: "end_of_verse",
  sob: "start_of_bridge",
  eob: "end_of_bridge",
  sot: "start_of_tab",
  eot: "end_of_tab",
  sog: "start_of_grid",
  eog: "end_of_grid",
};

/** The parts a start directive opens, by the name after `start_of_`. */
const PARTS: readonly PartKind[] = ["verse", "chorus", "bridge", "tab", "grid"];

/** The heading's facts, by their directive. */
const FACTS = ["title", "subtitle", "artist", "key", "capo", "tempo", "time"] as const;
type Fact = (typeof FACTS)[number];

const isPart = (name: string): name is PartKind => (PARTS as readonly string[]).includes(name);
const isFact = (name: string): name is Fact => (FACTS as readonly string[]).includes(name);

/** The strokes `{x_strum: …}` writes: `D` and `U` (or `d`, `u`) a strum down and up, `-` or `.` a rest, `>` accenting the next. */
function strokesOf(pattern: string, number: number): Stroke[] {
  const strokes: Stroke[] = [];
  let accent = false;
  for (const sign of pattern.replace(/\s/g, "")) {
    if (sign === ">") accent = true;
    else {
      const direction = /^[Dd]$/.test(sign) ? "down" : /^[Uu]$/.test(sign) ? "up" : sign === "-" || sign === "." ? "rest" : undefined;
      if (direction === undefined) throw new Error(`line ${String(number)}: a strum's ${sign} isn't D, U, - or >`);
      strokes.push({ direction, accent });
      accent = false;
    }
  }
  return strokes;
}

/** A line's runs: the words before its first chord, then each chord with the words after it. */
function runsOf(line: string, number: number): LyricRun[] {
  const runs: LyricRun[] = [];
  let rest = line;
  const before = rest.indexOf("[");
  if (before !== 0) {
    runs.push({ text: before === -1 ? rest : rest.slice(0, before) });
    rest = before === -1 ? "" : rest.slice(before);
  }
  while (rest.startsWith("[")) {
    const close = rest.indexOf("]");
    if (close === -1) throw new Error(`line ${String(number)}: a chord's [ isn't closed by ]`);
    const chord = rest.slice(1, close).trim();
    const next = rest.indexOf("[", close);
    runs.push({ chord: chord.startsWith("*") ? chord.slice(1) : chord, text: next === -1 ? rest.slice(close + 1) : rest.slice(close + 1, next) });
    rest = next === -1 ? "" : rest.slice(next);
  }
  return runs;
}

/**
 * The song `text` writes in ChordPro.
 *
 * @example
 * songOf("{title: Amazing Grace}\n[G]Amazing [C]grace").parts[0]?.lines[0];
 * // { type: "lyrics", runs: [{ chord: "G", text: "Amazing " }, { chord: "C", text: "grace" }] }
 * @throws Error naming the line, when a chord's `[` or a directive's `{` isn't closed, or a part ends that isn't open.
 */
export function songOf(text: string): Song {
  const facts: Partial<Record<Fact, string>> = {};
  const parts: SongPart[] = [];
  let open: { kind: PartKind; label?: string; lines: SongLine[] } = { kind: "none", lines: [] };
  let lastChorus: string | undefined;
  const close = () => {
    // Trailing gaps belong to no part: the space between parts is the sheet's.
    while (open.lines.at(-1)?.type === "gap") open.lines.pop();
    if (open.lines.length > 0 || open.kind !== "none") parts.push(open);
    open = { kind: "none", lines: [] };
  };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines.forEach((raw, index) => {
    const number = index + 1;
    const line = raw.trimEnd();
    const verbatim = open.kind === "tab" || open.kind === "grid";
    if (line.trimStart().startsWith("#") && !verbatim) return;
    const trimmed = line.trim();
    if (trimmed.startsWith("{")) {
      if (!trimmed.endsWith("}")) throw new Error(`line ${String(number)}: a directive's { isn't closed by }`);
      const inside = trimmed.slice(1, -1);
      const colon = inside.search(/[:\s]/);
      const given = (colon === -1 ? inside : inside.slice(0, colon)).trim().toLowerCase();
      const name = SHORT_NAMES[given] ?? given;
      const value = colon === -1 ? "" : inside.slice(colon + 1).trim();
      if (isFact(name)) facts[name] = value;
      else if (name.startsWith("comment")) open.lines.push({ type: "comment", text: value });
      else if (name === "x_strum") open.lines.push({ type: "strum", strokes: strokesOf(value, number) });
      else if (name === "chorus") open.lines.push({ type: "chorus-again", label: value === "" ? (lastChorus ?? "Chorus") : value });
      else if (name.startsWith("start_of_") && isPart(name.slice(9))) {
        close();
        open = value === "" ? { kind: name.slice(9) as PartKind, lines: [] } : { kind: name.slice(9) as PartKind, label: value, lines: [] };
        if (open.kind === "chorus") lastChorus = value === "" ? "Chorus" : value;
      } else if (name.startsWith("end_of_") && isPart(name.slice(7))) {
        if (open.kind !== name.slice(7)) throw new Error(`line ${String(number)}: {${given}} ends a ${name.slice(7)} that isn't open`);
        close();
      }
      return;
    }
    if (verbatim) open.lines.push({ type: "verbatim", text: line });
    else if (trimmed === "") {
      if (open.lines.length > 0 && open.lines.at(-1)?.type !== "gap") open.lines.push({ type: "gap" });
    } else open.lines.push({ type: "lyrics", runs: runsOf(line, number) });
  });
  close();
  return { ...facts, parts };
}
