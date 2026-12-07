import { describe, expect, it } from "vitest";
import { CARD, cardHtml, SOCIAL_PREVIEW } from "./card.ts";

describe("cardHtml", () => {
  it("is the site's card by default: its size, its sheet inside, the site's address", () => {
    const html = cardHtml("<svg></svg>");
    expect(html).toContain(`width: ${String(CARD.width)}px; height: ${String(CARD.height)}px;`);
    expect(html).toContain("width: 1080px;\n    height: 510px;");
    expect(html).toContain('<div class="address">compmd.dev</div>');
  });

  it("draws the repository's social preview at GitHub's size, with the repository's address", () => {
    const html = cardHtml("<svg></svg>", SOCIAL_PREVIEW);
    expect(html).toContain("width: 1280px; height: 640px;");
    expect(html).toContain("width: 1160px;\n    height: 520px;");
    expect(html).toContain('<div class="address">github.com/comp-markdown/compmd</div>');
  });
});
