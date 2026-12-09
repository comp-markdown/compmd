+++
id = "01a245ba-162c-710d-a29d-9082d73a4a69"
number = 333
title = "The qr-code pack: a link on paper"
status = "approved"
tasks = ["CMD-331"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T10:22:33Z
updated = 2026-12-05T20:27:12Z
+++

The `@comp-markdown/qr-code` pack: `qr-code`, a link on paper, a leaf drawing a QR code of its `value` as SVG with `qrcode` 1.5.4 (MIT), in the strict sandbox, its fallback the link.

## What to check

- **The signature** (`index.comp.md`): `value: string`, `level: L | M | Q | H = M`, and the box's defaults on the signature fence, `{width=12rem max-width=100%}`, as `docs/sizing-components.md` and spec §7 give for this very component. `keywords: [qr, barcode, link, print]`; category `media`, the pack's.
- **The fallback is the link**, written as the leaf's text: `:: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}`. The docs and the demo recommend writing it so.
- **Colours, a decision of mine**: dark modules on white in both schemes, with the standard's four-module quiet zone, since many scanners don't read a code inverted and need the margin. So on a dark page it is a white square. Say if you'd rather it follow the page.
- **Sizing**: one SVG, so `draw` fits it by the box's `fit`: 12rem square by default, `width` sizes it, a box with a `height` contains it, placed by `object-position`.
- **Print**: it prints as itself (no `print: fallback`), tested.
- **Errors**: an empty `value`, or one longer than a code holds, fails with qrcode's message; the fallback shows and the host reports W118.
- **The demo**: a link, a poster row at 7rem, a contact card computed from data (`level=Q`), and a value too long. `preview.png` taken with `tools/packs/take-previews.ts`.
- Registered in `pnpm-workspace.yaml` and `compmd-packs/versions.json` (0.1.0). `dist/qr-code.js` is 27 KB; it bundles qrcode and dijkstrajs (MIT), listed in `dist/LICENSES.md`; qrcode's command-line and PNG dependencies aren't bundled.

## Tests

`src/qr-code.test.ts` (6): the code's modules and quiet zone, colours, denser at a higher level, refusals, the label, same drawing in dark, a failure then a draw. `test/page.test.ts` in Chrome and WebKit (6): every code drawn at 12rem and 7rem, square, nothing refused, W118 for the long one; white on a dark page; printed as itself. Lint clean; `cargo make ci` running.
