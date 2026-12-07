// A long table folded to its first rows, in the page's own flow, with a button under it that shows the next rows, as
// many again at each click ("+ 10"), and once every row shows, folds the table back to its first rows ("−"). Every row
// stays in the table, so the search and the sort cover them all; the rows past those shown are only hidden. Numbers
// and signs only on the button, no words in a language the document may not be in; its name is for a screen reader.

/**
 * The fold of the table in a box: how many of its rows show, and the button that shows more and folds them back.
 * `apply` runs again whenever Grid.js draws other rows (a search, a sort).
 */
export class TableFold {
  readonly button: HTMLButtonElement;
  readonly #box: Element;
  readonly #step: number;
  readonly #write: (count: number) => string;
  #shown: number;

  /**
   * The fold of the table Grid.js draws in `box`, in `document`, to its first `step` rows, `step` more at each click,
   * numbers written by `write`.
   */
  constructor(document: Document, box: Element, step: number, write: (count: number) => string) {
    this.#box = box;
    this.#step = step;
    this.#shown = step;
    this.#write = write;
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "compmd-data-table-more";
    this.button.addEventListener("click", () => {
      const rows = this.#rows().length;
      this.#shown = this.#shown >= rows ? this.#step : this.#shown + this.#step;
      this.apply();
    });
    this.apply();
  }

  /** The table's rows drawn now, without Grid.js's row saying none matched. */
  #rows(): HTMLElement[] {
    return Array.from(this.#box.querySelectorAll<HTMLElement>("tbody tr")).filter((row) => row.querySelector(".gridjs-message") === null);
  }

  /** Hides the rows past those shown, and writes the button for the rows drawn now. */
  apply(): void {
    const rows = this.#rows();
    rows.forEach((row, index) => {
      row.hidden = index >= this.#shown;
    });
    const rest = rows.length - this.#shown;
    this.button.hidden = rows.length <= this.#step;
    this.button.textContent = rest > 0 ? `+ ${this.#write(Math.min(rest, this.#step))}` : "−";
    this.button.setAttribute("aria-label", rest > 0 ? "More rows" : "Fewer rows");
  }
}
