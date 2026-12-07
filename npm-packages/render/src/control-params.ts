// `controls` and `zoom` (spec §9.2): the buttons a block's box has, and where its view starts. The processor writes
// `controls` as a list, a rendered block's default included (spec §12.3); a flag is read as well, `true` as both.
import type { ExpandedParam } from "./tree.ts";

/** Where the view of a box with the `zoom` control starts: its natural size, or scaled down to the box's width. */
export type ZoomStart = "natural" | "fit";

/** The controls a block's box has, and where its view starts; at least one of `zoom` and `expand` is `true`. */
export interface ControlParams {
  zoom: boolean;
  expand: boolean;
  start: ZoomStart;
}

const valueOf = (params: readonly ExpandedParam[], key: string): unknown => params.find((param) => param.key === key && param.breakpoint === null)?.value;

/**
 * The controls a block's box with `params` has, or `undefined` when it has none. An inline box never has any (W130):
 * its caller doesn't ask.
 *
 * @example
 * controlsOf([{ key: "controls", breakpoint: null, value: ["zoom", "expand"] }]); // { zoom: true, expand: true, start: "fit" }
 */
export function controlsOf(params: readonly ExpandedParam[]): ControlParams | undefined {
  const value = valueOf(params, "controls");
  const names = value === true ? ["zoom", "expand"] : Array.isArray(value) ? value : [];
  const zoom = names.includes("zoom");
  const expand = names.includes("expand");
  if (!zoom && !expand) return undefined;
  return { zoom, expand, start: valueOf(params, "zoom") === "natural" ? "natural" : "fit" };
}
