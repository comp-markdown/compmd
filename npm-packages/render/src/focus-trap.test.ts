import { afterEach, describe, expect, it } from "vitest";
import { tabbablesIn, trapFocus } from "./focus-trap.ts";

afterEach(() => {
  document.body.replaceChildren();
});

/** A box holding a button, a hidden button, a link, one taken out of Tab's order and an input, each laid out. */
function setup(): HTMLElement {
  const box = document.body.appendChild(document.createElement("div"));
  box.innerHTML = `<button id="first">A</button><div hidden><button>Hidden</button></div><a href="#x" id="link">B</a><span tabindex="-1">C</span><input id="last">`;
  for (const element of box.querySelectorAll("*")) element.getClientRects = () => ({ length: 1 }) as DOMRectList;
  return box;
}

const tab = (shiftKey = false) => {
  const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
  document.activeElement?.dispatchEvent(event);
  return event;
};

describe("tabbablesIn", () => {
  it("lists what Tab reaches, in order", () => {
    expect(tabbablesIn(setup()).map((element) => element.id)).toEqual(["first", "link", "last"]);
  });
});

describe("trapFocus", () => {
  it("moves Tab along what it lists, wrapping from the last to the first and back, until released", () => {
    const box = setup();
    const release = trapFocus(box);
    box.querySelector<HTMLElement>("#last")?.focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("first");
    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe("last");
    tab(true);
    expect(document.activeElement?.id).toBe("link");
    tab();
    expect(document.activeElement?.id).toBe("last");
    release();
    box.querySelector<HTMLElement>("#last")?.focus();
    expect(tab().defaultPrevented).toBe(false);
  });
});
