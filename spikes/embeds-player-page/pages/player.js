// The player page (the design's decision 2): frames the one address its parent sends, only from its parent, only once,
// as the host's page frames a provider's page today. It reads nothing from its own address.
const FLAGS = ["allow-scripts", "allow-same-origin", "allow-popups", "allow-popups-to-escape-sandbox", "allow-presentation"];
const FEATURES = new Set(["encrypted-media", "fullscreen", "picture-in-picture", "clipboard-write", "web-share", "accelerometer", "gyroscope"]);
let framed = false;

addEventListener("message", (event) => {
  if (framed) return;
  if (event.source !== window.parent) {
    window.parent.postMessage({ player: "refused a message not from its parent", data: event.data }, "*");
    return;
  }
  const { url, allow } = event.data ?? {};
  if (typeof url !== "string" || !/^https?:\/\//.test(url) || !Array.isArray(allow)) return;
  framed = true;
  const iframe = document.createElement("iframe");
  iframe.sandbox.add(...FLAGS.filter((flag) => iframe.sandbox.supports(flag)));
  iframe.setAttribute("allow", allow.filter((feature) => FEATURES.has(feature)).join("; "));
  iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  iframe.src = url;
  document.body.append(iframe);
  window.parent.postMessage({ player: "framed", url }, "*");
});
