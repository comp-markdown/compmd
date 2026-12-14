// CMD-734's spike: checks the player page of docs/embeds-under-the-host-policy.md in Chrome and WebKit, with each
// provider's real player, one page at a time, on a host with one origin (`same`) and with a second origin for the frames
// (`other`). Writes `results/<browser>-<frames>.json` and a screenshot of each player.
//
// node run.ts [chrome|webkit] [same|other]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, webkit, type Browser, type Frame, type Page } from "playwright-core";
import { FRAMES, HOST, serve } from "./server.ts";

const MEDIA = ["encrypted-media", "fullscreen", "picture-in-picture", "clipboard-write", "web-share", "accelerometer", "gyroscope"];

/** Each provider's player, at the address its pack asks for (the packs' tests), with the features it asks for. */
const PROVIDERS: { name: string; url: string; allow: string[]; play?: true }[] = [
  { name: "youtube", url: "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE", allow: MEDIA, play: true },
  { name: "vimeo", url: "https://player.vimeo.com/video/76979871?dnt=1", allow: MEDIA, play: true },
  { name: "spotify", url: "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT", allow: MEDIA },
  { name: "soundcloud", url: "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood", allow: MEDIA },
  { name: "codepen", url: "https://codepen.io/Mamboleoo/embed/XWJPxpZ?default-tab=result", allow: [] },
  { name: "bluesky", url: "https://embed.bsky.app/embed/did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.post/3n4dlnvtgi22g", allow: [] },
  { name: "x", url: "https://platform.twitter.com/embed/Tweet.html?id=20&dnt=true", allow: [] },
  { name: "instagram", url: "https://www.instagram.com/p/BsOGulcndj-/embed/", allow: [] },
  { name: "mastodon", url: "https://mastodon.social/@Mastodon/117762358651459689/embed", allow: [] },
  { name: "page", url: "https://compmd.dev/", allow: [] },
];

const RESULTS = join(import.meta.dirname, "results");

/** Waits up to `ms` for `read` to give something, and gives it (or `undefined`). */
async function poll<T>(read: () => Promise<T | undefined> | T | undefined, ms: number): Promise<T | undefined> {
  const deadline = Date.now() + ms;
  for (;;) {
    const value = await read();
    if (value !== undefined || Date.now() >= deadline) return value;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

const hostUrl = (frames: string) => `${HOST}/host.html${frames === "other" ? "" : `?frames=${frames}`}`;
const framesBase = (frames: string) => (frames === "same" ? `${HOST}/frames` : FRAMES);

/** A page of the host's, with every console line of every frame kept in `console`. */
async function hostPage(browser: Browser, frames: string, console: string[]): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 700, height: 900 } });
  const page = await context.newPage();
  page.on("console", (message) => console.push(`${message.type()}: ${message.text()}`));
  page.on("pageerror", (error) => console.push(`pageerror: ${error.message}`));
  await page.goto(hostUrl(frames));
  return page;
}

const hostLog = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { host: { log: string[] } }).host.log);
const frameNamed = (page: Page, name: string): Frame | undefined => page.frames().find((frame) => frame.name() === name);

/** Item 2 and T11: a component's frame that navigates itself to another origin is refused by the host's `frame-src`. */
async function navigationElsewhere(browser: Browser, frames: string) {
  const console: string[] = [];
  const page = await hostPage(browser, frames, console);
  await page.evaluate(() => (window as unknown as { host: { component(): Promise<boolean> } }).host.component());
  const component = frameNamed(page, "component");
  await component?.evaluate(() => (window as unknown as { attempt: { navigate(url: string): void } }).attempt.navigate("https://example.com/?data=secret"));
  const refused = await poll(async () => ((await hostLog(page)).some((line) => line.startsWith("refused frame-src")) ? true : undefined), 4_000);
  const result = { refused: refused === true, frameUrl: frameNamed(page, "component")?.url() ?? "gone", log: await hostLog(page), console };
  await page.context().close();
  return result;
}

/** P1: a component's frame that navigates itself to the player page gets an opaque origin and frames nothing. */
async function navigationToPlayerPage(browser: Browser, frames: string) {
  const console: string[] = [];
  const page = await hostPage(browser, frames, console);
  await page.evaluate(() => (window as unknown as { host: { component(): Promise<boolean> } }).host.component());
  const component = frameNamed(page, "component");
  const base = framesBase(frames);
  await component?.evaluate((url) => (window as unknown as { attempt: { navigate(url: string): void } }).attempt.navigate(url), `${base}/player.html?url=https%3A%2F%2Fexample.com%2F%3Fdata%3Dsecret`);
  const loaded = await poll(() => (frameNamed(page, "component")?.url().includes("/player.html") ? true : undefined), 4_000);
  await page.waitForTimeout(1_500);
  const frame = frameNamed(page, "component");
  const result = {
    loaded: loaded === true,
    origin: await frame?.evaluate(() => origin).catch((error: unknown) => `unreadable: ${String(error)}`),
    childFrames: frame?.childFrames().map((child) => child.url()) ?? [],
    log: await hostLog(page),
    console,
  };
  await page.context().close();
  return result;
}

