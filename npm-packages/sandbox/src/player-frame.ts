// The frames between the host's page and a provider's page in a use's box (docs/embeds.md, decision 3;
// docs/embeds-under-the-host-policy.md): the host's page frames the player page, `player.html`, served with the frames,
// so its `frame-src` stays the frames' origin, and sends it the page its checks passed; the player page frames that
// page. Both frames have the player's flags and features, since a frame inside a frame gets at most what its parent has:
// the provider's own origin, and little else. It can't navigate the host's page, submit forms or open dialogs; it opens
// a window only on the reader's click in it ("Watch on YouTube"), and plays only when the reader presses its own button,
// since `autoplay` is never delegated.
import type { PlayerMessage } from "./player/player-message.ts";
import { answerWhenReady } from "./player/answer-when-ready.ts";
import type { ProviderPage } from "./provider-page.ts";

/** The flags the frames get, of those the browser knows: WebKit has no `allow-presentation`, and logs an error for it. */
export const PLAYER_SANDBOX = ["allow-scripts", "allow-same-origin", "allow-popups", "allow-popups-to-escape-sandbox", "allow-presentation"] as const;

/** A frame with the player's flags and `allow`, over the whole of the box it is put in, named `title`. */
function playerFlagsFrame(document: Document, allow: readonly string[], title: string): HTMLIFrameElement {
  const iframe = document.createElement("iframe");
  iframe.sandbox.add(...PLAYER_SANDBOX.filter((flag) => iframe.sandbox.supports(flag)));
  iframe.setAttribute("allow", allow.join("; "));
  iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  iframe.title = title;
  iframe.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block;";
  return iframe;
}

/**
 * The host's page's frame for `page`: the player page at `player` (the frames' `player.html`), which is sent `page` and
 * `title` once it says it listens (`PLAYER_READY`), and frames it. Only this frame's word is answered, once.
 *
 * @example
 * sizer.append(playerFrame(document, { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"] }, "Talk: CompMD in ten minutes", "https://frames.example/compmd/frames/player.html"));
 */
export function playerFrame(document: Document, page: ProviderPage, title: string, player: string): HTMLIFrameElement {
  const iframe = playerFlagsFrame(document, page.allow, title);
  const message: PlayerMessage = { url: page.url, allow: page.allow, title };
  // A frames' origin on a scheme of the host's own (`app://localhost`) is opaque to `URL`, and `postMessage` takes no
  // `"null"`: then the message goes to whatever the frame holds, which is the player page that just asked for it.
  const origin = new URL(player).origin;
  if (document.defaultView) answerWhenReady(document.defaultView, iframe, message, origin === "null" ? "*" : origin);
  iframe.src = player;
  return iframe;
}
/**
 * The player page's frame of the provider's `page`, named `title`.
 *
 * @example
 * document.body.append(providerFrame(document, { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"] }, "Talk: CompMD in ten minutes"));
 */
export function providerFrame(document: Document, page: ProviderPage, title: string): HTMLIFrameElement {
  const iframe = playerFlagsFrame(document, page.allow, title);
  iframe.src = page.url;
  return iframe;
}
