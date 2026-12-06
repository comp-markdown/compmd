// `tabs` (`@compmd/basics`): one tab shown at a time, the reader choosing which by its label, as the ARIA tabs
// pattern has it: a tab list of buttons, arrow keys between them (selecting as they go), Home and End. Each item of its
// slot is a tab, labelled by its `label` param (a `tab`'s) or by its place. `selected`, when the document binds it,
// holds the selected tab's label, so two tabs bound to one input switch together. On paper every tab shows, in order,
// under its label.

import type { Mount, Params, SlotItem, Slots } from "@compmd/render";
import { adoptRules } from "../adopt-rules.ts";
import { slotItems } from "./slot-items.ts";

const RULES = `
.compmd-tabs-list { display: flex; flex-wrap: wrap; gap: 0.25em; margin-block-end: 0.75em; border-block-end: 1px solid var(--compmd-border-subtle-color, color-mix(in srgb, currentColor 25%, transparent)); }
.compmd-tabs-tab { font: inherit; color: inherit; background: none; border: 0; border-block-end: 2px solid transparent; margin-block-end: -1px; padding: 0.375em 0.75em; cursor: pointer; }
.compmd-tabs-tab[aria-selected="true"] { border-block-end-color: var(--compmd-accent, #0969da); }
.compmd-tabs-tab:focus-visible { outline: 2px solid var(--compmd-accent, #0969da); outline-offset: -2px; }
.compmd-tabs-panel[hidden], .compmd-tabs-label { display: none; }
@media print {
  .compmd-tabs-list { display: none; }
  .compmd-tabs-panel[hidden] { display: block; }
  .compmd-tabs-label { display: block; font-weight: 600; margin-block-end: 0.5em; }
  .compmd-tabs-panel + .compmd-tabs-panel { margin-block-start: 1em; }
}`;

/** A tab: its label and its item's element. */
interface Tab {
  label: string;
  element: Element;
}

/** An item's label: its `label` param, or its place, from 1. */
const labelOf = (item: SlotItem, index: number): string => {
  const label = item.component?.params.label;
  return typeof label === "string" && label !== "" ? label : String(index + 1);
};

/** The tab a key moves to from `index`, of `count`, in a list `rtl` or not; `undefined` for any other key. */
const moved = (key: string, index: number, count: number, rtl: boolean): number | undefined => {
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  if (key === forward) return (index + 1) % count;
  if (key === back) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return undefined;
};

/** How many uses have mounted, for ids no other use's tabs have. */
let mounted = 0;

export const tabs: Mount = (target, { params, slots, set }) => {
  adoptRules(target, RULES);
  const document = target.ownerDocument;
  const id = `compmd-tabs-${String(mounted++)}`;
  const list = document.createElement("div");
  list.className = "compmd-tabs-list";
  list.setAttribute("role", "tablist");
  let entries: Tab[] = [];
  let buttons: HTMLButtonElement[] = [];
  let panels: HTMLElement[] = [];
  let chosen = 0;
  let bound = false;

  const select = (index: number, focus: boolean) => {
    chosen = index;
    buttons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === index));
      button.tabIndex = i === index ? 0 : -1;
    });
    panels.forEach((panel, i) => (panel.hidden = i !== index));
    if (focus) buttons[index]?.focus();
  };

  /** The reader chose the tab at `index`: shown at once, and the bound input set to its label. */
  const choose = (index: number, focus: boolean) => {
    select(index, focus);
    const label = entries[index]?.label;
    if (bound && label !== undefined) set("selected", label);
  };

  const tabOf = ({ label }: Tab, index: number) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "compmd-tabs-tab";
    button.id = `${id}-tab-${String(index)}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", `${id}-panel-${String(index)}`);
    button.textContent = label;
    button.addEventListener("click", () => {
      choose(index, false);
    });
    return button;
  };

  const panelOf = ({ label, element }: Tab, index: number) => {
    const panel = document.createElement("div");
    panel.className = "compmd-tabs-panel";
    panel.id = `${id}-panel-${String(index)}`;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", `${id}-tab-${String(index)}`);
    panel.tabIndex = 0;
    const printed = panel.appendChild(document.createElement("div"));
    printed.className = "compmd-tabs-label";
    printed.textContent = label;
    panel.appendChild(element);
    return panel;
  };

  list.addEventListener("keydown", (event) => {
    const rtl = document.defaultView?.getComputedStyle(list).direction === "rtl";
    const next = moved(event.key, chosen, entries.length, rtl);
    if (next === undefined || entries.length === 0) return;
    event.preventDefault();
    choose(next, true);
  });

  const show = (next: Params, nextSlots: Slots) => {
    const focused = buttons.some((button) => button.matches(":focus"));
    entries = slotItems(nextSlots).map((item, index) => ({ label: labelOf(item, index), element: item.element }));
    buttons = entries.map(tabOf);
    panels = entries.map(panelOf);
    list.replaceChildren(...buttons);
    target.replaceChildren(list, ...panels);
    bound = typeof next.selected === "string";
    const given = bound ? entries.findIndex(({ label }) => label === next.selected) : -1;
    select(given >= 0 ? given : Math.min(chosen, Math.max(entries.length - 1, 0)), focused);
  };

  show(params, slots);
  return { update: show };
};
