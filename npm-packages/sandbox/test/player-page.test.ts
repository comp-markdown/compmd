// The player page on its own (docs/embeds-under-the-host-policy.md, decision 2), in Chrome and WebKit: it frames the
// page its parent sends it, and nothing for a frame that loads it itself with an address in its URL (P1), as a
// component's frame could. The host's side is in `provider-pages.test.ts`; a sibling's message, in its unit tests.

import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { PLAYER_SANDBOX } from "../src/player-frame.ts";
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

describe("the player page", () => {
  it("frames the page its parent sends it, with nothing logged", async () => {
    const tag = tagged();
    const url = `${allowed}${tag}/embed`;
    await commands.listenToConsole();
    const player = await loaded(`${frames}player.html`, PLAYER_SANDBOX);
    player.contentWindow?.postMessage({ url, allow: ["fullscreen"], title: "A talk" }, new URL(frames).origin);
    expect(await framedPage(player)).toEqual(expect.objectContaining({ src: url, allow: "fullscreen" }));
    await expect.poll(() => hits(allowed, tag), { timeout: 5000 }).toEqual([`/${tag}/embed`]);
    // On another origin than the host's page, Chrome has no warning about `allow-scripts` with `allow-same-origin`.
    expect(await commands.consoleLines()).toEqual([]);
  });

  it("frames nothing for a component's frame that loads it itself, an address in its URL (P1)", async () => {
    const tag = tagged();
    const player = await loaded(`${frames}player.html?url=${encodeURIComponent(`${allowed}${tag}/embed`)}`, ["allow-scripts"]);
    expect(await framesIn(player)).toBe(0);
    expect(await hits(allowed, tag)).toEqual([]);
  });
});
