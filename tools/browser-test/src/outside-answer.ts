// What a browser test answers a request to another origin with: empty, so a test never depends on a service of its own
// (an embed's provider, a blog's comments, a font) being up, quick or quiet. A live embed streams video and beacons, so
// its page's network often never goes quiet, and its provider's own console errors fail the test (CMD-721, CMD-726).

/** The answer a test fulfills such a request with. */
export interface OutsideAnswer {
  status: number;
  contentType?: string;
  body: string;
}

/**
 * The empty answer to a request of `resourceType` (Playwright's: `document`, `script`, …): an empty page for a frame,
 * an empty script or style sheet, and no content for anything else.
 *
 * @example
 * await context.route((url) => url.origin !== site, (route) => route.fulfill(outsideAnswer(route.request().resourceType())));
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
