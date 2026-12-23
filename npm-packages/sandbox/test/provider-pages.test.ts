// A provider's page in a use's box (spec §7.4, `frame`; docs/embeds.md, T15 to T20): the host's page frames it at once
// for a permissive use, of an origin its pack is given, and for a strict use once the reader confirms it, with the
// provider's own origin and no autoplay; the component shows again when its use changes.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedInput, Mount } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { HostRuntime, type HostEvents } from "../src/host/runtime.ts";
import { PLAYER_SANDBOX } from "../src/player-frame.ts";
import { clickIn } from "./click-in.ts";
import { framedPage } from "./framed-page.ts";
import { allowed, denied, frames, hits, hostSettling, pause, tagged } from "./harness.ts";

const runtimes: HostRuntime[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** A runtime, a place on the page for its uses, and `settled`, which resolves once its use frames are in their boxes. */
function setup(trusted: Readonly<Record<string, Mount>> = {}) {
  const settling = hostSettling(() => runtime.frames());
  const events: HostEvents = { set: () => undefined, link: () => undefined, error: () => undefined, moved: settling.moved };
  const runtime = new HostRuntime({ base: frames, timeout: 1500, compiled: null, trusted }, events);
  runtimes.push(runtime);
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "200px";
  areas.push(area);
  return { runtime, area, settled: settling.settled };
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

/** Mounts `video` with `trust` and `code` in a fresh runtime, and waits for it to settle in its box; its frame is the first. */
async function mounted(trust: HostComponent["trust"], code: string) {
  const { runtime, area, settled } = setup();
  await runtime.set([{ name: "video", language: "js", code, trust }]);
  const use = runtime.mountUse(area, video(), inputs());
  await settled();
  const component = area.querySelector("iframe");
  if (!component) throw new Error("the use has no frame");
  const play = () => clickIn(page.frameLocator(page.elementLocator(component)).getByText("Play"));
  const pages = () => [...area.querySelectorAll("iframe")].filter((frame) => frame !== component);
  const shown = () => shownIn(pages());
  const notice = () => area.querySelector(".compmd-page-refused");
  /** Clicks "Play" once, a reader's click in the use, and waits until `shown`. */
  const playThenWait = async (shown: () => boolean) => {
    await play();
    await expect.poll(shown, { timeout: 5000 }).toBe(true);
  };
  /** Clicks "Play", and waits for the player. */
  const open = () => playThenWait(() => pages().length === 1);
  /** Clicks "Play", and waits for the host's notice. */
  const refused = () => playThenWait(() => notice() !== null);
  return { area, use, component, play, open, refused, pages, shown, notice };
}

/** The provider's frame the one player page of `pages` made (`framedPage`). */
async function shownIn(pages: readonly HTMLIFrameElement[]) {
  const [player, ...more] = pages;
  if (!player || more.length > 0) throw new Error(`the box has ${String(pages.length)} player pages, not one`);
  return framedPage(player);
}

/** The player page's address, which the host's page frames for every provider's page. */
const PLAYER = `${frames}player.html`;

describe("a provider's page in a use's box", () => {
  it("is framed for a permissive use on the reader's click, with its own origin, the player's features and no autoplay (T18, T20)", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    const { component, open, pages, shown } = await mounted(permissive([new URL(allowed).origin]), playerCode(url, ["fullscreen", "autoplay", "camera"]));
    await open();
    const [player] = pages();
    // Both frames have the player's flags and features: a frame inside a frame gets at most what its parent has.
    // `allow-presentation` only where the browser knows it: Chrome does, WebKit doesn't.
    const flags = PLAYER_SANDBOX.filter((flag) => document.createElement("iframe").sandbox.supports(flag)).join(" ");
    expect({ src: player?.src, sandbox: player?.getAttribute("sandbox"), allow: player?.getAttribute("allow"), referrer: player?.getAttribute("referrerpolicy") }).toEqual({
      src: PLAYER,
      sandbox: flags,
      allow: "fullscreen",
      referrer: "strict-origin-when-cross-origin",
    });
    expect(await shown()).toEqual({ src: url, sandbox: flags, allow: "fullscreen", referrer: "strict-origin-when-cross-origin" });
    expect(component.style.visibility).toBe("hidden");
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
  });

  it("is framed by the player page on the http origin the host's adapter gives, as a desktop app's does", async () => {
    const host = globalThis as { __COMPMD__?: unknown };
    const origin = new URL(frames).origin.replace("127.0.0.1", "localhost");
    host.__COMPMD__ = { player: origin };
    try {
      const url = `${allowed}${tagged()}/embed`;
      const { open, pages, shown } = await mounted(permissive([new URL(allowed).origin]), playerCode(url, []));
      await open();
      expect(pages()[0]?.src).toBe(`${origin}${new URL(PLAYER).pathname}`);
      expect((await shown()).src).toBe(url);
    } finally {
      delete host.__COMPMD__;
    }
  });

  it("is framed from a `url` param the component gets with no question about its origin (decision 9)", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    const { runtime, area, settled } = setup();
    const code = playerCode(url, []).replace(JSON.stringify(url), "context.params.url");
    await runtime.set([{ name: "video", language: "js", code, trust: permissive([new URL(allowed).origin]) }]);
    const use = video();
    runtime.mountUse(area, { ...use, params: [...use.params, { key: "url", breakpoint: null, value: url, destination: "url" }] }, inputs());
    // The runtime's gate asks no one and allows nothing: a question would leave the use on its fallback.
    await settled();
    const component = area.querySelector("iframe");
    if (!component) throw new Error("the use has no frame");
    const pages = () => [...area.querySelectorAll("iframe")].filter((frame) => frame !== component);
    await clickIn(page.frameLocator(page.elementLocator(component)).getByText("Play"));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(1);
    expect((await shownIn(pages())).src).toBe(url);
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
    const { pages, shown, notice } = await mounted(permissive([new URL(allowed).origin]), playerCode(url, [], true));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(1);
    expect((await shown()).src).toBe(url);
    expect(notice()).toBeNull();
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
  });

  // A network entry may be a pattern (spec §15; docs/embeds.md, decision 15). The tests' server is `http:`, and the
  // patterns match `https:` only, so these check the page's frame on `.invalid` hosts, not its load.
  it("is framed at once for a permissive use given every https: origin, with no reader's click: a blog's own embeds", async () => {
    const url = `https://blog.example.invalid/${tagged()}/post/`;
    const { pages, shown, notice } = await mounted(permissive(["https:"]), playerCode(url, [], true));
    await expect.poll(() => pages().length, { timeout: 5000 }).toBe(1);
    expect((await shown()).src).toBe(url);
    expect(notice()).toBeNull();
  });

  it("isn't framed for an http: page when the pack is given every https: origin (T15)", async () => {
    const { refused, pages } = await mounted(permissive(["https:"]), playerCode(`${denied}${tagged()}/embed`, []));
    await refused();
    expect(pages()).toEqual([]);
  });

  it("is framed for a subdomain of a wildcard's host, and never for the host itself or a lookalike (T15)", async () => {
    const network = ["https://*.example.invalid"];
    const subdomain = `https://player.example.invalid/${tagged()}/embed`;
    const framed = await mounted(permissive(network), playerCode(subdomain, [], true));
    await expect.poll(() => framed.pages().length, { timeout: 5000 }).toBe(1);
    expect((await framed.shown()).src).toBe(subdomain);
    for (const url of [`https://example.invalid/${tagged()}/embed`, `https://example.invalid.evil.invalid/${tagged()}/embed`, `https://evilexample.invalid/${tagged()}/embed`]) {
      const { refused, pages } = await mounted(permissive(network), playerCode(url, []));
      await refused();
      expect(pages(), url).toEqual([]);
    }
  });

  it("is framed for a strict use only once the reader confirms it on the host's button, its full address shown (T17)", async () => {
    // Only an `https:` page is confirmed, and the tests' server is `http:`: the page's frame is checked, not its load.
    const url = `https://player.invalid/${tagged()}/embed?carried=what-it-was-given`;
    const { area, pages, shown } = await mounted({ level: "strict" }, playerCode(url, ["fullscreen", "autoplay"], true));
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
    expect({ src: pages()[0]?.src, allow: pages()[0]?.getAttribute("allow") }).toEqual({ src: PLAYER, allow: "fullscreen" });
    expect(await shown()).toEqual(expect.objectContaining({ src: url, allow: "fullscreen" }));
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
