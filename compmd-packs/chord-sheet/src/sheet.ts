// A song drawn as a chord sheet, in HTML: its heading, then each part, every chord over the word it is played on. The
// text is the page's, in its colours and type; a chorus is set off by a rule beside it, comments are in italics, tabs
// and grids in a monospaced font, a strumming pattern as arrows. On paper it prints as shown, a line never split across pages.
import type { LyricRun, Song, SongLine, SongPart, Stroke } from "./song.ts";

/** The class every element of the sheet has a name under. */
export const SHEET = "chord-sheet";

/** The sheet's stylesheet. */
export const CSS = `
.${SHEET} { line-height: 1.35; }
.${SHEET}-title { font-size: 1.25em; font-weight: 600; margin: 0; }
.${SHEET}-subtitle { margin: 0.1em 0 0; opacity: 0.8; }
.${SHEET}-facts { margin: 0.3em 0 0; font-size: 0.9em; opacity: 0.8; }
.${SHEET}-part { margin: 1em 0 0; }
.${SHEET}-label { margin: 0 0 0.2em; font-size: 0.85em; font-weight: 600; opacity: 0.8; }
.${SHEET}-chorus { border-inline-start: 2px solid currentColor; padding-inline-start: 0.8em; }
.${SHEET}-line { break-inside: avoid; margin: 0; }
.${SHEET}-run { display: inline-flex; flex-direction: column; vertical-align: bottom; white-space: pre; }
.${SHEET}-chord { font-weight: 700; padding-inline-end: 0.4em; }
.${SHEET}-barred { border-inline-start: 1px solid color-mix(in srgb, currentColor 45%, transparent); padding-inline-start: 0.35em; margin-inline-start: 0.2em; }
.${SHEET}-gap { height: 0.8em; }
.${SHEET}-comment { font-style: italic; opacity: 0.85; margin: 0.2em 0; }
.${SHEET}-again { font-weight: 600; margin: 0.2em 0; }
.${SHEET}-strum { display: flex; align-items: baseline; gap: 0.15em; margin: 0.3em 0; }
.${SHEET}-strum .${SHEET}-label { margin: 0 0.5em 0 0; }
.${SHEET}-stroke { display: inline-block; min-width: 1.1em; text-align: center; font-size: 1.15em; }
.${SHEET}-accent { font-weight: 800; }
.${SHEET}-accent::before { content: ">"; font-size: 0.6em; vertical-align: super; }
.${SHEET}-verbatim { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; white-space: pre; margin: 0; }
`;

/** An element `tag` of the sheet's class `name`, with `text`. */
function element(document: Document, tag: string, name: string, text?: string): HTMLElement {
  const made = document.createElement(tag);
  made.className = `${SHEET}-${name}`;
  if (text !== undefined) made.textContent = text;
  return made;
}

/**
 * A run: its chord over its words, the chord's place kept, blank, where the line has chords but this run hasn't; a bar
 * line before it, drawn as a thin rule, when `|` starts it.
 */
function runElement(document: Document, { chord, text, bar }: LyricRun): HTMLElement {
  const run = element(document, "span", "run");
  if (bar === true) run.classList.add(`${SHEET}-barred`);
  run.append(element(document, "span", "chord", chord ?? " "), element(document, "span", "lyric", text === "" ? " " : text));
  return run;
}

/** Each stroke's sign, and the word a screen reader says for it. */
const STROKE_SIGNS = { down: ["↓", "down"], up: ["↑", "up"], rest: ["·", "rest"] } as const;

/** A strumming pattern: an arrow per strum, a dot per rest, an accented one bold; read out as words. */
function strumElement(document: Document, strokes: readonly Stroke[]): HTMLElement {
  const shown = element(document, "p", "strum");
  shown.setAttribute("aria-label", `Strum: ${strokes.map(({ direction, accent }) => (accent ? `accented ${STROKE_SIGNS[direction][1]}` : STROKE_SIGNS[direction][1])).join(", ")}`);
  shown.append(element(document, "span", "label", "Strum"));
  for (const { direction, accent } of strokes) {
    const stroke = element(document, "span", "stroke", STROKE_SIGNS[direction][0]);
    stroke.setAttribute("aria-hidden", "true");
    if (accent) stroke.classList.add(`${SHEET}-accent`);
    shown.append(stroke);
  }
  return shown;
}

/** A line of a part, its place in the part in `data-line`, for the cursor to find it. */
function lineElement(document: Document, line: SongLine, index: number): HTMLElement {
  const shown = lineContent(document, line);
  shown.dataset["line"] = String(index);
  return shown;
}

/** What a line of a part shows: a lyric line's runs, each in `data-run`, for the cursor to find its chord. */
function lineContent(document: Document, line: SongLine): HTMLElement {
  switch (line.type) {
    case "lyrics": {
      const shown = element(document, "p", "line");
      if (line.runs.some((run) => run.chord !== undefined || run.bar === true))
        shown.append(
          ...line.runs.map((run, index) => {
            const shownRun = runElement(document, run);
            shownRun.dataset["run"] = String(index);
            return shownRun;
          }),
        );
      else shown.textContent = line.runs.map((run) => run.text).join("");
      return shown;
    }
    case "comment":
      return element(document, "p", "comment", line.text);
    case "strum":
      return strumElement(document, line.strokes);
    case "verbatim":
      return element(document, "pre", "verbatim", line.text === "" ? " " : line.text);
    case "gap":
      return element(document, "div", "gap");
    case "chorus-again":
      return element(document, "p", "again", line.label);
  }
}

/** The label a part shows: its own, or a chorus's or a bridge's name. */
const labelOf = ({ kind, label }: SongPart): string | undefined => label ?? (kind === "chorus" ? "Chorus" : kind === "bridge" ? "Bridge" : undefined);

/** A part of the song, labelled when it has a label, a chorus set off by a rule. */
function partElement(document: Document, part: SongPart): HTMLElement {
  const shown = element(document, "section", "part");
  if (part.kind === "chorus") shown.classList.add(`${SHEET}-chorus`);
  const label = labelOf(part);
  if (label !== undefined) {
    shown.append(element(document, "p", "label", label));
    shown.setAttribute("aria-label", label);
  }
  shown.append(...part.lines.map((line, index) => lineElement(document, line, index)));
  return shown;
}

/**
 * `song` as a chord sheet in `document`.
 *
 * @example
 * target.append(sheetOf(songOf("{title: Amazing Grace}\n[G]Amazing [C]grace"), document));
 */
export function sheetOf(song: Song, document: Document): HTMLElement {
  const sheet = document.createElement("div");
  sheet.className = SHEET;
  if (song.title !== undefined) sheet.append(element(document, "p", "title", song.title));
  const by = song.subtitle ?? song.artist;
  if (by !== undefined) sheet.append(element(document, "p", "subtitle", by));
  const facts = [song.key === undefined ? undefined : `Key: ${song.key}`, song.capo === undefined ? undefined : `Capo: ${song.capo}`, song.time === undefined ? undefined : `Time: ${song.time}`, song.tempo === undefined ? undefined : `Tempo: ${song.tempo}`].filter((fact) => fact !== undefined);
  if (facts.length > 0) sheet.append(element(document, "p", "facts", facts.join(" · ")));
  sheet.append(...song.parts.map((part) => partElement(document, part)));
  return sheet;
}
