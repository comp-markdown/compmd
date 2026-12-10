// A component asks for a page in its box (spec §7.4, `frame`): the renderer passes the ask on to the host that holds it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountComponent, type ComponentOptions } from "./component.ts";
import type { MountContext } from "./contract.ts";
import { Stylesheet } from "./styles.ts";
import type { ExpandedComponent } from "./tree.ts";

const node: ExpandedComponent = { type: "componentLeaf", name: "embed-video", params: [], fallback: [] };

afterEach(() => {
  document.body.replaceChildren();
});

/** A use in a page, whose component keeps its context. */
function setup(frame?: ComponentOptions["frame"]) {
  const stylesheet = new Stylesheet(document);
  let context: MountContext | undefined;
  const handle = mountComponent(document.body, node, {
    mount: (_target, given) => {
      context = given;
    },
    slots: {},
    fallback: { text: "A talk", element: document.createElement("span") },
    headingLevel: 2,
    onSet: () => undefined,
    stylesheet,
    ...(frame ? { frame } : {}),
  });
  stylesheet.flush();
  if (!context) throw new Error("the component didn't mount");
  return { handle, context, stylesheet };
}

describe("a component's frame", () => {
  it("asks the host for the page, with the features it names, or none", () => {
    const frame = vi.fn<NonNullable<ComponentOptions["frame"]>>();
    const { context, stylesheet } = setup(frame);
    context.frame("https://player.example.com/embed/1", ["fullscreen"]);
    context.frame("https://player.example.com/embed/2");
    expect(frame.mock.calls).toEqual([
      ["https://player.example.com/embed/1", ["fullscreen"]],
      ["https://player.example.com/embed/2", []],
    ]);
    stylesheet.remove();
  });

  it("does nothing without a host that frames pages", () => {
    const { context, stylesheet } = setup();
    expect(() => {
      context.frame("https://player.example.com/embed/1");
    }).not.toThrow();
    stylesheet.remove();
  });

  it("is ignored once the use is gone", () => {
    const frame = vi.fn<NonNullable<ComponentOptions["frame"]>>();
    const { handle, context, stylesheet } = setup(frame);
    handle.destroy();
    context.frame("https://player.example.com/embed/1");
    expect(frame).not.toHaveBeenCalled();
    stylesheet.remove();
  });
});
