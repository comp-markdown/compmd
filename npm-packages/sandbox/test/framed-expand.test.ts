// A framed component's `expand` (spec §7.4), in Chrome and WebKit: its box goes over the window on the reader's click in
// its frame, never on one elsewhere on the page (docs/embeds.md, decision 2).

import type { ExpandedComponent } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { HostRuntime } from "../src/host/runtime.ts";
import { frames, pause } from "./harness.ts";

const runtimes: HostRuntime[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** A strict component that draws "Full", which asks for its box over the window, and asks as it mounts when `atMount`. */
const fullCode = (atMount: boolean) => `export default function mount(target, context) {
  const button = target.appendChild(document.createElement("button"));
  button.textContent = "Full";
  button.addEventListener("click", () => context.expand(true));
  ${atMount ? "context.expand(true);" : ""}
  context.set("result", JSON.stringify("drawn"));
}`;

const use: ExpandedComponent = {
  type: "componentLeaf",
  name: "full",
  params: [{ key: "result", breakpoint: null, value: "", input: "result" }],
  fallback: [{ type: "text", value: "A chart" }],
};

/**
 * Mounts `full` and waits for it to draw, in a shadow root when `shadow`, as a page that keeps its styles apart does;
 * whether its box is over the window, and its frame's "Full".
 */
async function mounted(atMount: boolean, shadow = false) {
  let drawnNow: () => void = () => undefined;
  const drawn = new Promise<void>((resolve) => (drawnNow = resolve));
  const runtime = new HostRuntime(
    { base: frames, timeout: 1500, compiled: null },
    {
      set: () => {
        drawnNow();
      },
      link: () => undefined,
      error: () => undefined,
    },
  );
  runtimes.push(runtime);
  const holder = document.body.appendChild(document.createElement("div"));
  areas.push(holder);
  const area = shadow ? holder.attachShadow({ mode: "open" }).appendChild(document.createElement("div")) : holder;
  await runtime.set([{ name: "full", language: "js", code: fullCode(atMount), trust: { level: "strict" } }]);
  runtime.mountUse(area, use, { result: { type: "string", value: "" } });
  await drawn;
  const frame = area.querySelector("iframe");
  if (!frame) throw new Error("the use has no frame");
  const expanded = () => area.querySelector(".compmd-component-expanded") !== null;
  const full = () => page.frameLocator(page.elementLocator(frame)).getByText("Full").click();
  return { expanded, full };
}

describe("a framed component's expand", () => {
  it.each([
    ["in the page", false],
    ["in a shadow root", true],
  ])("puts its box over the window on the reader's click in its frame, %s", async (_where, shadow) => {
    const { expanded, full } = await mounted(false, shadow);
    // The test files run side by side in one browser, and another file's click can take the focus between this click
    // and the ask: a reader's click is never raced so.
    for (let attempt = 0; attempt < 5 && !expanded(); attempt += 1) {
      await full();
      await expect.poll(expanded, { timeout: 1000 }).toBe(true).catch(() => undefined);
    }
    expect(expanded()).toBe(true);
  });

  it("doesn't, when it asks after a reader's click elsewhere on the page", async () => {
    const text = document.body.appendChild(document.createElement("p"));
    text.textContent = "Some of the host's text";
    await page.elementLocator(text).click();
    text.remove();
    const { expanded } = await mounted(true);
    // The page still has the reader's click as the component asks, but not in its frame.
    expect(navigator.userActivation.isActive).toBe(true);
    await pause(300);
    expect(expanded()).toBe(false);
  });
});
