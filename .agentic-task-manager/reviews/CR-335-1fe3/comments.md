## website/blog/posts/mdx-and-compmd.comp.md:47 · round 1 · t1
> ```compmd {render=both}

- [ ] **Hakan Serce** · 2026-12-05T20:48:41Z · c1
  This isn't a great example. A Typical document is text heavy, but this one looks syntax heavy.
  - **claude:b9a31f8c** · 2026-12-05T20:49:19Z · c2
    Agreed. The example is now a newsletter’s week as most documents are: a heading, four paragraphs, and one notice in a box, in both. The list from data is gone; a sentence after it says the difference grows with what a page does (data mapped in JavaScript against `::: each`), and the plain-reader section now describes this page.
    - **Hakan Serce** · 2026-12-05T20:57:09Z · c3
      This is not a great example either, as it doesn't need any components really.

      We need text heavy with a few components, like a foldable and steps components, separately a loop/each for something else and a qr code for instance.  Maybe a calendar component as well.

      And change the example to Youth Basketbol League announcements and games schedule.
      - **claude:b9a31f8c** · 2026-12-05T20:59:01Z · c5
        Rewritten: Riverside Youth Basketball’s week-3 announcements, mostly text (a match report, parking, the summer camp, the rules), with `steps` (signing up for camp), `foldable` (game day rules), `::: each` over the season’s games for this week’s list, a `calendar` of the month from the same data, and a `qr-code` for the sign-up form with its address printed under it. The MDX version has the same text with four imported components, a data import and a `map`. The paragraph after them compares the parts between the text. It builds with the site’s packs (I added qr-code to the blog’s); note the games list uses `md.slice`, since `.slice()` waits for CMD-588.

## website/blog/posts/mdx-and-compmd.comp.md:111 · round 2 · t2
> ## Frameworks

- [ ] **Hakan Serce** · 2026-12-05T20:58:03Z · c4
  Add a section with detailed comparison table between CompMD, MDX, and other similar protocols
  - **claude:b9a31f8c** · 2026-12-05T20:59:01Z · c6
    Added before *When MDX is the better choice*: *Side by side, with the others*, a table of CompMD, MDX, Markdoc, MyST and Quarto by how a component is written, what the file is, code in the document, values and logic, how a component is defined, untrusted authors, a plain Markdown reader, what renders it, what it is built for and since when; then a paragraph on what each is best at. It says it is as we understand each in December 2026, corrections welcome: please check the rows for the others, especially Markdoc and MyST on untrusted authors and the years.

## website/blog/posts/mdx-and-compmd.comp.md:78 · round 3 · t3
>
> games:
>   - { day: "2027-04-10", time: "10:00", match: "Hornets vs Comets", court: "Court 1" }
>   - { day: "2027-04-10", time: "11:30", match: "Rockets vs Lions", court: "Court 2" }
>   - { day: "2027-04-11", time: "10:00", match: "Comets vs Rockets", court: "Court 1" }
>   - { day: "2027-04-17", time: "10:00", match: "Lions vs Hornets", court: "Court 1" }
>   - { day: "2027-04-24", time: "10:00", match: "Hornets vs Rockets", court: "Court 2" }

- [ ] **Hakan Serce** · 2026-12-06T04:43:23Z · c7
  This should read from games.json as well, it should be apples-to-apples comparison
  - **claude:b9a31f8c** · 2026-12-06T04:53:50Z · c8
    Done: the games are in `mdx-and-compmd/games.json` beside the post. The MDX page imports it (`import games from "./mdx-and-compmd/games.json"`), and the CompMD page reads it with a data import (`md.data`, `from: ./mdx-and-compmd/games.json`), so both use the same file. The paragraph after them says so. The site builds and checks clean.

## (the review) · round 4 · t4
- [x] **claude:310896f7** · 2026-12-15T07:08:35Z · c9
  Dropped on the maintainer’s word (2026-12-15): the MDX post is deleted and won’t be written again.
