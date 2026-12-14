// What the site check answers a request to another origin with (CMD-721): every request outside the site is answered
// by the check itself, empty, so the check never depends on a service of its own (an embed's provider, the blog's
// comments, a font) being up, quick or quiet. A live embed streams video and beacons, so the page's network often never
// went quiet, and its provider's own console errors failed the check.

/** The answer the check fulfills such a request with. */
export interface OutsideAnswer {
  status: number;
  contentType?: string;
  body: string;
}

/**
 * The empty answer to a request of `resourceType` (Playwright's: `document`, `script`, …): an empty page for a frame,
 * an empty script or stylesheet, and no content for anything else.
 */
export function outsideAnswer(resourceType: string): OutsideAnswer {
  switch (resourceType) {
    case "document":
      return { status: 200, contentType: "text/html", body: "<!doctype html>" };
    case "script":
      return { status: 200, contentType: "text/javascript", body: "" };
    case "stylesheet":
      return { status: 200, contentType: "text/css", body: "" };
    default:
      return { status: 204, body: "" };
  }
}
