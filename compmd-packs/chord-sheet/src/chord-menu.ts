// The reader's choice of chords, a menu above the sheet: the song as written, the easy capo, no capo, or a capo from
// fret 1 to 7. Each choice is a capo, the song sounding as written; the menu is left off paper.
import { HIGHEST_CAPO } from "./capo.ts";
import { SHEET } from "./sheet.ts";

/** The menu's stylesheet. */
export const MENU_CSS = `
.${SHEET}-menu { display: flex; gap: 0.5em; align-items: center; margin: 0 0 0.6em; font-size: 0.9em; }
.${SHEET}-menu select { font: inherit; color: inherit; background: transparent; padding: 0.15em 0.3em; border: 1px solid color-mix(in srgb, currentColor 35%, transparent); border-radius: 0.25em; }
@media print { .${SHEET}-menu { display: none; } }
`;

/** The capos a menu offers: the song's own, the easy one, then none to {@link HIGHEST_CAPO}. */
export interface CapoChoices {
  written: number;
  easy: number;
}

/** A choice's text: a capo by its fret, none as "No capo". */
const capoText = (capo: number): string => (capo === 0 ? "No capo" : `Capo ${String(capo)}`);

/**
 * A menu in `document` offering `choices`, the song as written chosen, calling `choose` with the capo of each choice
 * the reader makes.
 */
export function chordMenu(document: Document, choices: CapoChoices, choose: (capo: number) => void): HTMLElement {
  const menu = document.createElement("label");
  menu.className = `${SHEET}-menu`;
  menu.append("Chords");
  const select = document.createElement("select");
  // Its name alone: wrapped in its label, a select's name would read out its options too.
  select.setAttribute("aria-label", "Chords");
  const option = (text: string, capo: number) => {
    const made = document.createElement("option");
    made.textContent = text;
    made.value = String(capo);
    return made;
  };
  select.append(option(choices.written === 0 ? "Original" : `Original (${capoText(choices.written).toLowerCase()})`, choices.written), option(`Easy (${capoText(choices.easy).toLowerCase()})`, choices.easy));
  for (let capo = 0; capo <= HIGHEST_CAPO; capo++) select.append(option(capoText(capo), capo));
  select.addEventListener("change", () => {
    choose(Number(select.value));
  });
  menu.append(select);
  return menu;
}
