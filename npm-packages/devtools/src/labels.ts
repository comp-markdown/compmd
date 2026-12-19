// How the observer tabs name frames and times, as text only (docs/devtools.md, O1).

import type { FrameId, ObservedEvent, Renders } from "@compmd/sandbox";

type ViewReason = NonNullable<Extract<ObservedEvent, { type: "mode" }>["reason"]>;

/** Why a use is in `view`, as the developer reads it (docs/component-state.md, decision 14). */
const VIEW_REASONS: Record<ViewReason, string> = {
  "no-writer": "the host writes no state files",
  denied: "the host doesn't let it save",
  "not-own": "the document isn't the reader's own",
  "read-only": "the view is read-only",
  print: "the page is printing",
  unwritable: "its state file can't be written",
};

/** A use's mode, with why it is in `view`: `edit`, or `view: the view is read-only`. */
export const modeText = (reason: ViewReason | undefined): string => (reason === undefined ? "edit" : `view: ${VIEW_REASONS[reason]}`);

/** A frame by its id: the host's page, or `frame 3/1`. */
export const frameName = (id: FrameId): string => (id === "" ? "the host's page" : `frame ${id}`);

/** What a frame renders, in a few words. */
export function rendersText(renders: Renders | undefined): string {
  if (!renders) return "";
  if (renders.kind === "page") return "the page";
  if (renders.kind === "compile") return "the compiles";
  return renders.component;
}

/** A time in milliseconds since the epoch as the clock shows it, to the millisecond: `14:03:07.218`. */
export function clockOf(at: number): string {
  const date = new Date(at);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}.${String(date.getMilliseconds()).padStart(3, "0")}`;
}

/** A duration in ms, as short as it can be read: `0.25 ms`, `12.4 ms`, `310 ms`. */
export function msText(ms: number): string {
  return `${ms < 1 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : ms.toFixed(0)} ms`;
}
