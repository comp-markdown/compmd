// A use's state files (spec §7.3, §7.4; docs/component-state.md): the host's writer, which writes what a component
// saves, and why a use is in `view`, which the host's developer tools show and the component never learns.
import type { FileParam } from "./file-params.ts";

/**
 * Why a use is in `view` (docs/component-state.md, decisions 7 and 14): the host has no writer (`no-writer`), its
 * configuration denies the component saving (`denied`), the document isn't the reader's own (`not-own`), the host
 * shows a read-only view (`read-only`), the page is printed (`print`), or the use's state file can't be written: a
 * pack's file, or a name none of its `accept`'s extensions ends (`unwritable`).
 */
export type ViewReason = "no-writer" | "denied" | "not-own" | "read-only" | "print" | "unwritable";

/** Every reason, as a message from a frame may name it. */
export const VIEW_REASONS: readonly ViewReason[] = ["no-writer", "denied", "not-own", "read-only", "print", "unwritable"];

/** The largest file a component saves, in bytes, when the host sets no other (decision 15): 25 MB. */
export const SAVE_CAP = 25 * 1024 * 1024;

/**
 * The host's writer of the uses' state files (`SurfaceOptions.stateFiles`). Without one, every use is in `view`. The
 * renderer has checked a save before it calls `write`: a writable file param of the use, in `edit`, after a reader's
 * action in its box, within the cap.
 *
 * @example
 * const stateFiles: StateFiles = {
 *   write: (param, contents) => folder.write(param.url, contents),
 *   viewReason: (component) => (denied.has(component) ? "denied" : undefined),
 * };
 */
export interface StateFiles {
  /** Writes `contents` to the state file `param` names, of a use of `component`; rejects when it can't. */
  write(param: FileParam, contents: Blob, component: string): Promise<void>;
  /**
   * Why the uses of `component` may not save, or `undefined` when they may: `not-own` for a document that isn't the
   * reader's own (decision 18), `denied` for a pack the host's configuration denies saving (decision 15). Asked again
   * when the host says its answers changed (`Page.remode`).
   */
  viewReason?(component: string): ViewReason | undefined;
  /** The largest file a use of `component` saves, in bytes; `SAVE_CAP` without an answer. */
  cap?(component: string): number | undefined;
}

/** The extension of a destination's file name, lowercase, from its last dot: `.excalidraw`; `""` for none. */
function extensionOf(url: string): string {
  const path = url.replace(/[?#].*$/su, "");
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.indexOf(".");
  return dot <= 0 ? "" : name.slice(dot).toLowerCase();
}

/**
 * Whether the host may write the state file `param` names (decisions 2 and 3): not a pack's file, and a name one of
 * its `accept`'s extensions ends, so a component can't be aimed at a file of another kind.
 *
 * @example
 * isWritable({ key: "src", url: "./plan.excalidraw", destination: "file", pack: false, read: true, write: true, accept: [".excalidraw"] }); // true
 */
export function isWritable(param: FileParam): boolean {
  if (param.pack || param.destination !== "file") return false;
  const extension = extensionOf(param.url);
  return (param.accept ?? []).some((kind) => kind.startsWith(".") && extension.endsWith(kind.toLowerCase()));
}

/**
 * What decides the page's uses' modes beside each use's own state files: the host's writer, whether it shows a
 * read-only view, and whether the page is printed.
 */
export interface ModeState {
  stateFiles: StateFiles | undefined;
  readOnly: boolean;
  printing: boolean;
}

/**
 * Why a use of `component`, whose state files are `params`, is in `view`, or `undefined` when it may edit. A use with
 * no state file is in `view` for no reason worth showing: it has nothing to save.
 *
 * @example
 * viewReasonOf("excalidraw", stateFilesOf(node.params), { stateFiles: undefined, readOnly: false, printing: false }); // "no-writer"
 */
export function viewReasonOf(component: string, params: readonly FileParam[], state: ModeState): ViewReason | undefined {
  if (params.length === 0) return undefined;
  if (state.printing) return "print";
  if (state.readOnly) return "read-only";
  if (!state.stateFiles) return "no-writer";
  const host = state.stateFiles.viewReason?.(component);
  if (host !== undefined) return host;
  return params.every(isWritable) ? undefined : "unwritable";
}

/** The mode a use with `params` as its state files shows in, for `reason`. */
export const modeOf = (params: readonly FileParam[], reason: ViewReason | undefined): "edit" | "view" => (params.length > 0 && reason === undefined ? "edit" : "view");
