## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-07T08:27:46Z · c1
  on the table minutes heading and the values look not-aligned, one in the center, and one on the right, and because we also do not show column borders, it looks weird. Propose improvement alternatives.
  - **claude:b9a31f8c** · 2026-12-07T08:29:07Z · c2
    I see it in a screenshot. data-table aligns every header at the start of its column (`th { text-align: start }`), but a number cell at the end (`td.compmd-number { text-align: end }`). With no column borders, *minutes* floats in the middle of a wide column while the numbers hug the right edge.

    Alternatives, each a change to the data-table pack (a new version, so the post shows it once that version is released):

    1. **A number column's header aligns with its numbers, at the end** (recommended). This is how spreadsheets and most data tables do it. The header goes over the numbers, the decimals stay lined up (the table already uses tabular figures), and the sort arrow sits beside the header. A one-rule change: the header of a column whose cells are numbers gets the same class as its cells.
    2. **Numbers at the start, like text.** Header and values line up with no border. Decimals no longer line up, which matters for amounts (12.5 over 108.25) more than for these times.
    3. **Keep the alignment, and draw light column rules**, so each column reads as a box and the right-aligned numbers clearly belong to their header. Busier, and the pack's look so far has been rules between rows only.
    4. **The table as wide as its content, not the column** (`width: auto`). Columns are narrow, so a header and its numbers are close whichever side they're on. It helps, but doesn't fix the mismatch, and a table of short columns looks lost in a wide page.

    My suggestion is 1, perhaps with 4 as an option a use can ask for later. Say which, and I'll make it a task for the data-table pack (0.2.0) with this post waiting on it.
    - **Hakan Serce** · 2026-12-07T08:35:00Z · c4
      3 and 4 together can do wonders. objections?
      - **claude:b9a31f8c** · 2026-12-07T08:35:16Z · c5
        No objections. With rules between columns, each header and its values sit in one visible box. With the table only as wide as its content, the gap between a header and right-aligned numbers stays small. Two details I'd settle in the task:

        - **Wide data:** `width: auto` still needs `max-width: 100%`, with the wrapper scrolling sideways, so a table with long text doesn't overflow the column. Grid.js's wrapper already scrolls.
        - **The number header:** I'd keep it where it is (at the start) unless you want 1 as well. With 3 and 4 it reads fine.

        I'll make it a data-table task (0.2.0): column rules from the text colour, as the row rules are; the table as wide as its content, at most the column. Tests in Chrome and WebKit. This post waits on its release.

## website/blog/posts/data-processing-with-compmd.comp.md:45 · round 1 · t2
> ## A table to sort and search, with data-table

- [x] **Hakan Serce** · 2026-12-07T08:32:07Z · c3
  For the data table and jq examples, replicate what I have done in blog.hakanserce.com jq post in compmd here. we don't need to repeat all examples, but a full table using data table, and a few jq examples from there would be nice. we can download earthquake data as json beforehand and include in the post folder.
  - **claude:b9a31f8c** · 2026-12-07T08:42:06Z · c6
    Done in c2cf0ea.

    - **Data:** the earthquakes of 1 January 2014 from USGS, saved next to the post as `data-processing-with-compmd/earthquakes.json`. It's the query from the jq post, which now returns 325 earthquakes (USGS has added some since 2017). The post shows the curl line.
    - **data-table:** place, magnitude and depth, picked by the expression from each feature's `properties` and `geometry`.
      - I showed the 57 of magnitude 2.5 and up rather than all 325: data-table has no paging, and 325 rows is about 13,000 px of page. Dropping the `.filter(...)` shows them all, if you'd rather.
      - A fourth column (`type`) didn't show. It's almost always "earthquake", so I left it out. I'll look into why with the data-table task.
    - **jq:** three queries from the post:
      - the first earthquake's mag, place, time and title (in place of the list of keys, which as one long line was fitted to unreadable text);
      - the five strongest by title (`raw`);
      - the ones over 4.5 as TSV with a header, as in the post.
    - **"Data from files"** now refers to the earthquakes file, and says when a `schema` is needed.
    - One place reads "D?r?b, Iran": the `?` marks are in USGS's own file, so I left them.

    `cargo make site` passes.

## website/blog/posts/data-processing-with-compmd.comp.md:8-9 · round 2 · t3
> Many documents carry a little data: a club's results, a reading list, what a trip cost and who owes what. In most
> writing tools that data is typed into a table by hand, and every total under it is worked out somewhere else and

- [x] **Hakan Serce** · 2026-12-07T09:03:31Z · c7
  "Often, documents carry some data as well" could be a better start.
  - **claude:b9a31f8c** · 2026-12-07T09:03:43Z · c8
    Changed: the post now starts "Often, documents carry some data as well: a club's results, …". It goes into the next round, with whatever else you note.

