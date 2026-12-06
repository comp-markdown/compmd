// `foldable` (`@compmd/basics`): a section the reader folds and unfolds, its content under its summary, as the ARIA
// disclosure pattern has it: a button that says whether the content shows (`aria-expanded`), and the content it
// controls. Folded, the content is `hidden="until-found"`, so the browser's find in page unfolds it at a match. `open`
// unfolds it; a change to `open` folds or unfolds it, the reader's own choice stays otherwise. On paper it is open.
//
// Not HTML's `<details>`: a browser lays out nothing of a closed one, so no print rule could show its content.

import type { Mount, Params, Slots } from "@compmd/render";
import { adoptRules } from "../adopt-rules.ts";
import { slotElements } from "./slot-items.ts";

const RULES = `
.compmd-foldable-summary { display: flex; align-items: baseline; gap: 0.5em; inline-size: 100%; font: inherit; font-weight: 600; color: inherit; text-align: start; background: none; border: 0; padding: 0.375em 0; cursor: pointer; }
.compmd-foldable-summary::before { content: ""; flex: none; inline-size: 0.45em; block-size: 0.45em; border-block-start: 2px solid currentColor; border-inline-end: 2px solid currentColor; transform: translateY(-0.1em) rotate(45deg); transition: transform 0.15s; }
.compmd-foldable-summary:dir(rtl)::before { transform: translateY(-0.1em) rotate(-135deg); }
.compmd-foldable-summary[aria-expanded="true"]::before { transform: translateY(-0.2em) rotate(135deg); }
.compmd-foldable-summary:focus-visible { outline: 2px solid var(--compmd-accent, #0969da); outline-offset: 2px; }
.compmd-foldable-content { padding-inline-start: 0.95em; }
.compmd-foldable-content[hidden] { display: none; }
@media print {
  .compmd-foldable-summary::before { display: none; }
  .compmd-foldable-content[hidden] { display: block; }
}
@media (prefers-reduced-motion: reduce) { .compmd-foldable-summary::before { transition: none; } }`;

/** How many uses have mounted, for ids no other use's content has. */
let mounted = 0;

export const foldable: Mount = (target, { params, slots }) => {
  adoptRules(target, RULES);
  const document = target.ownerDocument;
  const id = `compmd-foldable-${String(mounted++)}`;
  const summary = document.createElement("button");
  summary.type = "button";
  summary.className = "compmd-foldable-summary";
  summary.setAttribute("aria-controls", id);
  const content = document.createElement("div");
  content.className = "compmd-foldable-content";
  content.id = id;
  target.replaceChildren(summary, content);

  const fold = (open: boolean) => {
    summary.setAttribute("aria-expanded", String(open));
    if (open) content.removeAttribute("hidden");
    else content.setAttribute("hidden", "until-found");
  };
  summary.addEventListener("click", () => {
    fold(content.hasAttribute("hidden"));
  });
  content.addEventListener("beforematch", () => {
    fold(true);
  });

  /** `open` as the use gave it last: a change to it folds or unfolds, the reader's own choice stays otherwise. */
  let given: unknown;
  const show = (next: Params, nextSlots: Slots) => {
    summary.textContent = typeof next.summary === "string" ? next.summary : "";
    if (next.open !== given) fold(next.open === true);
    given = next.open;
    content.replaceChildren(...slotElements(nextSlots));
  };
  show(params, slots);
  return { update: show };
};
