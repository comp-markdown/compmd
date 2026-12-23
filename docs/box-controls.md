# Controls on a box: zoom, pan and expand

**Status: approved (2026-12-05, CMD-567, CR-334).** How a reader zooms into, pans across and expands a drawing too large or too
detailed for its column: a Mermaid flowchart, a Graphviz graph, a screenshot. Asked by the maintainer from CMD-363,
which keeps a diagram at its natural size and lets its box scroll: the controls are the box's, decorated on top of
what it holds, not a param of one pack's component. Nothing here is built until it is reviewed.

**Terms.** A use's **box** is its outer box (spec §9.2). A **drawing** is what the box holds: what a component draws,
in a frame or in the page, an image, or a box's blocks. Its **natural size** is the one CMD-363 keeps (spec terms of
[sizing a component](sizing-components.md)). The **view** is the part of the drawing the box shows: all of it, scaled
to fit, or a part of it at a larger scale. A **control** is a button on the box that changes the view; the **toolbar**
holds them.

## Decisions

1. **One common param, `controls`** (spec §9.2), on any block's box: a flag, `true` or `false`, or a list of the
   controls, `controls="zoom expand"`. Two controls:
   - **`zoom`**: *Zoom in*, *Zoom out* and *Fit*, and panning a view larger than the box by scrolling it (decision 4).
     Panning comes with zooming: there is nothing to pan in a view that fits.
   - **`expand`**: *Expand* shows the box over the whole window, and *Close* (or Escape) puts it back (decision 5).

   `controls` is both; `controls=false` is none. A bare value only, as `render` is (spec §7.7): what a reader can do
   with a drawing is decided as the document is written, so `controls=(…)` is F009, and so is a name that isn't a
   control. No breakpoint, as `scroll` has none. On an inline box, which has no corner to put a toolbar in, it is W130
   (new) and ignored; `display=contents` has no box, and is W120 as for any common param.

2. **Its default: on for a rendered code block, off for every other box.** A rendered block (spec §7.7) is a diagram
   or a drawing of code: it gets `controls` unless it says `controls=false`. Any other box, a host-language component's
   included, gets none unless it asks. A `render=source` block draws nothing, so it has none; a `render=both` block's
   controls are its drawing's, not its code's.

3. **Images: an image box has them, and `figure` gives them** (changed by the maintainer, 2026-12-06): an image box
   (spec §9.2, a `box` around one lone image) has both controls unless it says `controls=false`, as a rendered code
   block does, its default written into the expanded tree. A plain Markdown image has no box, so no controls. `figure`,
   whose box holds a caption too and so isn't an image box, gets them from its fence, as a fence gives any box default
   (spec §7, *The component's box*), and a use turns them off with `controls=false`. Its buttons are named for the
   image's alt text.

4. **Zoom scales the drawing in the box, and the box scrolls it.** Where the view starts is the document's: a second
   common param, `zoom=fit | natural` (decided in CR-334), `fit` by default (CMD-619: before, `natural`), the whole
   drawing scaled down to the box's width, `natural` the box as it shows without controls (CMD-363: at its natural
   size, the box scrolling a drawing wider than it). A bare value, no breakpoint; on a box without the `zoom` control it means nothing (W131, new). *Fit*
   scales it down to the box's
   width, *Zoom in* and *Zoom out* by steps of 1.25, from fitting to 4 times the natural size. The box scrolls a view
   larger than it, so a reader pans it as they scroll anything: a trackpad, a wheel, a finger, the scroll bars, or the
   arrow keys once the box has focus. A framed drawing is scaled from outside its frame (a CSS transform on the frame),
   so the frame is told nothing and the protocol doesn't change for zooming; vector drawings stay sharp. The view's
   scale is on the inside as `--compmd-view-scale`: the frame cancels the inside's CSS `zoom` with it (a browser
   zooms a frame's document with its element, and WebKit narrows its viewport) and is scaled by `transform` instead.
   The frame takes its pixel size from the page's observer of its sizer, which never sees the size the inside has for
   a moment while the controls measure it. The view keeps what it can scroll during that moment (CMD-849), so a scroll
   under way goes on: WebKit ends one when the view is clamped or its scroll is written. On paper, where no observer and no script runs, CSS alone fits it (CMD-602):
   the sizer is a size container, the frame laid out at the drawing's natural width and scaled down to the sizer's
   (`min(1, 100cqi / natural width)`, as `transform` scales it on screen), and the sizer as tall as the drawing scaled.
   - **Dragging pans with the hand tool** (proposed in CR-334): a toggle beside the zoom buttons, as drawing tools have
     it. Off, the drawing is itself (its links, tooltips and inputs work) and the view pans by scrolling. On
     (`aria-pressed`), a transparent layer the host owns covers the drawing, the pointer is a grab hand, and dragging
     pans it, a framed drawing too: over a frame, a drag would otherwise go to the frame's document, which the host
     page can't see. Pressing it again, Escape or *Fit* turns it off. It comes with `zoom`, no control of its own. On
     touch a finger already scrolls the view. A trackpad's pinch over a frame stays the frame's; the buttons and `+`,
     `-` and `0` zoom.

