// Each use of a trusted mount gets a `host` of its own, which goes when the use does, or when it fails to mount; a mount
// that renders its slots stays one.

import { nodesMountOf, rendersSlots, type Mount, type MountContext, type NodesContext } from "@compmd/render";
import { describe, expect, it } from "vitest";
import type { HostClient } from "../host-api.ts";
import { withUseHost, type UseHost } from "./use-host.ts";

/** A host for each box, which records the boxes it was made for and those let go. */
function hosts() {
  const made: Element[] = [];
  const released: Element[] = [];
  const hostFor = (box: Element): UseHost => {
    made.push(box);
    const client: HostClient = { call: () => Promise.resolve(box.id), on: () => () => undefined };
    return {
      client,
      release: () => {
        released.push(box);
      },
    };
  };
  return { made, released, hostFor };
}

const context = { params: {} } as unknown as MountContext;

/** A use's box, as far as these tests read one: its id. */
const box = (id: string): Element => ({ id }) as Element;

describe("a trusted use's own host", () => {
  it("is the one made for its box, and goes when the use is destroyed", async () => {
    const { made, released, hostFor } = hosts();
    let given: HostClient | undefined;
    const mount: Mount = (_target, { host }) => {
      given = host as HostClient;
      return { update: () => undefined };
    };
    const mounted = withUseHost(mount, hostFor)(box("a"), context);
    expect(await given?.call("which")).toBe("a");
    expect(mounted && "update" in mounted).toBe(true);
    expect(released).toEqual([]);
    mounted?.destroy?.();
    expect(released).toEqual(made);
  });

  it("gives the mount the use's own context, which the renderer keeps up to date", () => {
    const { hostFor } = hosts();
    const live = { params: {}, scheme: "light", expanded: false } as unknown as MountContext;
    let seen: MountContext | undefined;
    withUseHost((_target, given) => {
      seen = given;
    }, hostFor)(box("c"), live);
    live.scheme = "dark";
    live.expanded = true;
    expect([seen?.scheme, seen?.expanded, seen?.host !== undefined]).toEqual(["dark", true, true]);
  });

  it("goes when the mount throws", () => {
    const { released, hostFor } = hosts();
    const failing: Mount = () => {
      throw new Error("no");
    };
    expect(() => withUseHost(failing, hostFor)(box("b"), context)).toThrow("no");
    expect(released.map((each) => each.id)).toEqual(["b"]);
  });

  it("keeps a mount that renders its slots one, with its node and its own host", async () => {
    const { hostFor } = hosts();
    let got: NodesContext | undefined;
    const wrapped = withUseHost(
      rendersSlots((_target, nodes) => {
        got = nodes;
      }),
      hostFor,
    );
    const nodes = nodesMountOf(wrapped);
    expect(nodes).toBeTypeOf("function");
    nodes?.(box("c"), { ...context, node: { type: "componentLeaf", name: "panel", params: [] }, inputs: {} });
    expect(got?.node.name).toBe("panel");
    expect(await (got?.host as HostClient).call("which")).toBe("c");
  });
});
