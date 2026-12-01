// `foldable` (`@compmd/basics`): a section the reader folds and unfolds, its content under its summary. A first
// version, for the pack's plumbing (CMD-309); its print, keyboard and look are CMD-311's.

import type { Mount, Params, SlotItem, Slots } from "@compmd/render";

/** The default slot's elements: a container's items, in order. */
const contentOf = (slots: Slots): Element[] =>
  (slots.default ?? []).flatMap((item) => ("element" in item ? [item.element] : item.items.map(({ element }: SlotItem) => element)));

export const foldable: Mount = (target, { params, slots }) => {
  const document = target.ownerDocument;
  const details = target.appendChild(document.createElement("details"));
  const summary = details.appendChild(document.createElement("summary"));
  const content = details.appendChild(document.createElement("div"));
  /** `open` as the use gave it last: a change to it folds or unfolds, the reader's own choice stays otherwise. */
  let given: unknown;
  const show = (next: Params, nextSlots: Slots) => {
    summary.textContent = typeof next.summary === "string" ? next.summary : "";
    if (next.open !== given) details.open = next.open === true;
    given = next.open;
    content.replaceChildren(...contentOf(nextSlots));
  };
  show(params, slots);
  return { update: show };
};
