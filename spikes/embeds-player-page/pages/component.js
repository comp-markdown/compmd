// What a component's code could try, run by `run.ts` through `frame.evaluate`: navigate its own frame (T11, P1), or send
// a player page an address (P2).
window.attempt = {
  /** Navigates this frame to `url`, carrying data in it. */
  navigate(url) {
    location.href = url;
  },
  /** Sends every other frame of the page `{ url, allow }`, as the host's page would a player page. */
  messageSiblings(url) {
    for (let i = 0; i < window.parent.frames.length; i++) {
      if (window.parent.frames[i] !== window) window.parent.frames[i].postMessage({ url, allow: [] }, "*");
    }
  },
};