## website/blog/posts/data-processing-with-compmd.comp.md:47 · round 2 · t4
> Some data is there to be looked through: the results of a season, a list of books, the earthquakes of a day. 

- [x] **Hakan Serce** · 2026-12-07T09:06:30Z · c9
  "Sometimes all we need is a nice table to show the data in a sortable, searchable way. data-table provides just that"
  - **claude:b9a31f8c** · 2026-12-07T09:06:43Z · c10
    Changed: the section now opens with your two sentences, "Sometimes all we need is a nice table to show the data in a sortable, searchable way. `data-table` provides just that.", in place of the old two. How the sorting and the search work is said under the example ("Click *magnitude* …"). In the next round.

## website/blog/posts/data-processing-with-compmd.comp.md:61 · round 2 · t5
> ````compmd {render=both}

- [x] **Hakan Serce** · 2026-12-07T09:09:40Z · c11
  The table is too tall, I think we need to implement pagination into the data-table at this point
  - **claude:b9a31f8c** · 2026-12-07T09:13:23Z · c12
    Done, in data-table 0.2.0 (11cb7d7, CMD-620, a new round of CR-376), and the post uses it (2f18195).

    - **`perPage`:** ten rows a page by default; `perPage=0` shows every row. A table that fits on one page shows no page numbers.
    - **The pager:** under the table, page numbers with ‹ ›. It has no words, since Grid.js's summary and button labels are English only, the same reason the search box shows ⌕.
    - **On paper:** every row prints, from a plain table shown only in print, and the pager and search are left out.
    - **The post:** it now shows all 325 events, ten to a page, with the `type` column back now that the columns fit. "Type *explosion*" finds the one that wasn't an earthquake.
    - **Two things to know:**
      - The default changes for every existing use: a table of more than ten rows now pages.
      - The post shows pages only once 0.2.0 is released.
    - **Hakan Serce** · 2026-12-07T09:15:57Z · c13
      10 should be a parameter that author can choose, also the reader should be able to change that as well
      - **claude:b9a31f8c** · 2026-12-07T09:17:32Z · c15
        Both, in af21aec (CR-376, round 3).

        - **The author:** `perPage=25` (any number, or 0 for every row) was already a param in 11cb7d7; 10 is only its default. The post could set it; it keeps 10 for now.
        - **The reader:** a menu under the page numbers. It starts at the author's number and offers 10, 25, 50 and 100 when the table has more rows than that, then the row count, which shows every row. For the earthquakes: 10, 25, 50, 100, 325.
          - It shows numbers only, like the pages. A screen reader names it "Rows a page".
          - It's there only when the author's size pages the table. It isn't printed.
          - Choosing a size draws the table again, so a search typed in it starts over.
        - **Tests:** unit tests and a browser test in Chrome and WebKit choosing every row and back.
        - **Hakan Serce** · 2026-12-07T09:19:03Z · c17
          Hmm, this paging UX is probably too old at this point, what is the more modern version of this?
          - **claude:b9a31f8c** · 2026-12-07T09:19:22Z · c18
            Agreed, numbered pages feel dated for a table inside an article. The usual modern choices:

            1. **A scrolling table with a sticky header** (recommended). This is what Notion, Airtable, GitHub's file lists and most dashboards do.
               - The table is as tall as about ten rows. The rows scroll inside it, and the header stays on top while they scroll.
               - Search and sort cover every row, with nothing to turn. A small line under it can say how many rows match, as a number ("57 / 325").
               - The reader changes the height by dragging a handle at the bottom edge (`resize: vertical`), or with an expand button (⤢) that shows every row, and again to fold it back.
               - The author's param says how many rows tall it starts; say `height=10`, in rows, `0` for every row.
               - Paper prints every row, as now. Grid.js has this built in (`fixedHeader`, `height`), so it is less code than the pages.
            2. **"Show more"**: the first rows, then a button under the table that adds the next batch (`+25`). This suits lists read top to bottom. With search and sort it is less handy, since the match you want can sit below the fold.
            3. **A compact pager**: "‹ 1–10 of 325 ›" in one line, as Google Sheets or Gmail do. Still pages, just quieter.

            I'd do 1, with the drag handle and the expand button. It would replace the numbered pages and the rows-a-page menu, and `perPage` would become `height` (rows tall). Shall I?
            - **Hakan Serce** · 2026-12-07T09:20:42Z · c21
              1
              - **Hakan Serce** · 2026-12-07T09:28:45Z · c22
                scrolling the whole table while trying to read the blog doesn't work. I think we need show more or a scrollbar. Can you check how people show it in modern blogs.
                - **claude:b9a31f8c** · 2026-12-07T09:29:41Z · c23
                  Agreed. A box that scrolls inside a page that scrolls is a known trap. Baymard's testing found that inline scroll areas confuse readers and can trap them on touch screens. Accessibility writers single out nested scroll bars for keyboard, screen reader and magnifier users.

                  What data publishers do for a long table inside an article is "show more". Datawrapper, which many newsrooms use for embedded tables, shows the first rows and a "+ Show 28 more" button under them. Others collapse a long table to a few rows with a button that opens it to full height.

                  My proposal, replacing the scroll box I was building (nothing of it is committed):
                  - **Collapsed:** the first `visibleRows` rows (10 by default), in the page's own flow, with no inner scrollbar and no drag handle.
                  - **Under the table:** a button showing how many rows are hidden, "+ 315". It opens the table to every row, still in the page's flow, and the same button (−) folds it back. For a screen reader it is a disclosure button (`aria-expanded`).
                  - **Search and sort** still cover every row. A search shows its first matches and the count of the rest ("+ 47"), and nothing when all fit.
                  - **Paper:** every row prints.
                  - It's also the simplest version: every row is in the table, and the extra rows are only hidden.

                  I'd keep the button's text to numbers and signs (no "Show more" in English), like the search box's ⌕. Shall I go ahead?

                  Sources: [Baymard, inline scroll areas](https://baymard.com/blog/inline-scroll-areas), [nested scroll bars and accessibility](https://buttondown.com/access-ability/archive/nested-scroll-bars-are-the-one-of-the-biggest), [Datawrapper's "+ Show 28 more"](https://wordpress.org/support/?p=12680927), [Adrian Roselli, rows shown on request with aria-expanded](https://adrianroselli.com/2019/09/table-with-expando-rows.html), [a collapse-to-N-rows table pattern](https://sub-xaero.github.io/stimulus-library/docs/controllers/table/TableTruncateController).
                - **claude:b9a31f8c** · 2026-12-07T09:35:09Z · c24
                  Done, as you said: one click doesn't show everything. In 80ad755 (CR-376) and the post in 9c927f4.

                  - **At first:** the table shows its first `visibleRows` rows (10 by default), in the page's own flow, with no scroll box.
                  - **Each click:** the button under the table shows as many rows again. Its text says how many the next click adds, "+ 10", or fewer at the end ("+ 5").
                  - **At the end:** once every row shows, the button becomes "−" and folds the table back to its first rows.
                  - **Screen readers** hear "More rows" or "Fewer rows".
                  - **Search and sort** cover every row. A search shows its first matches, and the button shows the next ones.
                  - **Paper:** every row prints, without the button.
                  - **Param name:** it's `visibleRows`, not `height`, because CompMD reserves `height` for sizing the component's box.
                  - **Removed:** the pages, the rows-a-page menu and the separate print table are gone. The code is smaller than the paged version.
                  - **Tests:** 7 unit tests and 18 browser tests pass in Chrome and WebKit.
                  - **The post:** its text now says ten rows at a time. It shows this only once data-table 0.2.0 is released.

## website/blog/posts/data-processing-with-compmd.comp.md:140 · round 3 · t6
> ## Data from files

- [x] **Hakan Serce** · 2026-12-07T09:17:27Z · c14
  This section should go, we already used files above
  - **claude:b9a31f8c** · 2026-12-07T09:17:52Z · c16
    Removed (the section and its YAML). The earthquake examples show `md.data` reading a file already.

## website/blog/posts/data-processing-with-compmd.comp.md:142-144 · round 4 · t7
> Copy any of the examples above into the [playground](https://compmd.dev/playground/) and change the data: the page
> follows as you type. If there's a kind of data you'd like to show that these don't cover, tell me in the comments
> below, or in [an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

- [x] **Hakan Serce** · 2026-12-07T09:19:55Z · c19
  We can start with"as always feel free to copy the examples and try in the playground or your favorite editor, and let us know ..."
  - **claude:b9a31f8c** · 2026-12-07T09:20:09Z · c20
    Changed: the conclusion now starts "As always, feel free to copy the examples and try them in the playground or your favorite editor, and let us know what you think: …", the rest following on (data the examples don't cover, in the comments or a GitHub issue), in "us" as you wrote. In the next round.

## website/blog/posts/data-processing-with-compmd.comp.md:142-143 · round 5 · t8
> As always, feel free to copy the examples and try them in the [playground](https://compmd.dev/playground/) or your
> favorite editor, and let us know what you think: if there's a kind of data you'd like to show that these don't cover,

- [x] **Hakan Serce** · 2026-12-07T09:38:01Z · c25
  "your favorite editor using CompMD editor integrations (see Authors Guide ...)..."
  - **claude:b9a31f8c** · 2026-12-07T09:39:13Z · c26
    Changed (ef81a71): "…or in your favorite editor using CompMD's editor integrations (see the Author's Guide for VS Code, Neovim, Emacs and Helix), and let us know what you think: …", each editor linking to its chapter.
