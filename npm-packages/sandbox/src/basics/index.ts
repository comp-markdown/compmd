// `@compmd/basics` (spec §6.4): the components the sandbox ships, which the processor builds in and serves when the
// host lists the pack as ambient. Their code is the host's own, so they run wherever a use of them is, in the host's
// page and in every frame, page and use alike, a document reading the same in both page modes.

import type { Mount } from "@compmd/render";
import { foldable } from "./foldable.ts";
import { steps } from "./steps.ts";
import { tab } from "./tab.ts";
import { tabs } from "./tabs.ts";

/** The pack's name, as the processor gives its components' `pack`. */
export const BASICS = "@compmd/basics";

/** The pack's components by name. */
export const basics: Readonly<Record<string, Mount>> = { foldable, steps, tab, tabs };

/** The mount of `name`, of the pack `pack`, when it is one of the basics. */
export const basicOf = (pack: string | undefined, name: string): Mount | undefined =>
  pack === BASICS && Object.hasOwn(basics, name) ? basics[name] : undefined;
