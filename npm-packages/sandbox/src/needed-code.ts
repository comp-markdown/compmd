// The code a use's frame gets: that of the components its use holds. Every frame would otherwise load each pack of the
// document, a calendar's Mermaid's too.

import { isComponent, rendererOf, walk, type ExpandedCode, type ExpandedNode } from "@compmd/render";
import { withoutCode } from "./mounts.ts";
import type { ComponentCode } from "./protocol/messages.ts";

/** The names of the components `nodes` use: in slots, fallbacks and examples, and those that render code blocks. */
export function componentNames(nodes: readonly ExpandedNode[]): Set<string> {
  const names = new Set<string>();
  walk(nodes, (node) => {
    const example = node.type === "code" ? (node as ExpandedCode).document : undefined;
    if (example) for (const name of componentNames(example.children)) names.add(name);
    const component = isComponent(node) ? node : rendererOf(node);
    if (component) names.add(component.name);
  });
  return names;
}

/** `components`, those not in `names` without their code. */
export const neededCode = (components: readonly ComponentCode[], names: ReadonlySet<string>): ComponentCode[] =>
  components.map((component) => (names.has(component.name) ? component : withoutCode(component)));
