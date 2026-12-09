## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-08T20:50:21Z · c1
  what about in real appliations? when there are applications actually waiting for the settlement to calculate some location for instance. Would they be impacted, or is this just for tests?
  - **claude:b9a31f8c** · 2026-12-08T20:50:47Z · c2
    Applications are affected too, for the better. The settling change is in `@compmd/sandbox` itself, which every host runs. Only `cargo make pack-settle-times`, its 500 ms budget and the stress limits are for tests; nothing at runtime enforces a budget.

    What an application waiting on `view.settled()` (or `data-compmd-settled`) sees now:

    - **It settles when the page is laid out, not 20 s later.** A frame below the fold, or one Chrome didn't draw, never got the animation frame its settling waited for, so settled came only after two 10 s caps. An application that waited to print, to scroll to a link's target or to place something waited that long. Now a frame settles once its layout holds, drawn or not.
    - **What it measures after settled is final.** Settled now also waits for each frame's last size to be applied: the page's next rendering step, where the placement's ResizeObserver runs, and the frame's answer to its new width (`box` is counted, `moved` restarts settling). Before, a location computed at settled could read a frame at its old size; in WebKit a frame could still be 1 px high.
    - **The cost:** the host's page waits for one rendering step more, about one frame (16 ms), and a frame's new size makes the page settle again. `settled` comes again each time, so a host that places something by it places it again.
    - **One limit, as before:** the host's page still waits for its own rendering step, which a browser doesn't run in a tab in the background. A view in a hidden tab settles once the tab shows. That was so before this change; frames no longer have it.
