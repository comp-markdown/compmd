// The drawing's saves, at the reader's pace: Excalidraw tells of every change (each stroke, each move of the pointer),
// and the file is written once the reader pauses, one save at a time, only when its text differs from what the file
// holds. The host refuses a save before the reader acted in the box, in `view` and past its cap (spec §7.4): the
// refusal is shown, and the drawing kept, until the next save.

/** Where the saves stand, for the line the box shows. */
export type SaveState = { kind: "saved" } | { kind: "refused"; message: string };

/** How long the drawing is still before it is saved, in milliseconds. */
export const SAVE_PAUSE = 500;

/**
 * Saves a drawing's file with `write`, `SAVE_PAUSE` after its last change, and tells `onState` how each save went.
 *
 * @example
 * const saves = new DrawingSaves((text) => context.save("src", new Blob([text])), showState);
 * saves.known(textOfFile);
 * saves.changed(sceneKey, () => textOfScene());
 */
export class DrawingSaves {
  /** The text the file holds, as read or last saved. */
  #held: string | undefined;
  /** The change last told, so a change of the view alone (the pointer, a scroll) schedules nothing. */
  #key: string | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The text of the latest change, once its pause is over: what the next save writes. */
  #next: (() => string) | undefined;
  #saving: Promise<void> | undefined;

  constructor(
    private readonly write: (text: string) => Promise<void>,
    private readonly onState: (state: SaveState) => void,
    private readonly pause = SAVE_PAUSE,
  ) {}

  /** The file holds `text` (read, or changed by someone else): no save until the drawing differs from it. */
  known(text: string, key?: string): void {
    this.#held = text;
    this.#key = key;
    this.cancel();
  }

  /**
   * The drawing changed: `key` names its state (its elements' versions, its background), and `text` gives its file's
   * text. A change with the key of the last one is the view's alone and saves nothing.
   */
  changed(key: string, text: () => string): void {
    if (key === this.#key) return;
    this.#key = key;
    this.#next = text;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.#flush();
    }, this.pause);
  }

  /** Drops the save waiting for its pause: the drawing no longer saves (`view`), or the component goes. */
  cancel(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#next = undefined;
  }

  async #flush(): Promise<void> {
    // One save at a time: the one running ends first, and the newest text is written after it.
    await this.#saving;
    const next = this.#next;
    this.#next = undefined;
    if (next === undefined) return;
    const text = next();
    if (text === this.#held) return;
    const saving = this.write(text).then(
      () => {
        this.#held = text;
        this.onState({ kind: "saved" });
      },
      (error: unknown) => {
        this.onState({ kind: "refused", message: error instanceof Error ? error.message : String(error) });
      },
    );
    this.#saving = saving;
    await saving;
    if (this.#saving === saving) this.#saving = undefined;
  }
}
