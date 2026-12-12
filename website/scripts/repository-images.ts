// The repository's own pictures (docs/promotion.md, step 1), made from the built site (`cargo make site` first) and
// committed in `branding/`: the README's picture, the landing page's hero (a document beside its page) once its
// sandbox has drawn it, light and dark; and the social preview GitHub shows for a link to the repository, the site's
// card at GitHub's size. `cargo make repository-images`; run again when the hero or the card changes.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { cardHtml, SOCIAL_PREVIEW } from "../build/card.ts";
import { serveFolder } from "../build/static.ts";

const REPO = join(import.meta.dirname, "../..");
const DIST = join(import.meta.dirname, "../dist");
const BRANDING = join(REPO, "branding");
const PORT = 4195;
/** The window the hero is shot in: wide enough for the text and the page side by side. */
const VIEWPORT = { width: 1280, height: 900 };
/** The page's own background kept around the hero, so its pages' corners and shadows aren't cut. */
const MARGIN = 24;

const serveDist = serveFolder("/", DIST);
const server = createServer((request, response) => {
  serveDist(request, response, () => {
    response.statusCode = 404;
    response.end();
  });
});
await new Promise<void>((resolve) => server.listen(PORT, resolve));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const scheme of ["light", "dark"] as const) {
    const page = await browser.newPage({ viewport: VIEWPORT, colorScheme: scheme, deviceScaleFactor: 2 });
    await page.goto(`http://localhost:${String(PORT)}/`);
    await page.locator(".hero-pair .proof.ready").waitFor();
    // A still picture can't be edited, so the hint saying to goes.
    await page.addStyleTag({ content: ".hero-pair .hint { visibility: hidden; }" });
    const box = await page.locator(".hero-pair").boundingBox();
    if (box === null) throw new Error("The landing page has no hero to shoot");
    const clip = { x: box.x - MARGIN, y: box.y - MARGIN, width: box.width + 2 * MARGIN, height: box.height + 2 * MARGIN };
    await page.screenshot({ path: join(BRANDING, `readme-${scheme}.png`), clip });
    await page.close();
  }
  const card = await browser.newPage({ viewport: SOCIAL_PREVIEW.size, colorScheme: "light" });
  await card.setContent(cardHtml(readFileSync(join(BRANDING, "compmd-light.svg"), "utf8"), SOCIAL_PREVIEW), { waitUntil: "load" });
  await card.screenshot({ path: join(BRANDING, "social-preview.png"), type: "png" });
} finally {
  await browser.close();
  server.close();
}
console.log("Made branding/readme-light.png, branding/readme-dark.png and branding/social-preview.png");
