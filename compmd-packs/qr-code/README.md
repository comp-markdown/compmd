# @comp-markdown/qr-code

A [CompMD](https://compmd.dev/) pack: `qr-code`, a link on paper. A QR code of an address or any text, for a newsletter, a poster or a slide, which a phone's camera follows. It is drawn as SVG by [`qrcode`](https://github.com/soldair/node-qrcode) 1.5.4, so it prints sharp at any size, and runs in the host's strict sandbox, with nothing fetched.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/qr-code@1"
      names: [qr-code]
---

:: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
```

- **`value`** is what the code holds: an address, or any text (a contact card, a Wi-Fi network), computed from the document's data if you like: `{value=("https://example.com/events/" + md.doc.event)}`.
- **Its fallback is the link itself**: what a reader without the pack, a plain Markdown reader and a screen reader get. Write the link there, as above.
- **Its size** is 12rem by default, square; `width` sizes it (`width=7rem`), and in a box with a `height` it is as large as fits, placed by `object-position`.
- **Dark on white** in either colour scheme, with the empty margin around it that scanners need: many scanners don't read a code inverted.
- **`level`**, `L`, `M` (the default), `Q` or `H`, is how much of the code may be damaged or covered and still read, about 7, 15, 25 or 30%; a higher level makes a denser code.
- **A value too long for a code**, more than about 2,000 characters at `M`, shows the fallback, and the host reports why as W118.
- **On paper** it prints as itself, as it is for.
- **`caption`** prints fine print under the code, what a reader types when a camera can't read it: `label`, the text in `[…]`, or `value`, what the code holds, an address without its `https://`. The code keeps its size; the caption adds to the box's height.

## A code for each kind of content

A phone does more with some text than show it. Each of these components writes its text in the exact form a phone acts on, escaping what needs it, from plain params a writer gives or takes from the document's data: no joining strings by hand. Each is a `compmd` definition over `qr-code`, with its size, `level` and `caption`; `caption=value` shows the fields, written for people.

| Component | A phone… | Params |
|---|---|---|
| `qr-wifi` | joins the network | `network`, `password`, `security` (`WPA`, `WEP` or `none`), `hidden` |
| `qr-contact` | offers to save the contact (vCard 3.0) | `name`, and `organization`, `title`, `phone`, `email`, `url`, `address`, `note` |
| `qr-phone` | calls the number | `number` |
| `qr-sms` | starts a text message, its text written in | `number`, `message` |
| `qr-email` | starts an e-mail, its subject and text written in | `to`, `subject`, `body` |
| `qr-event` | offers to add the event to its calendar | `title`, `start`, `end` (a day, or a day and a time), `location`, `description` |
| `qr-place` | opens the place in its maps (not every phone's camera does: a maps address in `qr-code` reaches every one) | `latitude`, `longitude` |

```md
:: qr-wifi[Wi-Fi: Harbour Guests, password tides2026] {network="Harbour Guests" password="tides2026" caption=value}
:: qr-contact[Harbour Rowing Club, +44 1632 960123] {name=(md.doc.club) phone=(md.doc.phone)}
```

Their fallback should say what the code holds, the network and its password, the number, for a reader who can't scan it.

## Size

`dist/qr-code.js` is 27 KB minified (measured 2026-12-05): the component with `qrcode`'s encoder and `dijkstrajs`, which it uses to pack the text. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: `qrcode` (MIT) and `dijkstrajs` (MIT).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/qr-code dev     # the test page, demo.comp.md in host mode, each code in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/qr-code test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/qr-code lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/qr-code.ts`, on `draw`), its signature, the other components as `compmd` definitions over it, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params and forms. `cargo make release-packs` tags it `qr-code-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/qr-code@1`.
- **0.2.0:** `qr-email`, a code that starts an e-mail, its subject and text percent-encoded with `md.encodeUriComponent`. Lists of components show the kinds on `qr-code`'s card (`compmd.cards`), not each on a card of its own.
- **0.1.0:** the first version.
