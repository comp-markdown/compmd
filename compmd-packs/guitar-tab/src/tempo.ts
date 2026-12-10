// The tempo a score plays at when its source gives none (docs/music-playback.md, decision 6). alphaTab reads such a
// score at 120 beats a minute, the same as one that says 120, so the source is read for a tempo of its own: alphaTex's
// `\tempo`, MusicXML's `<sound tempo>` or `<metronome>`. A Guitar Pro file always has one.
import { model } from "@comp-markdown/guitar-player";

/** The tempo without one in the source, in quarter notes a minute. */
export const DEFAULT_TEMPO = 100;

const ALPHATEX_TEMPO = /\\tempo\b/i;
const MUSICXML_TEMPO = /<sound\b[^>]*\btempo\s*=|<metronome\b/;

/** Whether `source`, alphaTex or a file's bytes, gives its own tempo. */
export function givesTempo(source: Uint8Array | string): boolean {
  if (typeof source === "string") return ALPHATEX_TEMPO.test(source);
  // A Guitar Pro file is binary and has a tempo; MusicXML is text, its first character `<`.
  if (!new TextDecoder().decode(source.subarray(0, 64)).trimStart().startsWith("<")) return true;
  return MUSICXML_TEMPO.test(new TextDecoder().decode(source));
}

/**
 * Sets `score`'s tempo to `tempo` from its start: its first bar's first tempo mark, which alphaTab plays and draws, and
 * reads as the score's tempo.
 */
export function setTempo(score: model.Score, tempo: number): void {
  const marks = score.masterBars[0]?.tempoAutomations;
  const first = marks?.[0];
  if (first !== undefined) first.value = tempo;
  else marks?.push(model.Automation.buildTempoAutomation(false, 0, tempo, 2));
}
