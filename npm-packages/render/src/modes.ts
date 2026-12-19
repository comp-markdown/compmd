// The page's modes (spec §7.4, §14; docs/component-state.md, decisions 7 and 16): what decides whether its uses edit
// or view beside their own state files, the host's writer, a read-only view and a print, and who follows it.
import { SAVE_CAP, viewReasonOf, type ModeState, type StateFiles, type ViewReason } from "./state-files.ts";
import type { FileParam } from "./file-params.ts";

/** What follows the page's modes: a use, which works its mode out again. */
export interface ModeFollower {
  remode(): void;
}

/**
 * The page's modes, and the uses that follow them: when the host switches to a read-only view, says its writer's
 * answers changed, or the page prints, each works its mode out again. A print is `view` for its length, and the modes
 * are back after it (decision 16); the browser's own print is followed while something follows.
 *
 * @example
 * const modes = new Modes(window, stateFiles);
 * modes.follow(use);
 * modes.readOnly(true); // every use is `view`, for `read-only`
 */
export class Modes {
  readonly #window: Window | null;
  readonly #state: ModeState;
  readonly #followers = new Set<ModeFollower>();
  #stop: (() => void) | undefined;

  constructor(window: Window | null, stateFiles: StateFiles | undefined, readOnly = false) {
    this.#window = window;
    this.#state = { stateFiles, readOnly, printing: false };
  }

  /** Why a use of `component` with the state files `params` is in `view` now, or `undefined` when it may edit. */
  reasonOf(component: string, params: readonly FileParam[]): ViewReason | undefined {
    return viewReasonOf(component, params, this.#state);
  }

  /** The host's writer, which the uses' saves go to; `undefined` without one. */
  get stateFiles(): StateFiles | undefined {
    return this.#state.stateFiles;
  }

  /** Why no use may save now, whatever its component: a print, a read-only view, no writer; `undefined` otherwise. */
  pageReason(): ViewReason | undefined {
    if (this.#state.printing) return "print";
    if (this.#state.readOnly) return "read-only";
    return this.#state.stateFiles ? undefined : "no-writer";
  }

  /** Why the uses of `component` may not save, as the host's writer says; `undefined` when they may. */
  componentReason(component: string): ViewReason | undefined {
    return this.#state.stateFiles?.viewReason?.(component);
  }

  /** The largest file a use of `component` saves, in bytes. */
  capOf(component: string): number {
    return this.#state.stateFiles?.cap?.(component) ?? SAVE_CAP;
  }

  /**
   * Writes a save of a use of `component` to its state file `param`, which code may have asked for (a frame's): checked
   * again for the use's mode and the cap, then written by the host's writer. The caller has checked the rest: `param`
   * is a state file of a use of `component` it sent, and the reader acted in that use's box, or its frame.
   *
   * @throws Error (as a rejection) saying why it is refused, with nothing written.
   */
  async write(component: string, param: FileParam, contents: Blob): Promise<void> {
    const refused = (why: string) => new Error(`${component}: the save to ${param.key} is refused: ${why}`);
    const stateFiles = this.#state.stateFiles;
    if (!stateFiles || this.reasonOf(component, [param]) !== undefined) throw refused("the use is in view mode");
    const cap = this.capOf(component);
    if (contents.size > cap) throw refused(`its contents are ${String(contents.size)} bytes, more than the cap of ${String(cap)}`);
    await stateFiles.write(param, contents, component);
  }

  /** The host shows a read-only view (`on`), or its editing again. */
  readOnly(on: boolean): void {
    if (this.#state.readOnly === on) return;
    this.#state.readOnly = on;
    this.remode();
  }

  /** The page prints (`on`), or is done printing. */
  printing(on: boolean): void {
    if (this.#state.printing === on) return;
    this.#state.printing = on;
    this.remode();
  }

  /** What decides the modes changed (the host's writer answers otherwise): every use works its mode out again. */
  remode(): void {
    for (const follower of this.#followers) follower.remode();
  }

  follow(follower: ModeFollower): void {
    this.#followers.add(follower);
    this.#stop ??= this.#listen();
  }

  unfollow(follower: ModeFollower): void {
    this.#followers.delete(follower);
    if (this.#followers.size > 0) return;
    this.#stop?.();
    this.#stop = undefined;
  }

  destroy(): void {
    this.#stop?.();
    this.#stop = undefined;
    this.#followers.clear();
  }

  /** Follows the browser's own print; returns what stops it. */
  #listen(): () => void {
    const before = () => {
      this.printing(true);
    };
    const after = () => {
      this.printing(false);
    };
    this.#window?.addEventListener("beforeprint", before);
    this.#window?.addEventListener("afterprint", after);
    return () => {
      this.#window?.removeEventListener("beforeprint", before);
      this.#window?.removeEventListener("afterprint", after);
    };
  }
}
