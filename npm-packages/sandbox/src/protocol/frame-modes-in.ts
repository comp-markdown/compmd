// A `mode` message as a frame reads it: its parent wrote it, but a nested frame's parent is a frame that runs a pack's
// code, so only reasons the renderer knows are taken, and a component's name only as a plain key.
import { VIEW_REASONS, type ViewReason } from "@compmd/render";
import type { FrameModes } from "./messages.ts";

const isReason = (value: unknown): value is ViewReason => typeof value === "string" && (VIEW_REASONS as readonly string[]).includes(value);

/**
 * The modes `data` gives, without what isn't one of the protocol's shape: an unknown reason is dropped.
 *
 * @example
 * frameModesIn({ reason: "print" }); // { reason: "print" }
 * frameModesIn({ reasons: { sketch: "denied", chart: 7 } }); // { reasons: { sketch: "denied" } }
 */
export function frameModesIn(data: unknown): FrameModes {
  if (typeof data !== "object" || data === null) return {};
  const { reason, reasons } = data as Record<string, unknown>;
  const named: Record<string, ViewReason> = Object.create(null) as Record<string, ViewReason>;
  if (typeof reasons === "object" && reasons !== null) {
    for (const [component, given] of Object.entries(reasons)) if (isReason(given)) named[component] = given;
  }
  return { ...(isReason(reason) ? { reason } : {}), ...(Object.keys(named).length > 0 ? { reasons: named } : {}) };
}
