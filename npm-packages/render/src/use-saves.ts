// A use's saves (spec §7.4; docs/component-state.md, decisions 4, 5, 8 and 16): what a component's `save` is checked
// against before the host's writer writes it, and what the use saved last, so its own save isn't sent back.
import type { FileParam } from "./file-params.ts";
import type { Mode } from "./contract.ts";

/** The reader's actions in a box that allow its saves after them (decision 5). */
const ACTIONS = ["pointerdown", "keydown", "touchstart"] as const;

/** What a use's saves ask of it as each one comes. */
export interface SaveChecks {
  /** The component's name, for the messages. */
  component: string;
  /** The writable file param `key` of the use as it is now; `undefined` when it has none of that key. */
  stateFile(key: string): FileParam | undefined;
  /** The use's mode now. */
  mode(): Mode;
  /** Whether the component's `mount` or `update` runs now. */
  running(): boolean;
  /** The largest file the use saves, in bytes. */
  cap(): number;
  /** Writes `contents` to the state file `param` names: the host's writer. */
  write(param: FileParam, contents: Blob): Promise<void>;
}

/**
 * The saves of one use, whose box is `box`: each is written only for a writable file param of the use, in `edit`,
 * after a reader's click, touch or key press in the box since it mounted, outside `mount` and `update`, and within the
 * cap; a save still pending rejects when the mode turns to `view`. A browser's own event can't be made up by code, so
 * only a reader's counts.
 *
 * @example
 * const saves = new UseSaves(box, checks);
 * context.save = (param, contents) => saves.save(param, contents);
 */
export class UseSaves {
  readonly #box: HTMLElement;
  readonly #checks: SaveChecks;
  #acted = false;
  /** The saves not written yet, each with what rejects it. */
  readonly #pending = new Set<(error: Error) => void>();
  /** What the use saved last to each state file, by its param's key, once written. */
  readonly #saved = new Map<string, Blob>();
  readonly #act = (event: Event) => {
    if (event.isTrusted) this.#acted = true;
  };

  constructor(box: HTMLElement, checks: SaveChecks) {
    this.#box = box;
    this.#checks = checks;
    for (const action of ACTIONS) box.addEventListener(action, this.#act, { capture: true });
  }

  /** Writes `contents` to the state file of `key` when the use may, as the class says; rejects with why otherwise. */
  save(key: string, contents: unknown): Promise<void> {
    const { component } = this.#checks;
    const refused = (why: string) => Promise.reject(new Error(`${component}: the save to ${key} is refused: ${why}`));
    const param = this.#checks.stateFile(key);
    if (!param) return refused(`${key} isn't a writable file param of the use`);
    if (!(contents instanceof Blob)) return refused("its contents aren't a Blob");
    if (this.#checks.mode() !== "edit") return refused("the use is in view mode");
    if (this.#checks.running()) return refused("a save can't be made during mount or update");
    if (!this.#acted) return refused("the reader hasn't clicked, touched or pressed a key in its box yet");
    const cap = this.#checks.cap();
    if (contents.size > cap) return refused(`its contents are ${String(contents.size)} bytes, more than the cap of ${String(cap)}`);
    return new Promise<void>((resolve, reject) => {
      const viewed = (error: Error) => {
        reject(error);
      };
      this.#pending.add(viewed);
      this.#checks.write(param, contents).then(
        () => {
          if (!this.#pending.delete(viewed)) return;
          this.#saved.set(key, contents);
          resolve();
        },
        (error: unknown) => {
          if (this.#pending.delete(viewed)) reject(error instanceof Error ? error : new Error(String(error)));
        },
      );
    });
  }

  /** The use's mode turned to `view`: what is still pending rejects (decision 16). */
  viewed(): void {
    const pending = [...this.#pending];
    this.#pending.clear();
    for (const reject of pending) reject(new Error(`${this.#checks.component}: the save is refused: the use turned to view mode before it was written`));
  }

  /** What the use saved last to the state file of `key`, once written; `undefined` when it hasn't. */
  saved(key: string): Blob | undefined {
    return this.#saved.get(key);
  }

  destroy(): void {
    for (const action of ACTIONS) this.#box.removeEventListener(action, this.#act, { capture: true });
    this.viewed();
  }
}

/**
 * Whether `one` and `other`, two values a file param gave a component, are the same: the same value, two files of the
 * same bytes, or the same details.
 *
 * @example
 * await sameFileValue(new Blob(["a"]), new File(["a"], "a.txt")); // true
 */
export async function sameFileValue(one: unknown, other: unknown): Promise<boolean> {
  if (one === other) return true;
  if (one instanceof Blob && other instanceof Blob) {
    if (one.size !== other.size) return false;
    const [first, second] = await Promise.all([one.arrayBuffer(), other.arrayBuffer()]);
    const left = new Uint8Array(first);
    const right = new Uint8Array(second);
    return left.every((byte, index) => byte === right[index]);
  }
  if (typeof one === "object" && one !== null && typeof other === "object" && other !== null && !(one instanceof Blob) && !(other instanceof Blob)) {
    return JSON.stringify(one) === JSON.stringify(other);
  }
  return false;
}
