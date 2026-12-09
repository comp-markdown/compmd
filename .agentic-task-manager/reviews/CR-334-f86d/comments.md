## docs/box-controls.md:101-102 · round 1 · t1
> 1. **Where the view starts with `zoom`**: as CMD-363 leaves it (natural size, the box scrolling), as proposed, or
>    fitted to the box, so a reader sees the whole diagram first, small, and zooms in?

- [x] **Hakan Serce** · 2026-12-05T20:39:07Z · c1
  letting document define startup behavior is good
  - **claude:b9a31f8c** · 2026-12-05T20:39:18Z · c2
    Agreed. Proposal: the view’s start is a value of `zoom` itself, so one param still says it all: `controls="zoom expand"` starts as the box shows it without controls (CMD-363: natural size, scrolling); `controls="zoom:fit expand"` starts fitted to the box, the whole drawing visible. Or a separate common param, `zoom=fit | natural` (default `natural`), meaningful only with the `zoom` control (W1xx otherwise)? I lean to the separate param: `controls` stays a list of controls, and the start reads on its own. Which do you prefer? I’ll put it in the design with your other answers in the next round.
    - **Hakan Serce** · 2026-12-05T20:43:48Z · c5
      separate params is fine

## docs/box-controls.md:103 · round 1 · t2
> 2. **Panning by dragging** (decision 4): left out, so a zoomed drawing's links and tooltips keep working. Would you

- [x] **Hakan Serce** · 2026-12-05T20:41:01Z · c3
  why not have this a drag tool selection next to the zoom/expand decorators? Or what else can we do ?
  - **claude:b9a31f8c** · 2026-12-05T20:41:13Z · c4
    Yes, that solves it: a **hand tool**, a toggle button in the toolbar beside the zoom buttons, as drawing tools have it (Figma, Excalidraw, PDF viewers). Off, the drawing is itself: its links, tooltips and inputs work, and the view pans by scrolling. On (`aria-pressed`), a transparent layer covers the drawing, the pointer is a grab hand, and dragging pans it, a framed drawing too, since the layer is the host’s; pressing it again, Escape, or *Fit* turns it off. It comes with `zoom`, so no new control name. The other ways I looked at, for the record: a drag while Space is held (keyboard only, hidden); a drag on the box’s padding or the scroll bars only (too small a target); turning the layer on whenever the view is zoomed in (the drawing stops working silently). On touch nothing is needed: a finger already scrolls the view. I’ll write the hand tool into decision 4 in the next round, unless you’d rather it start on when a reader zooms in.
    - **Hakan Serce** · 2026-12-05T20:44:07Z · c6
      good
