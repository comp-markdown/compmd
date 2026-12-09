## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-01T17:26:52Z · c1
  Font size seems too large, should use the same style as the others (not duplicating the same, but actually using the same) so we don't have these kinds of issues moving forward.
  - **claude:b9a31f8c** · 2026-12-01T17:30:34Z · c2
    Done in cb4a139. The page now uses the site's own styles rather than its own copy.

    - **Stylesheets:** it loads the guides' and the blog's: `base.css` and `spec.css`, no longer `site.css`, whose `h1` is the landing page's at up to 5 rem.
    - **Markup:** it is the guides' shelf, `main.wrap.reading.shelf > .text > article.spec`. So the title, headings, text size, code block and table come from `.spec`, and the cards are the shelf's own `.shelf .spec > ul > li`.
    - **The page's own styles:** the list has none left. The pack page keeps four rules nothing shared covers: a pack's long name breaking on a phone, the grey facts line, the demo's box, and the README's headings set under the page's.
    - **What went into `spec.css`, as shared rules:**
      - a card's picture or its words (`.shelf .spec > ul > li > :is(img, .no-picture)`);
      - a variant for cards with pictures, which keep their size when a category has one pack (`ul.pictured`, `auto-fill`);
      - a search field in the text.

      The guides' shelf is unchanged.
    - **Small changes:** the version moved from beside the title into the facts line, and "Try it in the playground" is a plain link, as the guides' links are.
    - **A new test** checks the page is built of the shelf's classes, so its look can't drift from the guides' again. The other five tests pass with the new markup.
    - **Checked:** I looked at screenshots of the list and a pack's page.
  - **claude:b9a31f8c** · 2026-12-01T17:37:55Z · c3
    Also checked: `cargo make site` passes with these changes, the site check included.

## (the review) · round 2 · t2
- [x] **Hakan Serce** · 2026-12-01T19:03:39Z · c4
  Font is good now, then every tab on the website is slightly diffrent laid out  which doesn't look professional. Spec and guides are similar, but then title moves a bit higher on others, and then blog has a different centering and content widht, etc. How can we make all of these look more or less the same to the eye. Tell me before making any changes here.
  - **claude:b9a31f8c** · 2026-12-01T19:11:57Z · c5
    I measured the built site at 1440 px (the title's top, where the text column starts, its width, the body's size). Here is where each section differs, and a proposal. **Nothing is changed yet.**

    | Page | Title's top | Text column starts at, width | Body text |
    |---|---|---|---|
    | Spec, a guide's chapter | 141 px | 370 px, 749 px (contents on the left, *On this page* on the right) | 16.3 px |
    | Guides (the shelf) | 141 px | 208 px, 1024 px | 16.3 px |
    | Components | 97 px | 208 px, 1024 px | 16.3 px |
    | Blog, a post | 97 px | 336 px, 768 px | **15 px** |

    Why they differ:
    1. **The title's height:** Spec and Guides have a status bar under the header ("CompMD Author's Guide. Written for the packages at 0.15.0…"); Blog and Components don't. That shifts everything 44 px.
    2. **The column:** three widths and three left edges. The guides' shelf and Components use the wide 64 rem shelf; the blog is centred at 48 rem; Spec and the chapters put the column between the two side lists.
    3. **The text size:** the blog's body is 15 px, the others' 16.3 px.

    **Proposal: one reading page, a component every section uses, not a copy of its rules.**
    - **`ReadingPage.svelte`** in `website/src/`: the header, a status bar, the text column, the side lists when a page has them, and the footer. Spec, the guides, the blog and Components render through it. Its rules live in one stylesheet, and the sections' own rules for the frame go away.
    - **A status bar on every section,** one line saying what it is: Blog "The CompMD blog. Every post is a CompMD document. Feed", Components "Packs from the pack index, at index.compmd.dev". So every title sits at the same height.
    - **One column, the same everywhere:** 48 rem, centred in the window. On Spec and the chapters, the contents sit in the left margin and *On this page* in the right, beside the column rather than pushing it. So the text starts at the same x on every page (336 px at this width). Below 1200 px the side lists fold as they do now.
    - **Cards in the column too:** the guides' two books and the packs in the same 48 rem column (two cards a row), not a wider 64 rem band.
    - **One body size,** `.spec`'s, the blog's included.
    - **Left as they are:** the landing page, a hero page with its own big title, and the playground, an app filling the window.

    It touches the spec page's, the guides', the blog's and Components' templates, `spec.css`, and the site's checks: a new check that these pages' title and column are at the same place. I would do it as a task of its own, after this review, rather than in CMD-12. **Go with this, or change any of it?**
    - **Hakan Serce** · 2026-12-01T20:01:50Z · c6
      go
      - **claude:b9a31f8c** · 2026-12-01T20:02:37Z · c7
        Thanks. It is CMD-520, *Website: one reading page for every section*, in this sprint, after this review (it depends on CMD-12). I build it next, once CMD-518 reaches a stopping point.
