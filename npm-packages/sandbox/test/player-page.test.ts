// The player page (docs/embeds-under-the-host-policy.md, decision 2), in Chrome and WebKit, on the frames' own origin
// and on the host page's: it frames the page the host's page sends it once it has said it listens, and nothing for a
// frame that loads it itself with an address in its URL (P1), as a component's frame could. The host's side through a
// view is in `provider-pages.test.ts`; a sibling's message and another frame's word, in the unit tests.

import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { playerFrame } from "../src/player-frame.ts";
import { framedPage, framesIn } from "./framed-page.ts";
import { allowed, frames, hits, tagged } from "./harness.ts";

declare module "vitest/browser" {
  interface BrowserCommands {
    /** Starts recording what every frame logs (`commands/console-lines.ts`). */
    listenToConsole: () => Promise<void>;
    /** What every frame logged since `listenToConsole`. */
    consoleLines: () => Promise<string[]>;
  }
}

const made: HTMLIFrameElement[] = [];
afterEach(() => {
  for (const frame of made.splice(0)) frame.remove();
});

/** A frame of `src` with `flags`, once it has loaded: by then the player page's script has run. */
async function loaded(src: string, flags: readonly string[]): Promise<HTMLIFrameElement> {
  const frame = document.createElement("iframe");
  frame.sandbox.add(...flags.filter((flag) => frame.sandbox.supports(flag)));
  frame.src = src;
  const load = new Promise((resolve) => {
    frame.addEventListener("load", resolve, { once: true });
  });
  made.push(document.body.appendChild(frame));
  await load;
  return frame;
}

/**
 * The frames as a host serves them: on an origin of their own, or under the host page's (an app's `/compmd/`, the pack
 * preview), here the test page's, through its own server.
 */
const ORIGINS = [
  ["another origin", `${frames}player.html`],
  ["the host page's origin", `${location.origin}/test/.frames/sandbox/player.html`],
] as const;

/** The host's page's frame of the player page at `player`, sent the page at `url`, in the test page. */
function shown(url: string, player: string): HTMLIFrameElement {
  const frame = playerFrame(document, { url, allow: ["fullscreen"] }, "A talk", player);
  made.push(document.body.appendChild(frame));
  return frame;
}

describe.each(ORIGINS)("the player page on %s", (_origin, player) => {
  it("frames the page the host's page sends it once it says it listens", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    expect(await framedPage(shown(url, player))).toEqual(expect.objectContaining({ src: url, allow: "fullscreen" }));
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
  });
});

describe("the player page", () => {
  // On another origin only: on the test page's, its server adds its own client to the page, which the policy refuses.
  it("logs nothing while it frames a page", async () => {
    const tag = tagged();
    await commands.listenToConsole();
    expect(await framedPage(shown(`${allowed}${tag}/embed`, `${frames}player.html`))).toEqual(expect.objectContaining({ allow: "fullscreen" }));
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toHaveLength(1);
    expect(await commands.consoleLines()).toEqual([]);
  });


  it("frames nothing for a component's frame that loads it itself, an address in its URL (P1)", async () => {
    const tag = tagged();
    const player = await loaded(`${frames}player.html?url=${encodeURIComponent(`${allowed}${tag}/embed`)}`, ["allow-scripts"]);
    expect(await framesIn(player)).toBe(0);
    expect(await hits(allowed, tag)).toEqual([]);
  });
});
