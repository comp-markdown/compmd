// The host's page: makes a component's frame as the sandbox does, and a player page as the design's decisions 1 to 3
// say, sending it the provider's address only after the load it started. `run.ts` drives it through `window.host`.
const FRAMES = new URLSearchParams(location.search).get("frames") === "same" ? `${location.origin}/frames` : "http://localhost:4812";
const PLAYER_SANDBOX = ["allow-scripts", "allow-same-origin", "allow-popups", "allow-popups-to-escape-sandbox", "allow-presentation"];

const log = [];
addEventListener("securitypolicyviolation", (event) => log.push(`refused ${event.effectiveDirective} ${event.blockedURI}`));
addEventListener("message", (event) => log.push(`message ${JSON.stringify(event.data)}`));

/** A box of the page's, 640 by 360. */
function box() {
  const element = document.createElement("div");
  element.style.cssText = "position: relative; width: 640px; height: 360px; margin: 8px; outline: 1px solid #888";
  document.getElementById("boxes").append(element);
  return element;
}

const frameStyle = "position: absolute; inset: 0; width: 100%; height: 100%; border: 0";

window.host = {
  log,
  /** A component's frame, `sandbox="allow-scripts"`, as the sandbox makes it. */
  component() {
    const iframe = document.createElement("iframe");
    iframe.sandbox.add("allow-scripts");
    iframe.style.cssText = frameStyle;
    iframe.name = "component";
    iframe.src = `${FRAMES}/component.html`;
    box().append(iframe);
    return new Promise((resolve) => iframe.addEventListener("load", () => resolve(true), { once: true }));
  },
  /** The control, as the host's page does today: the provider's page framed by the host's page itself. */
  direct(url, allow) {
    const iframe = document.createElement("iframe");
    iframe.sandbox.add(...PLAYER_SANDBOX.filter((flag) => iframe.sandbox.supports(flag)));
    iframe.setAttribute("allow", allow.join("; "));
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.style.cssText = frameStyle;
    iframe.src = url;
    box().append(iframe);
    return Promise.resolve(true);
  },
  /** A player page with the player's flags and `allow`, sent `{ url, allow }` once the load it started is done. */
  player(url, allow) {
    const iframe = document.createElement("iframe");
    iframe.sandbox.add(...PLAYER_SANDBOX.filter((flag) => iframe.sandbox.supports(flag)));
    iframe.setAttribute("allow", allow.join("; "));
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.style.cssText = frameStyle;
    iframe.name = "player";
    iframe.src = `${FRAMES}/player.html`;
    box().append(iframe);
    return new Promise((resolve) => {
      iframe.addEventListener(
        "load",
        () => {
          iframe.contentWindow.postMessage({ url, allow }, new URL(FRAMES).origin);
          resolve(true);
        },
        { once: true },
      );
    });
  },
};
