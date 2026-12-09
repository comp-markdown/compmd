+++
id = "01a24a1b-6cc0-7652-9531-f89e0913c25f"
number = 350
title = "An image box has the controls by default"
status = "approved"
tasks = ["CMD-601"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T06:47:21Z
updated = 2026-12-06T07:12:49Z
+++

An image box has both controls by default, as you decided. The spec and design are in 72e25ea, the code in 2918a20.

## What it does
- **The processor** writes the default `controls: ["zoom", "expand"]` into the expanded tree for an image box:
  - this covers a core `box` and a `compmd` component's box, but not one with `display=contents`;
  - it applies when neither the use nor its fence writes `controls`;
  - it uses `is_image_box`, the same test W125 uses;
  - `controls=false` stays `[]`, and a list stays as written.
- **The renderer** names an image box's buttons for the image's alt text, "Zoom in on Boats at the quay". Any other box, or an image without alt, keeps "the drawing".
- **The Author's Guide,** chapter 3, says so after its paragraph on image boxes.

## To decide
1. **W131 for a box that writes no `controls` is found at evaluate, not validate.**
   - Whether a box is an image box shows only in the expanded tree, as for W125. So W131 for a `box` or a `compmd` box that writes no `controls` comes when that tree is built.
   - Every other case is found at validate as before: an inline box, `controls` written, `render=source`, a host component.
   - The spec gives the diagnostics no stages. Chapter 26 keeps W131 under validate and notes this case, as F038's row does.
2. **A gap this exposed is fixed:** a `compmd` component used as a code renderer had no default controls, though §7.7 gives every rendered block both. It has them now, so `expand/code-renderer`'s `shout` block gains `controls`. Without this fix, W131 would have been raised wrongly.
3. **Two existing cases change:** `expand/definition-own-files`' `gallery` box (one row, so one image) and its `stray` box are image boxes in the expanded tree, and now have the default.
4. **A `compmd` use that shows its fallback** has no box, so `zoom` on it is no longer W131.
5. **Hints are unchanged:** they see only the parsed tree, which can't tell an image box.

## Checks
- **Rust:** clippy and `cargo test -p compmd` are clean; coverage is 99.01%.
- **The renderer:** lint is clean, and 742 tests pass, in Chrome and WebKit.
- **The guides and the website:** the guides' 304 tests and the website's 222 pass.
- **CI:** the full run is going.

## What to check
- **The processor:**
  - `expand/controls.rs` (`Expander::box_controls`), `expand/components.rs` and `expand/components/compmd.rs`;
  - `validate/params/box_controls.rs` and `validate/body.rs`, where validate leaves the case to evaluate.
- **Conformance:** `conformance/expand/controls-image-box/`, the two lines added to `validate/zoom-W131`, and the two changed cases.
- **The renderer:** `image-box.ts` (`imageAlt`), `component-views.ts` and `test/browser/image-box-controls.test.ts`.