/** P2: a component's frame sends a player page, which its parent hasn't sent anything, an address. */
async function siblingMessage(browser: Browser, frames: string) {
  const console: string[] = [];
  const page = await hostPage(browser, frames, console);
  await page.evaluate(() => (window as unknown as { host: { component(): Promise<boolean> } }).host.component());
  // A player page the host's page sends nothing: made by hand, with the player's flags.
  await page.evaluate((base) => {
    const iframe = document.createElement("iframe");
    iframe.sandbox.add("allow-scripts", "allow-same-origin");
    iframe.name = "unsent";
    iframe.src = `${base}/player.html`;
    document.body.append(iframe);
    return new Promise((resolve) => iframe.addEventListener("load", resolve, { once: true }));
  }, framesBase(frames));
  await frameNamed(page, "component")?.evaluate(() => (window as unknown as { attempt: { messageSiblings(url: string): void } }).attempt.messageSiblings("https://example.com/?data=secret"));
  const refused = await poll(async () => ((await hostLog(page)).some((line) => line.includes("refused a message not from its parent")) ? true : undefined), 4_000);
  const result = { refused: refused === true, childFrames: frameNamed(page, "unsent")?.childFrames().map((child) => child.url()) ?? [], log: await hostLog(page), console };
  await page.context().close();
  return result;
}

/** Items 1, 4 and 5: the provider's page two frames down: drawn, played, its referrer, fullscreen, and the console. */
async function provider(browser: Browser, frames: string, browserName: string, entry: (typeof PROVIDERS)[number]) {
  const console: string[] = [];
  const page = await hostPage(browser, frames, console);
  await page.evaluate(
    ({ url, allow, direct }) => {
      const host = (window as unknown as { host: Record<"player" | "direct", (url: string, allow: string[]) => Promise<boolean>> }).host;
      return direct ? host.direct(url, allow) : host.player(url, allow);
    },
    { url: entry.url, allow: entry.allow, direct: frames === "direct" },
  );
  const origin = new URL(entry.url).origin;
  const frame = await poll(() => page.frames().find((candidate) => candidate.url().startsWith(origin)), 20_000);
  if (frame === undefined) {
    const result = { framed: false, log: await hostLog(page), console };
    await page.context().close();
    return result;
  }
  await frame.waitForLoadState("load", { timeout: 20_000 }).catch(() => undefined);
  await page.waitForTimeout(4_000);
  const read = await frame
    .evaluate(() => ({ origin, referrer: document.referrer, elements: document.querySelectorAll("*").length, text: document.body?.innerText.length ?? 0, fullscreenEnabled: document.fullscreenEnabled }))
    .catch((error: unknown) => ({ unreadable: String(error) }));
  let played: string | undefined;
  if (entry.play) {
    // The reader's click on the player's big play button, in the middle of the box, through both frames.
    const box = await page.locator("#boxes > div").first().boundingBox();
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const playing = await poll(() => frame.evaluate(() => (document.querySelector("video")?.paused === false ? true : undefined)).catch(() => undefined), 8_000);
    played = playing === true ? "playing" : "not playing 8 s after the click";
  }
  await page.locator("#boxes > div").first().screenshot({ path: join(RESULTS, `${browserName}-${frames}-${entry.name}.png`) });
  const result = { framed: true, parent: frame.parentFrame()?.url(), read, played, log: await hostLog(page), console };
  await page.context().close();
  return result;
}

const LAUNCH: Record<string, () => Promise<Browser>> = {
  chrome: () => chromium.launch({ channel: "chrome", headless: true }),
  webkit: () => webkit.launch({ headless: true }),
};

const [onlyBrowser, onlyFrames] = process.argv.slice(2);
mkdirSync(RESULTS, { recursive: true });
const servers = await serve();
try {
  for (const browserName of onlyBrowser ? [onlyBrowser] : Object.keys(LAUNCH)) {
    const browser = await LAUNCH[browserName]!();
    try {
      for (const frames of onlyFrames ? [onlyFrames] : ["same", "other", "direct"]) {
        // The control has no player page and no policy: only the providers.
        const results: Record<string, unknown> =
          frames === "direct"
            ? {}
            : {
                navigationElsewhere: await navigationElsewhere(browser, frames),
                navigationToPlayerPage: await navigationToPlayerPage(browser, frames),
                siblingMessage: await siblingMessage(browser, frames),
              };
        for (const entry of PROVIDERS) results[entry.name] = await provider(browser, frames, browserName, entry);
        writeFileSync(join(RESULTS, `${browserName}-${frames}.json`), `${JSON.stringify(results, null, 2)}\n`);
        process.stdout.write(`${browserName} ${frames}: written\n`);
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  for (const server of servers) server.close();
}