5. **Expand shows the box in the browser's top layer, not the operating system's full screen.** *Expand* makes the box
   a popover (`popover`, `showPopover()`), which the browser draws over the whole page, the window's size, without
   moving it in the document: a frame in it isn't reloaded, and a box inside a size container (every page is one, for
   breakpoints) isn't held to that container, as a `position: fixed` box would be. The Fullscreen API isn't used: Safari
   on iPhone has none for anything but video. Expanded, the drawing fits the window, the zoom controls work as in the
   page, and *Close*, Escape or the browser's back gesture puts it back where it was, focus on *Expand*.

6. **The toolbar sits in the box's top end corner, over the drawing**, small icon buttons with their names as labels,
   shown while the pointer is over the box or focus is in it, and always on a device without hover. It is part of the
   box, not the drawing: a framed drawing's frame never sees it. It stays above the drawing whatever the drawing's
   own layers are (an editor's canvas): the view is a stacking context of its own (CMD-812, 2026-12-20), with the
   toolbar and the hand tool's layer beside it. Its look comes from the visual tokens (spec §9.4):
   the surface, a subtle border and the accent for focus, as custom properties a host style sets
   (`--compmd-control-background`, `--compmd-control-color`, `--compmd-control-border`), so each of the Developer
   Tools' host styles gives it its own look.

7. **Keyboard and screen readers.** The toolbar is a `toolbar` of buttons, each named for what it does and what it
   does it to, from the drawing's text alternative: *Zoom in on* "Draft, then review". Tab reaches it once, arrow keys
   move along it. A box whose view is larger than it is focusable and scrolls by the arrow keys, and `+`, `-` and `0`
   zoom in, out and to fit while it has focus. The view's scale is announced after each zoom (a polite live region:
   "150%"). An expanded box traps focus in itself until it closes.

8. **Scrolling in the box and the page.** A box scrolls its view and, at the view's edge, the page, as nested scroll
   areas do (CSS's default overscroll chaining), so a reader reading down the page isn't caught by a zoomed diagram.
   An expanded box doesn't chain: `overscroll-behavior: contain`, the page behind it stays where it was.

9. **What else shows.**
   - **On paper** (spec §14) the controls never print, and the drawing prints as it would without them: fitted to
     the page's column, never a zoomed view, whatever the reader last did.
   - **A renderer without scripts** (a static page, a feed, an e-mail) shows the box as it would without controls:
     the drawing at its natural size, scrolling, or fitted, as CMD-363 has it. The controls are an enhancement a page's
     script adds; nothing depends on them.
   - **In plain Markdown** the param is in the info string or the param list, as `render` is, and shows nothing.
   - **A processor** keeps `controls` in the expanded tree as a box param, with a rendered block's default written in
     (`controls: ["zoom", "expand"]`), so a renderer needn't know the defaults.

## The spec's change

- §9.2, a row: `controls` | a flag, `true` or `false`, or a list of `zoom` and `expand`; no breakpoint | `controls="expand"`.
  And a bullet: *"**`controls`** puts buttons on the box that change how a reader sees what it holds: `zoom`, to scale
  it and scroll across it, and `expand`, to show it over the whole window and back. A bare value only (F009 for an
  expression or another name); W130 on an inline box. They are a renderer's, for a reader with a script: they never
  print, and a renderer without scripts shows the box as it would without them. A rendered code block has both unless
  it says `controls=false` (section 7.7); any other box has none unless it asks."*
- §7.7, *What shows*: a rendered block's default `controls`.
- §14: controls don't print.
- §12.3: the expanded tree writes `controls` as a list, the default included.
- §10.2: W130, *`controls` on an inline box*; W131, *`zoom` on a box without the `zoom` control*.
- §9.2, a second row: `zoom` | `natural` or `fit`; no breakpoint | `zoom=fit`.
- The changelog's entry, *Controls on a box (§7.7, §9.2, §12.3, §14)*: not breaking, since a renderer that ignores the
  param shows what it showed.
- Conformance: `validate/controls-F009` (an expression, an unknown name, a breakpoint), `validate/controls-inline-W130`,
  `validate/zoom-W131`, `expand/controls` (a rendered block's default written in, `controls=false` kept, a list, a `figure` whose fence gives
  them).

## Settled in the review (CR-334)

1. Where the view starts is the document's: `zoom=natural | fit` (decision 4).
2. The hand tool pans by dragging, off until a reader turns it on (decision 4).
3. `figure`'s fence gives both controls (decision 3), and `controls` on an inline box is W130 (decision 1), as
   proposed.

## The tasks that build it, once agreed

1. The spec's change, its changelog entry and conformance cases, and the processor (`controls` read, checked, its
   default written into the tree).
2. The renderer: the toolbar, zoom and scroll, expand in the top layer, print, the tokens; tests in Chrome and WebKit.
3. The sandbox: a framed drawing zoomed from outside its frame, and its natural width reported so its frame can be wider
   than its box (with CMD-363).
4. CMD-363: `fitBox` keeping a drawing's natural size, which the zoom starts from.
5. `figure`'s fence, the Developer Tools' host styles for the controls, and the guides (the Author's Guide's chapters
   on code blocks a pack draws and on boxes).
