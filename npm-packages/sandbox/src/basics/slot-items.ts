import type { SlotItem, Slots } from "@compmd/render";

/** The items of the slot `name`, in order: a slot's items, or each instance's of a template slot. */
export const slotItems = (slots: Slots, name = "default"): SlotItem[] =>
  (slots[name] ?? []).flatMap((entry) => ("element" in entry ? [entry] : entry.items));

/** The elements of the slot `name`'s items, in order. */
export const slotElements = (slots: Slots, name = "default"): Element[] => slotItems(slots, name).map(({ element }) => element);
