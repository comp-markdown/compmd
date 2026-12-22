// The player page of embeds on the address the plugin serves it on over http (docs/embeds-under-the-host-policy.md,
// *YouTube in a desktop app on WebKit*): whether it loads in the app's page, under the app's own policy, and runs.

/** How long the player page has to say it listens, in ms. */
const WAIT_MS = 10_000;

/** What the plugin gave the page: the bundle's origin, and the player page's own where the bundle isn't on http. */
export const given = (): { origin?: string; player?: string } => (globalThis as { __COMPMD__?: { origin?: string; player?: string } }).__COMPMD__ ?? {};

/** Whether the player page of `frames`, the bundle's frames, says it listens when `origin`'s is framed. */
export async function playerListens(origin: string, frames: string): Promise<boolean> {
  const frame = document.createElement("iframe");
  frame.src = new URL(`${frames}player.html`, origin).href;
  const listens = new Promise<boolean>((resolve) => {
    window.addEventListener("message", ({ source, data }: MessageEvent<{ compmd?: unknown } | null>) => {
      if (source === frame.contentWindow && data?.compmd === "player-ready") resolve(true);
    });
    setTimeout(resolve, WAIT_MS, false);
  });
  document.body.append(frame);
  const answer = await listens;
  frame.remove();
  return answer;
}
