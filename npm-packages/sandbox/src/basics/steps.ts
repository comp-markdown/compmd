// `steps` (`@compmd/basics`): numbered steps, for a how-to. Each ordered list in its slot is drawn as steps: each item
// a number in a circle, on the line that joins them, numbered from the list's `start`. Anything else in it shows as it
// is. Its fallback is its slot, so a reader without the pack sees the same numbered list.

import type { Mount, Params, Slots } from "@compmd/render";
import { adoptRules } from "../adopt-rules.ts";
import { slotElements } from "./slot-items.ts";

const RULES = `
.compmd-steps-list { list-style: none; padding-inline-start: 0; margin-block: 0; }
.compmd-steps-list > li { position: relative; counter-increment: compmd-step; padding-inline-start: 2.5em; padding-block-end: 1em; }
.compmd-steps-list > li:last-child { padding-block-end: 0; }
.compmd-steps-list > li::before { content: counter(compmd-step); position: absolute; inset-inline-start: 0; inset-block-start: 0; box-sizing: border-box; inline-size: 1.75em; block-size: 1.75em; display: grid; place-items: center; border: 2px solid var(--compmd-accent, #0969da); border-radius: 50%; color: var(--compmd-accent, #0969da); font-size: 0.875em; font-weight: 600; line-height: 1; }
.compmd-steps-list > li:not(:last-child)::after { content: ""; position: absolute; inset-inline-start: calc(0.875em * 1.75 / 2 - 1px); inset-block: calc(0.875em * 1.75 + 0.25em) 0.25em; inline-size: 2px; background: var(--compmd-border-subtle-color, color-mix(in srgb, currentColor 25%, transparent)); }
@media print { .compmd-steps-list > li { break-inside: avoid; } }`;

/** The ordered lists of `elements`, the slot's blocks: a block that is one, or the one its item's box holds. */
const listsOf = (elements: readonly Element[]): HTMLOListElement[] =>
  elements.flatMap((element) => {
    const list = element.matches("ol") ? element : element.querySelector(":scope > ol");
    return list ? [list as HTMLOListElement] : [];
  });

export const steps: Mount = (target, { slots }) => {
  adoptRules(target, RULES);
  const show = (_params: Params, nextSlots: Slots) => {
    const elements = slotElements(nextSlots);
    for (const list of listsOf(elements)) {
      list.classList.add("compmd-steps-list");
      // Without its marker a list is no longer one to some screen readers: the role keeps it one.
      list.setAttribute("role", "list");
      list.style.counterReset = `compmd-step ${String(list.start - 1)}`;
    }
    target.replaceChildren(...elements);
  };
  show({}, slots);
  return { update: show };
};
