## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-09T08:04:35Z · c1
  It should show PDF/Document icon, and optionally it should render the PDF in a box. The second, I want to hear your approach before go
  - **claude:b9a31f8c** · 2026-12-09T08:05:19Z · c2
    Agreed on the first: by default `embed-pdf` shows a card, as `embed-file` does, with a PDF icon (a page with its corner folded and "PDF" on it). It would show the fallback's text as the title, then `programme.pdf · PDF · 2 pages · 1.5 kB`, and an Open button that offers the reader the file (`context.open("src")`). On paper the card prints without its button.

    For the PDF drawn in a box, my proposal:

    - **A param picks it:** `display`, either `card` (the default) or `pages`.
    - **The box:** as wide as the column, as tall as the first page (at most 80% of the window's height), with a thin border. All the pages are stacked inside it and the reader scrolls through them, as in a browser's PDF viewer. It replaces the Previous/Next buttons this round has.
    - **Drawn as they come into view:** each page has its place and shape from the start, but pdf.js draws it only when it comes near the box's visible part. A 200-page PDF opens as fast as a 2-page one.
    - **A bar under the box:** "Page 3 of 12", updated as the reader scrolls, and the same Open button as the card.
    - **`page`** stays: the box opens scrolled to that page.
    - **On paper:** the page in view, without the bar. Printing every page of a long PDF would hold up the whole document's print.

    One cost to know about: the card needs pdf.js too (1.6 MB, 490 KB gzipped) to count the pages, since a pack is one file. If the card shouldn't load pdf.js, it can leave out the page count; then it's `embed-file` with a PDF icon, and the card alone could simply be `embed-file`.

    Questions:
    1. `display: card | pages`, card by default: is that the right name and the right default?
    2. The box: scroll through all the pages (above), or one page at a time with Previous/Next, as now?
    3. The card: count the pages (it loads pdf.js), or no page count?
    - **Hakan Serce** · 2026-12-09T08:13:00Z · c3
      we don't need to show the full pdf and all pages, we can show a scrollable preview, again with pdf.js probably, but a preview and download, expand, open buttons would be great
      - **claude:b9a31f8c** · 2026-12-09T08:13:41Z · c4
        Understood: no viewer for the whole PDF. One card, with a preview of the PDF and buttons. Here is what I'd build:

        - **The card's head:** the PDF icon, the fallback's text as the title, then `programme.pdf · PDF · 12 pages · 1.5 MB`.
        - **The preview under it:** a box about 320 px tall that scrolls inside, showing the PDF's first pages as pdf.js draws them, each as wide as the box. Pages are drawn only as they scroll near view.
        - **Its end:** the preview stops after the first 5 pages. A longer PDF ends with "7 more pages: open the PDF to see them".
        - **Expand:** the box grows in place, to the first page's full height, so a whole page shows at once. Collapse brings it back. A strict frame can't go full screen or cover the page (its sandbox has no `allow-fullscreen`), so the frame just gets taller.
        - **Open and Download:** this needs a decision, below.
        - **`page`:** goes away. The preview always starts at the first page.
        - **On paper:** the head and the first page, without the buttons or the scroll box.

        **Open and Download need the spec.** §7.4 gives a component one call, `open(param)`: "offers the reader the file … as the browser offers a download (to save it, or to show it in its own viewer)". The host decides which. Two buttons that do different things need a way to say which one the reader asked for, for example `open(param, "view")` (the browser's own viewer, in a new tab) and `open(param, "save")` (a download), with the default left as it is. That's a spec change (the text, the changelog, a conformance case, the sandbox and the renderer), so it needs your go.

        Questions:
        1. Open and Download: change the spec with `open(param, "view" | "save")` for two buttons, or keep one Open button with the spec as it is?
        2. The preview: the first 5 pages in a 320 px box, is that right?
        3. Expand: grow the box in place to a whole page's height, is that what you mean?
        - **Hakan Serce** · 2026-12-09T08:15:15Z · c5
          what I mean by open, the current link so that browser opens it, nothing more
          - **claude:b9a31f8c** · 2026-12-09T08:16:00Z · c6
            Got it: Open does what the fallback link does. The reader clicks, and the browser opens the PDF in its own viewer.

            A component in a strict frame can't do that on its own, and that's the snag:

            - **It has no link to click.** The frame has no navigation and no pop-ups (§15 rule 4), and it doesn't have the PDF's address, only the file.
            - **It has to ask the host,** with `open(param)`.
            - **The host decides between save and open.** Today the sandbox *downloads* a file from the document's folder, and opens a remote file as a link. So a button calling `open` gives a download for the demo's `./files/programme.pdf`, not the browser's viewer.

            So two buttons that do different things, Download (save) and Open (the browser's viewer), need the host to know which one the reader pressed. Two ways:

            - **A, a small spec change (my recommendation):** `open(param, how)`, where `how` is `"save"` or `"view"`. `"view"` makes the host open the file's address as the fallback link would; `"save"` downloads it. Without `how`, the host's choice, as now, so `embed-file` stays as it is. This means §7.4's text, the changelog, a conformance case, and the sandbox's `offerFile` and its tests. embed-pdf then has Download, Expand and Open.
            - **B, no spec change:** embed-pdf has Expand and one Open button. I'd change the sandbox so `open` always opens the file as a link would. A PDF then opens in the browser's viewer, which has its own download button. But `embed-file`'s Download would open a `.txt` or an image in the browser instead of saving it, so that button would become Open too.

            Which one: A (a spec change, with your go) or B?
            - **Hakan Serce** · 2026-12-09T08:17:08Z · c7
              go with A
              - **claude:b9a31f8c** · 2026-12-09T08:17:22Z · c8
                Going with A: `open(param, how)` in §7.4, the sandbox and the pack API, then embed-pdf as one card: head, a scrolling preview of the first 5 pages (about 320 px tall), and Download, Expand and Open. Expand grows the box in place to a whole page. Say if the preview or Expand should differ; I will open a new round when it is done.
                - **Hakan Serce** · 2026-12-09T08:18:29Z · c9
                  sounds good
                  - **claude:b9a31f8c** · 2026-12-09T08:31:02Z · c10
                    Done, in 2235db2 (round 2):

                    - **The spec, §7.4:** `open(param, how?: "save" | "view")`. `"view"` opens the document's own file in a new tab: its address when it is on the page's site, a blob URL for a file the host was given. `"save"` downloads it. A remote file goes through the `link` event either way, as now. Without `how`, the host's choice, as before. Changelog entry under Unreleased. There is no conformance case: those check what a processor outputs, and `open` is a runtime call, so the renderer's and the sandbox's tests cover it, in Chrome and WebKit.
                    - **The renderer, the sandbox and `@compmd/pack`:** `how` is carried from the component through the frame's message to the host's `OpenFile(url, name, how)` hook. An unknown value counts as none. `draw`'s context now gives `open`, so a drawn component can offer its file.
                    - **embed-pdf, one card:** the PDF icon, the fallback's text as the title, `programme.pdf · PDF · 2 pages · 1.5 kB`, then Expand, Open and Download. Under it, a 320 px preview that scrolls through the first 5 pages, each drawn as it comes into view. A longer PDF ends with "7 more pages: open the PDF to see them". Expand makes the box as tall as a whole page, and Collapse puts it back. The `page` param is gone. On paper: the head and the first page, without the buttons. The preview picture is retaken.
                    - **embed-file:** Download asks for `"save"`, so it keeps downloading whatever a host's default becomes.
                    - **Release:** CMD-652, "Release: CompMD 0.19.0", carries the API change. The packs' release (CMD-651) now depends on it.

                    Tests: render 774, pack 113, sandbox 117 plus 26 in the browser, embed-file 6 + 8, embed-pdf 10 + 14 (Chrome and WebKit). The page test checks that Open asks for the PDF's own address in a new tab and that Download saves `programme.pdf`.

## (the review) · round 2 · t2
- [x] **Hakan Serce** · 2026-12-09T08:53:41Z · c11
  expan/open/download could be just icons with hover text
  - **Hakan Serce** · 2026-12-09T08:55:19Z · c12
    expland doesn't seem to do much, can we do what we have done in the figure/diagram expand buttons?
    - **claude:b9a31f8c** · 2026-12-09T09:01:43Z · c16
      I tried the figure's Expand (the box's own control): it scales the card down and puts its button over the card, as you saw. My findings and a proposal are under c13.
  - **claude:b9a31f8c** · 2026-12-09T09:01:42Z · c15
    Done in 0c79ef2: Expand, Open and Download are icons, each named on hover (its `title`) and for a screen reader. Expand is discussed under c13.

## (the review) · round 2 · t3
- [x] **Hakan Serce** · 2026-12-09T08:59:52Z · c13
  probably not fully done, but what I am noticing with your changes is two issues: 1- now the heading text and icons are tiny, 2- expand buttons should stay next to other buttons but it hides/shows automatically on top of them
  - **claude:b9a31f8c** · 2026-12-09T09:01:41Z · c14
    Both are right. That was a try I backed out, and it's not in a commit. 0c79ef2 has the icons (c11): Expand, Open and Download as icons in the card's row, each named on hover and for a screen reader, shaded under the pointer.

    What I tried for c12: turning on the box's own Expand (`controls=expand`, as a figure has it) from the signature. It doesn't fit a component with its own buttons:

    - **Tiny text (your 1):** a box with controls zooms its drawing to fit. The card is laid out wider and scaled down.
    - **The button on top (your 2):** the renderer's toolbar shows and hides in the box's top corner, over the card. A component can't move it into its own row.
    - **Expanded, the card doesn't fill the window:** the renderer tells a component nothing when its box expands, so the preview stays 320 px tall with the window empty below it.

    So a figure-like Expand on the card's own button needs the contract. My proposal, a spec change:

    - **§7.4, `expand(on: boolean)`:** a component asks its box to show over the window, the same popover the box's Expand uses, or to go back. Close, Escape and the back gesture still put it back, as for a figure.
    - **The component is told:** an update with `expanded` in its context, true or false, and while expanded its box has the window's size (no zoom scaling). A component lays out for the window: embed-pdf's preview fills the window's height, its pages drawn at the window's width.
    - **embed-pdf:** its Expand icon calls `expand(true)` and becomes Collapse. Nothing overlays its buttons.
    - **The work:** the spec text, the changelog, the renderer's window overlay for a component-led expand, the sandbox's message, `@compmd/pack`'s `draw` context, tests in Chrome and WebKit. It joins the CompMD 0.19.0 release (CMD-652).

    Until you decide, Expand grows the preview in place to a whole page, as an icon.

    Go with the spec change?
    - **Hakan Serce** · 2026-12-09T09:04:02Z · c17
      go
      - **claude:b9a31f8c** · 2026-12-09T09:04:10Z · c18
        Going ahead: `expand(on)` and `expanded` in §7.4, the renderer, the sandbox and `@compmd/pack`, then embed-pdf's Expand filling the window. I will open a new round when it is done.
