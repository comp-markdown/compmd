// A frame's saves, as its parent checks them (docs/component-state.md, decisions 5 and 12): code of the frame's level
// may ask to save at any time, any file, as any component. The parent writes only a state file of a use of that
// component it sent the frame, and only after the reader acted in the frame since it loaded, which its own window
// confirms. The frame's renderer checks the use's box too; the parent can check no closer than the frame.
import { stateFileUses, type ExpandedNode, type FileParam, type Splice } from "@compmd/render";
import { fileKeyOf } from "./protocol/messages.ts";
import { readerClickIn } from "./reader-click-in.ts";
import { SentNodes } from "./sent-nodes.ts";

/** What a save goes to once the frame's parent let it: the host's writer, or the parent's own parent. */
export type SaveSink = (component: string, param: FileParam, contents: Blob) => Promise<void>;

const useKey = (component: string, param: FileParam): string => JSON.stringify([component, fileKeyOf(param)]);

/**
 * The saves of the frame `iframe`, checked, then given to `write`; each reader's action its window confirms goes on to
 * `acted`, for a parent that asks its own parent.
 *
 * @example
 * const saves = new FrameSaves(iframe, (component, param, contents) => modes.write(component, param, contents));
 * saves.rendered([node]);
 * child = connectChild(port, { acted: () => saves.acted(), save: (c, p, b) => saves.save(c, p, b), … });
 */
export class FrameSaves {
  readonly #iframe: HTMLIFrameElement;
  readonly #write: SaveSink;
  readonly #up: (() => void) | undefined;
  readonly #uses = new SentNodes<string>((nodes) => stateFileUses(nodes).map(({ component, param }) => useKey(component, param)));
  #acted = false;

  constructor(iframe: HTMLIFrameElement, write: SaveSink, acted?: () => void) {
    this.#iframe = iframe;
    this.#write = write;
    this.#up = acted;
  }

  /** The frame renders `nodes`, in place of all it had. */
  rendered(nodes: readonly ExpandedNode[]): void {
    this.#uses.rendered(nodes);
  }

  /** The frame applies `splices`, beside what it had. */
  spliced(splices: readonly (Splice | string)[]): void {
    this.#uses.spliced(splices);
  }

  /** The frame loaded again: its components mount again, and no reader has acted in them yet. */
  loaded(): void {
    this.#acted = false;
  }

  /** The frame says the reader acted in it: taken when this window has a reader's click in the frame now. */
  acted(): void {
    if (!readerClickIn(this.#iframe)) return;
    this.#acted = true;
    this.#up?.();
  }

  /** A save the frame asks for, written when it may be; rejects with why not. */
  save(component: string, param: FileParam, contents: Blob): Promise<void> {
    const refused = (why: string) => Promise.reject(new Error(`${component}: the save to ${param.key} is refused: ${why}`));
    if (param.write !== true || !this.#uses.has(useKey(component, param))) return refused(`${param.key} isn't a writable file param of its use`);
    if (!this.#acted) return refused("the reader hasn't clicked, touched or pressed a key in its box");
    return this.#write(component, param, contents);
  }
}
