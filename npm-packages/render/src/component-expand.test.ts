// A component expands its own box (spec §7.4, `expand`): over its own window, or through the host that holds it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountComponent } from "./component.ts";
import type { MountContext } from "./contract.ts";
import { COMPONENT_EXPANDED } from "./control-rules.ts";
import type { ExpansionHost } from "./expansion-host.ts";
import { Stylesheet } from "./styles.ts";
import type { ExpandedComponent } from "./tree.ts";

const node: ExpandedComponent = { type: "componentLeaf", name: "pdf", params: [], fallback: [] };

afterEach(() => {
  Object.defineProperty(window.navigator, "userActivation", { value: undefined, configurable: true });
  document.body.replaceChildren();
});

/** A use in a page, whose component keeps its context and records the `expanded` each update gives it. */
function setup(expansion?: ExpansionHost) {
  const stylesheet = new Stylesheet(document);
  const fallback = { text: "Minutes", element: document.createElement("span") };
  let context: MountContext | undefined;
  const seen: boolean[] = [];
  const handle = mountComponent(document.body, node, {
    mount: (_target, given) => {
      context = given;
      return { update: () => seen.push(given.expanded) };
    },
    slots: {},
    fallback,
    headingLevel: 2,
    onSet: () => undefined,
    stylesheet,
    ...(expansion ? { expansion } : {}),
  });
  stylesheet.flush();
  if (!context) throw new Error("the component didn't mount");
  return { handle, context, seen, stylesheet };
}

describe("a component's expand", () => {
  it("starts not expanded", () => {
    const { context, stylesheet } = setup();
    expect(context.expanded).toBe(false);
    stylesheet.remove();
  });

  it("shows its box over the window on a reader's click, and updates the component with `expanded` each way", () => {
    const { handle, context, seen, stylesheet } = setup();
    let open = false;
    handle.element.showPopover = () => void (open = true);
    handle.element.hidePopover = () => void (open = false);
    Object.defineProperty(window.navigator, "userActivation", { value: { isActive: true }, configurable: true });
    context.expand(true);
    expect([open, context.expanded, handle.element.classList.contains(COMPONENT_EXPANDED)]).toEqual([true, true, true]);
    context.expand(false);
    expect([open, context.expanded, seen]).toEqual([false, false, [true, false]]);
    handle.destroy();
    stylesheet.remove();
  });

  it("asks the host that holds it, when there is one, and takes its answer", () => {
    const ask = vi.fn<ExpansionHost["ask"]>();
    const forget = vi.fn<ExpansionHost["forget"]>();
    const { handle, context, seen, stylesheet } = setup({ ask, forget });
    context.expand(true);
    expect(ask.mock.calls[0]?.[0]).toBe(true);
    const told = ask.mock.calls[0]?.[1];
    told?.(true);
    told?.(true);
    expect([context.expanded, seen]).toEqual([true, [true]]);
    handle.destroy();
    expect(forget).toHaveBeenCalledWith(told);
    told?.(false);
    expect(seen).toEqual([true]);
    stylesheet.remove();
  });

  it("is ignored once the use is gone", () => {
    const ask = vi.fn<ExpansionHost["ask"]>();
    const { handle, context, stylesheet } = setup({ ask, forget: () => undefined });
    handle.destroy();
    context.expand(true);
    expect(ask).not.toHaveBeenCalled();
    stylesheet.remove();
  });
});
