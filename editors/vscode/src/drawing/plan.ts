// The drawing plan as the server sends it (`compmd/drawing`; [a document drawn in the editor], decisions 2 and 4):
// marks, each one primitive at a place, with its style and the lines it gives way on.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

/** A place in the document, in the encoding agreed at `initialize` (UTF-16, VS Code's). */
export interface Spot {
  readonly line: number;
  readonly character: number;
}

/** A range of the document. */
export interface Span {
  readonly start: Spot;
  readonly end: Spot;
}

/** Lines, the first and the last, both included. */
export interface Lines {
  readonly first: number;
  readonly last: number;
}

/** A text in a style. */
export interface Segment {
  readonly text: string;
  readonly style: string;
}

/** What a mark draws: one of the seven primitives, by its `kind`. */
export type MarkShape =
  | { readonly kind: "hide"; readonly range: Span }
  | { readonly kind: "replace"; readonly range: Span; readonly text: string; readonly style: string }
  | { readonly kind: "insert"; readonly position: Spot; readonly text: string; readonly style: string }
  | { readonly kind: "prefix"; readonly lines: Lines; readonly text: string; readonly style: string }
  | { readonly kind: "style"; readonly range: Span; readonly style: string; readonly wholeLine: boolean }
  | { readonly kind: "line"; readonly line: number; readonly above: boolean; readonly segments: readonly Segment[]; readonly fill?: Segment }
  | { readonly kind: "block"; readonly lines: Lines; readonly rows: readonly (readonly Segment[])[] };

/** A mark: what it draws, and the lines it gives way on (decision 5), absent when it never does. */
export type Mark = MarkShape & { readonly reveal?: Lines };

/** The plan of a document's version. */
export interface Plan {
  readonly version: number;
  readonly marks: readonly Mark[];
}

/**
 * Whether `plan` is of the document as it is at `version`, so its places are the text's. A plan of an older version
 * isn't drawn: its places are where the text was before the edit, while what is drawn already has moved with it.
 */
export function isCurrent(plan: Plan, version: number): boolean {
  return plan.version >= version;
}
