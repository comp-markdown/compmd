// A song as ChordPro writes it, read: its heading's facts, then its parts in order, each a run of lines.

/**
 * A run of a lyric line: the chord played where it starts, if one is, and the words up to the next chord or bar line.
 * `bar` when a bar line (`|`, the pack's own mark) starts it.
 */
export interface LyricRun {
  readonly chord?: string;
  readonly text: string;
  readonly bar?: true;
}

/** A beat of a strumming pattern: a strum down or up, accented or not, or a beat with no strum. */
export interface Stroke {
  readonly direction: "down" | "up" | "rest";
  readonly accent: boolean;
}

/**
 * A line of a part: lyrics with their chords; a comment the song's writer adds (`{comment: …}`); a strumming pattern
 * (`{x_strum: D - D U}`); a line of a tab or a grid, kept as written; a gap where a blank line was; or the chorus
 * again (`{chorus}`).
 */
export type SongLine =
  | { readonly type: "lyrics"; readonly runs: readonly LyricRun[] }
  | { readonly type: "comment"; readonly text: string }
  | { readonly type: "strum"; readonly strokes: readonly Stroke[] }
  | { readonly type: "verbatim"; readonly text: string }
  | { readonly type: "gap" }
  | { readonly type: "chorus-again"; readonly label: string };

/** What a part of the song is: a verse, a chorus or a bridge, a tab or a grid, or lines in none of them. */
export type PartKind = "verse" | "chorus" | "bridge" | "tab" | "grid" | "none";

/** A part of the song, its label the one its start directive gives (`{start_of_chorus: Chorus 2}`), when it gives one. */
export interface SongPart {
  readonly kind: PartKind;
  readonly label?: string;
  readonly lines: readonly SongLine[];
}

/**
 * A song: its title, subtitle or artist, key, capo, tempo (beats a minute) and time (its metre, `3/4`) as its
 * directives give them, and its parts in order.
 */
export interface Song {
  readonly title?: string;
  readonly subtitle?: string;
  readonly artist?: string;
  readonly key?: string;
  readonly capo?: string;
  readonly tempo?: string;
  readonly time?: string;
  readonly parts: readonly SongPart[];
}
