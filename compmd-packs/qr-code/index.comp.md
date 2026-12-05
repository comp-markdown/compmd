---
md:
  import:
    - from: ./dist/qr-code.js
      names: [qr-code]
  export:
    pack: "@comp-markdown/qr-code"
    version: "0.1.0"
    names: [qr-code]
---

# @comp-markdown/qr-code

`qr-code` draws a QR code of its `value`, an address or any text: a link on paper, for a newsletter, a poster or a slide, which a phone's camera follows. Its fallback is the link itself, what a reader without the pack and a screen reader get, so write the link there: `:: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}`.

It is 12rem wide by default, and square; `width` sizes it, and in a box with a `height` it is as large as fits, placed by `object-position`. It is dark on white in either colour scheme, as scanners read it, with the empty margin around it they need. `level` is how much of it may be damaged or covered and still read. A `value` too long for a QR code shows the fallback, and the host reports it.

```compmd component=qr-code signature {width=12rem max-width=100%}
doc: |
  A QR code of `value`, an address or any text: a link on paper. Its fallback is the link itself, what a reader
  without the pack and a screen reader get.
keywords: [qr, barcode, link, print]
params:
  value:
    type: string
    doc: What the code holds, an address or any text; at most about 2,000 characters at the default `level`.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged or covered and still read, about 7, 15, 25 or 30%; a higher level makes a denser code.
examples:
  - |
    :: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
```
