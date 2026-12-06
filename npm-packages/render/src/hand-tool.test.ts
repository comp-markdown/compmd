import { describe, expect, it, vi } from "vitest";
import { GRABBING } from "./control-rules.ts";
import { HandTool } from "./hand-tool.ts";

function setup() {
  const box = document.body.appendChild(document.createElement("div"));
  const view = box.appendChild(document.createElement("div"));
  const onChange = vi.fn();
  const hand = new HandTool(box, view, onChange);
  box.append(hand.layer);
  const capture = vi.fn();
  hand.layer.setPointerCapture = capture;
  view.scrollLeft = 100;
  view.scrollTop = 50;
  return { box, view, hand, onChange, capture };
}

const pointer = (type: string, x: number, y: number, init: PointerEventInit = {}) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, cancelable: true, ...init });

describe("HandTool", () => {
  it("is off until toggled; on, its layer covers the view, and toggling again or off turns it off", () => {
    const { hand, onChange } = setup();
    expect(hand.on).toBe(false);
    expect(hand.layer.hidden).toBe(true);
    hand.toggle();
    expect(hand.layer.hidden).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(true);
    hand.toggle();
    expect(hand.on).toBe(false);
    hand.toggle();
    hand.off();
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it("scrolls the view by dragging, the pointer captured, grabbing while it drags", () => {
    const { hand, view, capture } = setup();
    hand.toggle();
    hand.layer.dispatchEvent(pointer("pointerdown", 200, 200));
    expect(capture).toHaveBeenCalledWith(1);
    expect(hand.layer.classList.contains(GRABBING)).toBe(true);
    hand.layer.dispatchEvent(pointer("pointermove", 170, 180));
    expect([view.scrollLeft, view.scrollTop]).toEqual([130, 70]);
    hand.layer.dispatchEvent(pointer("pointerup", 170, 180));
    expect(hand.layer.classList.contains(GRABBING)).toBe(false);
    hand.layer.dispatchEvent(pointer("pointermove", 0, 0));
    expect([view.scrollLeft, view.scrollTop]).toEqual([130, 70]);
  });

  it("drags with the main button and its own pointer only", () => {
    const { hand, view } = setup();
    hand.toggle();
    hand.layer.dispatchEvent(pointer("pointerdown", 200, 200, { button: 2 }));
    hand.layer.dispatchEvent(pointer("pointermove", 100, 100));
    expect(view.scrollLeft).toBe(100);
    hand.layer.dispatchEvent(pointer("pointerdown", 200, 200));
    hand.layer.dispatchEvent(pointer("pointermove", 100, 100, { pointerId: 2 }));
    expect(view.scrollLeft).toBe(100);
  });

  it("turns off at Escape in the box, which goes no further", () => {
    const { box, hand } = setup();
    hand.toggle();
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    box.dispatchEvent(escape);
    expect(hand.on).toBe(false);
    expect(escape.defaultPrevented).toBe(true);
    const next = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    box.dispatchEvent(next);
    expect(next.defaultPrevented).toBe(false);
  });

  it("goes with its layer", () => {
    const { box, hand } = setup();
    hand.destroy();
    expect(box.contains(hand.layer)).toBe(false);
  });
});
