import { commands, page } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    /** An attribute of an element in a frame (`commands/attribute-of.ts`). */
    attributeOf: (frame: string, selector: string, name: string) => Promise<string | null>;
    /** How many elements a selector finds now in a frame (`commands/count-of.ts`). */
    countOf: (frame: string, selector: string) => Promise<number>;
  }
}

/** How many frames the player page in `player` has made by now. */
export async function framesIn(player: HTMLIFrameElement): Promise<number> {
  return commands.countOf(page.elementLocator(player).selector, "iframe");
}

/**
 * The provider's frame the player page in `player` made, as its attributes say, once it has made it: the test page
 * can't look into the player page, which is of the frames' origin.
 *
 * @example
 * expect(await framedPage(player)).toEqual({ src: url, sandbox: "allow-scripts …", allow: "fullscreen", referrer: "strict-origin-when-cross-origin" });
 */
export async function framedPage(player: HTMLIFrameElement): Promise<{ src: string | null; sandbox: string | null; allow: string | null; referrer: string | null }> {
  const frame = page.elementLocator(player).selector;
  const [src = null, sandbox = null, allow = null, referrer = null] = await Promise.all(["src", "sandbox", "allow", "referrerpolicy"].map((name) => commands.attributeOf(frame, "iframe", name)));
  return { src, sandbox, allow, referrer };
}
