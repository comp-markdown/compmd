// A provider's page in a use's box (spec §7.4, `frame`; docs/embeds.md, T15 to T20): the host's page frames it at once
// for a permissive use, of an origin its pack is given, and for a strict use once the reader confirms it, with the
// provider's own origin and no autoplay; the component shows again when its use changes.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedInput, Mount } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { HostRuntime, type HostEvents } from "../src/host/runtime.ts";
import { PLAYER_SANDBOX } from "../src/player-frame.ts";
import { allowed, denied, frames, hits, pause, tagged } from "./harness.ts";

const runtimes: HostRuntime[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** A runtime, a place on the page for its uses, and a promise of the component's first `set`, once it has drawn. */
function setup(trusted: Readonly<Record<string, Mount>> = {}) {
  let drawnNow: () => void = () => undefined;
  const drawn = new Promise<void>((resolve) => (drawnNow = resolve));
  const events: HostEvents = {
    set: () => {
      drawnNow();
    },
    link: () => undefined,
    error: () => undefined,
  };
  const runtime = new HostRuntime({ base: frames, timeout: 1500, compiled: null, trusted }, events);
  runtimes.push(runtime);
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "200px";
  areas.push(area);
  return { runtime, area, drawn };
}

/**
 * A component that draws a "Play" button asking for the page at `url` with `allow`, and asks once as it mounts too
 * when `atMount`, with no reader's click; it sets `result` once drawn.
 */
const playerCode = (url: string, allow: readonly string[], atMount = false) => `export default function mount(target, context) {
  const play = () => context.frame(${JSON.stringify(url)}, ${JSON.stringify(allow)});
  const button = target.appendChild(document.createElement("button"));
  button.textContent = "Play";
  button.addEventListener("click", play);
  ${atMount ? "play();" : ""}
  context.set("result", JSON.stringify("drawn"));
}`;

const permissive = (network: readonly string[]): HostComponent["trust"] => ({ level: "permissive", network: [...network], host: false });

/** A use of `video` whose `label` is `label`, its `result` bound to the input `result`. */
const video = (label = "A talk"): ExpandedComponent => ({
  type: "componentLeaf",
  name: "video",
  params: [
    { key: "label", breakpoint: null, value: label },
    { key: "result", breakpoint: null, value: "", input: "result" },
  ],
  fallback: [{ type: "text", value: label }],
});

/** The document's inputs: `result`, which the use reads, and `other`, which it doesn't. */
const inputs = (result = "", other = ""): Record<string, ExpandedInput> => ({ result: { type: "string", value: result }, other: { type: "string", value: other } });

/** Mounts `video` with `trust` and `code` in a fresh runtime, and waits for it to draw; its frame is the first. */
async function mounted(trust: HostComponent["trust"], code: string) {
  const { runtime, area, drawn } = setup();
  await runtime.set([{ name: "video", language: "js", code, trust }]);
  const use = runtime.mountUse(area, video(), inputs());
  await drawn;
  const component = area.querySelector("iframe");
  if (!component) throw new Error("the use has no frame");
  const play = () => page.frameLocator(page.elementLocator(component)).getByText("Play").click();
  const pages = () => [...area.querySelectorAll("iframe")].filter((frame) => frame !== component);
  const notice = () => area.querySelector(".compmd-page-refused");
  /**
   * Clicks "Play" until `shown`. The test files run side by side in one browser, and another file's click can take the
   * focus between this click and the ask: a reader's click is never raced so.
   */
  const playUntil = async (shown: () => boolean) => {
    for (let attempt = 0; attempt < 5 && !shown(); attempt += 1) {
      await play();
      await expect.poll(shown, { timeout: 1000 }).toBe(true).catch(() => undefined);
    }
    expect(shown()).toBe(true);
  };
  /** Clicks "Play" until the player opens. */
  const open = () => playUntil(() => pages().length === 1);
  /** Clicks "Play" until the host's notice shows. */
  const refused = () => playUntil(() => notice() !== null);
  return { area, use, component, play, open, refused, pages, notice };
}

describe("a provider's page in a use's box", () => {
  it("is framed for a permissive use on the reader's click, with its own origin, the player's features and no autoplay (T18, T20)", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    const { component, open, pages } = await mounted(permissive([new URL(allowed).origin]), playerCode(url, ["fullscreen", "autoplay", "camera"]));
    await open();
    const [player] = pages();
    expect({ src: player?.src, sandbox: player?.getAttribute("sandbox"), allow: player?.getAttribute("allow"), referrer: player?.getAttribute("referrerpolicy") }).toEqual({
      src: url,
      // `allow-presentation` only where the browser knows it: Chrome does, WebKit doesn't.
      sandbox: PLAYER_SANDBOX.filter((flag) => document.createElement("iframe").sandbox.supports(flag)).join(" "),
      allow: "fullscreen",
      referrer: "strict-origin-when-cross-origin",
    });
    expect(component.style.visibility).toBe("hidden");
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
  });

  it("is framed from a `url` param the component gets with no question about its origin (decision 9)", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    const { runtime, area, drawn } = setup();
    const code = playerCode(url, []).replace(JSON.stringify(url), "context.params.url");
    await runtime.set([{ name: "video", language: "js", code, trust: permissive([new URL(allowed).origin]) }]);
    const use = video();
    runtime.mountUse(area, { ...use, params: [...use.params, { key: "url", breakpoint: null, value: url, destination: "url" }] }, inputs());
    // The runtime's gate asks no one and allows nothing: a question would leave the use on its fallback.
    await drawn;
    const component = area.querySelector("iframe");
    if (!component) throw new Error("the use has no frame");
    const pages = () => [...area.querySelectorAll("iframe")].filter((frame) => frame !== component);
    for (let attempt = 0; attempt < 5 && pages().length === 0; attempt += 1) {
      await page.frameLocator(page.elementLocator(component)).getByText("Play").click();
      await expect.poll(() => pages().length, { timeout: 1000 }).toBe(1).catch(() => undefined);
    }
    expect(pages()[0]?.src).toBe(url);
  });

  it("gives a trusted use's `url` param only once the reader allows its origin: it makes its own frames", async () => {
    const given: unknown[] = [];
    const { runtime, area } = setup({ video: (_target, { params }) => void given.push(params.url) });
    await runtime.set([{ name: "video", language: "js", code: "", trust: { level: "trusted" } }]);
    const use = video();
    runtime.mountUse(area, { ...use, params: [...use.params, { key: "url", breakpoint: null, value: `${allowed}${tagged()}/embed`, destination: "url" }] }, inputs());
    await expect.poll(() => document.querySelector("dialog.compmd-origin-question"), { timeout: 5000 }).not.toBeNull();
    expect(given).toEqual([]);
    document.querySelector("dialog.compmd-origin-question")?.remove();
  });

  it("isn't framed for an origin the pack isn't given: the host's notice shows, with the use's fallback (T15)", async () => {
    const tag = tagged();
    const { component, refused, pages, notice } = await mounted(permissive([new URL(allowed).origin]), playerCode(`${denied}${tag}/embed`, []));
    await refused();
    expect(pages()).toEqual([]);
    expect(notice()?.textContent).toBe("This can't open here:A talk");
    expect(notice()?.textContent).not.toContain(denied);
    expect(component.style.visibility).toBe("hidden");
    expect(await hits(denied, tag)).toEqual([]);
  });

  it("is framed for a permissive use as soon as it asks, with no reader's click: the host gave the pack the origin", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    const { pages, notice } = await mounted(permissive([new URL(allowed).origin]), playerCode(url, [], true));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(1);
    expect(pages()[0]?.src).toBe(url);
    expect(notice()).toBeNull();
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
  });

  it("is framed for a strict use only once the reader confirms it on the host's button, its full address shown (T17)", async () => {
    // Only an `https:` page is confirmed, and the tests' server is `http:`: the page's frame is checked, not its load.
    const url = `https://player.invalid/${tagged()}/embed?carried=what-it-was-given`;
    const { area, pages } = await mounted({ level: "strict" }, playerCode(url, ["fullscreen", "autoplay"], true));
    const question = () => area.querySelector(".compmd-page-confirmation");
    await expect.poll(question, { timeout: 5000 }).not.toBeNull();
    expect(question()?.querySelector("code")?.textContent).toBe(url);
    expect(question()?.textContent).toContain("A talk");
    await pause(300);
    expect(pages()).toEqual([]);
    const open = question()?.querySelector("button");
    if (!open) throw new Error("the question has no button");
    await page.elementLocator(open).click();
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(1);
    expect({ src: pages()[0]?.src, allow: pages()[0]?.getAttribute("allow") }).toEqual({ src: url, allow: "fullscreen" });
    expect(question()).toBeNull();
  });

  it("isn't framed for a strict use whose component clicks the host's button itself: only the reader's click opens it", async () => {
    const url = `https://player.invalid/${tagged()}/embed`;
    const { area, pages } = await mounted({ level: "strict" }, playerCode(url, [], true));
    await expect.poll(() => area.querySelector(".compmd-page-confirmation button"), { timeout: 5000 }).not.toBeNull();
    area.querySelector<HTMLButtonElement>(".compmd-page-confirmation button")?.click();
    await pause(300);
    expect(pages()).toEqual([]);
  });

  it("isn't framed for a strict use's address that isn't https: the host's notice shows on the reader's click", async () => {
    const { area, refused, pages } = await mounted({ level: "strict" }, playerCode("http://player.example/embed", []));
    await refused();
    expect(pages()).toEqual([]);
    expect(area.querySelector(".compmd-page-confirmation")).toBeNull();
  });

  it("shows no notice for an ask it refuses with no reader's click in the box, after a click elsewhere either", async () => {
    const tag = tagged();
    const text = document.body.appendChild(document.createElement("p"));
    text.textContent = "Some of the host's text";
    await page.elementLocator(text).click();
    text.remove();
    // The page has the reader's click, as an ask in the next moments finds it, but not in the use's frame.
    expect(navigator.userActivation.isActive).toBe(true);
    const { pages, notice } = await mounted(permissive([new URL(allowed).origin]), playerCode(`${denied}${tag}/embed`, [], true));
    await pause(500);
    expect(pages()).toEqual([]);
    expect(notice()).toBeNull();
    expect(await hits(denied, tag)).toEqual([]);
  });

  it("puts the component back when the use changes after a notice", async () => {
    const { component, refused, notice, use } = await mounted(permissive([new URL(allowed).origin]), playerCode(`${denied}${tagged()}/embed`, []));
    await refused();
    use.update(video("Another talk"), inputs());
    expect(notice()).toBeNull();
    expect(component.style.visibility).toBe("");
  });

  it("stays while another input changes, and goes when the use changes, the component shown again", async () => {
    const { component, open, pages, use } = await mounted(permissive([new URL(allowed).origin]), playerCode(`${allowed}${tagged()}/embed`, []));
    await open();
    use.update(video(), inputs("", "another value"));
    await pause(200);
    expect(pages()).toHaveLength(1);
    use.update(video("Another talk"), inputs("", "another value"));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(0);
    expect(component.style.visibility).toBe("");
  });

  it("goes when an input the use reads changes, as when a reader picks another video", async () => {
    const { component, open, pages, use } = await mounted(permissive([new URL(allowed).origin]), playerCode(`${allowed}${tagged()}/embed`, []));
    await open();
    use.update(video(), inputs("another video"));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(0);
    expect(component.style.visibility).toBe("");
  });
});
