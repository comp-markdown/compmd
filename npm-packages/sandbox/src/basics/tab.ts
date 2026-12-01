// `tab` (`@compmd/basics`): one tab of `tabs`, which reads its `label` from its item. Its box holds its content, in
// `tabs` and on its own alike.

import type { Mount, Params, Slots } from "@compmd/render";
import { slotElements } from "./slot-items.ts";

export const tab: Mount = (target, { slots }) => {
  const show = (_params: Params, nextSlots: Slots) => {
    target.replaceChildren(...slotElements(nextSlots));
  };
  show({}, slots);
  return { update: show };
};
