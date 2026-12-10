// The frame the host's page makes for a provider's page in a use's box (docs/embeds.md, decision 3): the provider's own
// origin, and little else. It can't navigate the host's page, submit forms or open dialogs; it opens a window only on
// the reader's click in it ("Watch on YouTube"), and plays only when the reader presses its own button, since
// `autoplay` is never delegated.
import type { ProviderPage } from "./provider-page.ts";

/** The flags the frame gets, of those the browser knows: WebKit has no `allow-presentation`, and logs an error for it. */
export const PLAYER_SANDBOX = ["allow-scripts", "allow-same-origin", "allow-popups", "allow-popups-to-escape-sandbox", "allow-presentation"] as const;

/**
 * A frame of `page` for `document`, over the whole of the box it is put in, named `title` for assistive technology.
 *
 * @example
 * sizer.append(playerFrame(document, { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"] }, "Talk: CompMD in ten minutes"));
 */
export function playerFrame(document: Document, page: ProviderPage, title: string): HTMLIFrameElement {
  const iframe = document.createElement("iframe");
  iframe.sandbox.add(...PLAYER_SANDBOX.filter((flag) => iframe.sandbox.supports(flag)));
  iframe.setAttribute("allow", page.allow.join("; "));
  iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  iframe.title = title;
  iframe.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block;";
  iframe.src = page.url;
  return iframe;
}
