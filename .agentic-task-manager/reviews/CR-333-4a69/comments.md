## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-05T20:06:57Z · c1
  This is looking good already. One improvement could be, we can handle specific types directly? Like text, url, contact card as fields. What else is supported in qr codes? How would you support these types easily without user getting into merging characters in tedious ways? Share your research (on what can be shared) and qr-code proposal to support those types directly below, before getting into code changes.
  - **claude:b9a31f8c** · 2026-12-05T20:07:46Z · c2
    Good point: the contact card in the demo shows the problem, a vCard joined by hand with `\n`s, and nothing checks it.

    ## What a QR code can carry

    A QR code holds text; what a phone does with it depends on the text's form. These are the forms phones' cameras act on (ZXing's list of barcode contents, and what iOS's Camera and Android's camera and Google Lens recognize):

    | Kind | Its text | Phones |
    |---|---|---|
    | Address | `https://…` | all |
    | Plain text | anything | all: shown, to copy |
    | Wi-Fi network | `WIFI:T:WPA;S:<name>;P:<password>;H:true;;` (the Wi-Fi Alliance's form; `\`, `;`, `,`, `:` and `"` escaped) | iOS 11+, Android 10+: joins the network |
    | Contact | vCard 3.0, `BEGIN:VCARD … END:VCARD` (or the shorter MECARD) | all: offers to save it |
    | E-mail | `mailto:<to>?subject=…&body=…` | all: a new message |
    | Phone call | `tel:<number>` | all |
    | Text message | `SMSTO:<number>:<message>` (or `sms:<number>?body=…`) | all, with differences in which form; to check |
    | Calendar event | iCalendar `BEGIN:VEVENT … END:VEVENT` | iOS and Android: offers to add it; to check |
    | Place | `geo:<lat>,<lon>` | Android; iOS's Camera unreliable, so a maps address is safer; to check |
    | Payment | EPC's SEPA transfer (`BCD…`), Bitcoin's `bitcoin:` | regional or niche: left out |

    Every one but the first two needs exact syntax and escaping, which no writer should do by hand.

    ## Proposal: a component per kind, in the one pack

    Each kind its own component with plain, typed params, sharing one drawing and `level`, the box defaults and the print behaviour of `qr-code`:

    ```md
    :: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
    :: qr-wifi[Wi-Fi: Harbour Guests, password tides2026] {network="Harbour Guests" password="tides2026"}
    :: qr-contact[Harbour Rowing Club, +44 1632 960123] {name=(md.doc.club) phone=(md.doc.phone) email="crew@example.org"}
    :: qr-email[Write to the editor] {to="editor@example.org" subject="Letters"}
    :: qr-phone[Call the ferry office: +44 1632 960456] {number="+44 1632 960456"}
    :: qr-sms[Text JOIN to 60123] {number="60123" message="JOIN"}
    :: qr-event[The regatta, 14 June, 10:00] {title="The regatta" start="2027-06-14T10:00" end="2027-06-14T16:00" location="North quay"}
    ```

    - **`qr-wifi`**: `network`, `password?`, `security: WPA | WEP | none = WPA`, `hidden: boolean = false`.
    - **`qr-contact`**: `name`, and optional `organization`, `title`, `phone`, `email`, `url`, `address`, `note`; written as vCard 3.0.
    - **`qr-email`**: `to`, `subject?`, `body?`. **`qr-phone`**: `number`. **`qr-sms`**: `number`, `message?`.
    - **`qr-event`**: `title`, `start`, `end?`, `location?`, `description?`; `start` and `end` a `date` or a date and time, in the document's time zone (`md.tz`).
    - The pack writes each form and escapes it; a writer gives values, from frontmatter or data as any param (`name=(md.doc.club)`), never joined strings.

    **Why components, not one `qr-code` with a `type` param or an object param:** the processor checks each component's params against its signature, so a typo (`pasword`) is F008, a missing `network` is F010, and an editor completes and documents each param. One component taking every kind's params would accept a Wi-Fi password on a phone number, and an object param (`wifi=({…})`) is checked by nothing. Seven names in one pack is the price; they group in lists (`parent`-less, same category, keywords `qr`).

    **The fallback** matters more here: a reader without the pack, a screen reader, or someone whose camera can't read it gets the fallback text, so the docs and examples write what the code holds there (the network and its password, the number), as above.

    ## Open questions

    1. Component names: `qr-wifi`, `qr-contact`, … (grouped by the prefix in lists), or `wifi-code`, `contact-code`, …?
    2. `qr-sms`, `qr-event` and a place: build them only after checking on an iPhone and an Android phone which form each reads, or leave them out of 0.1.0?
    3. `qr-contact` as vCard 3.0 (every phone) rather than MECARD (shorter, so a less dense code, but less widely read)?

    Once you've settled these, I'll build it in this review's next round, with a unit test of each form's text against known-good examples, escaping included.
    - **Hakan Serce** · 2026-12-05T20:12:33Z · c5
      names sound good, 2: build them, 3: vCard 3.0

      make sure we develop this with one actual implementation and all other build on top of it as compmd components. Is qr-code going to be the one to build on top?
      - **claude:b9a31f8c** · 2026-12-05T20:13:11Z · c6
        Noted: `qr-wifi`, `qr-contact`, `qr-email`, `qr-phone`, `qr-sms`, `qr-event` and `qr-place`, all built; vCard 3.0.

        Yes: **`qr-code` is the one implementation**, the pack's only code (`src/qr-code.ts`, on `qrcode`). Every kind is a `compmd` definition in the pack's `index.comp.md` that uses it, its params typed in its own signature, its text built by an expression:

        ````md
        ```compmd component=qr-wifi {width=12rem max-width=100%}
        params:
          network: string
          password: string?
          security: WPA | WEP | none = WPA
          hidden: boolean = false
          level: L | M | Q | H = M
          caption: none | label | value = none
        ```

        :: qr-code[{{md.fallback}}] {value=("WIFI:T:" + (security == "none" ? "nopass" : security) + ";S:" + network.replace("\\", "\\\\").replace(";", "\\;")… + ";;") level=(level) caption=(…)}
        ````

        - `qr-code` gains one param for the fine print, `caption: string?`, the text under the code: a writer of `qr-code` gives it directly (`caption="compmd.dev/festival"`), and each kind's `caption: none | label | value` computes it (`value`: "Network: Harbour Guests · Password: tides2026").
        - Escaping is CEL's `replace`, chained, in each definition: enough for Wi-Fi, vCard, `SMSTO:`, `geo:` and `VEVENT`, whose syntax escapes characters with `\`.

        **One gap: `qr-email`.** `mailto:<to>?subject=…&body=…` needs its subject and body percent-encoded (a space, `&`, `?`, `#`, any letter beyond ASCII), and the expression profile has no function for it (spec §8.2; `md.` has none either). Without it, `subject="Letters & notes"` makes a broken code. Two ways:

        1. **A spec change** (your go needed): `md.encodeUriComponent(text)`, the text percent-encoded as one component of a URL, UTF-8, as JavaScript's `encodeURIComponent` does; pure, locale-free, useful beyond QR codes (a link to a search, `[Find it](https://example.com/search?q={{…}})` builds today only because interpolation encodes, and `(…)` expressions can't).
        2. **No spec change**: write e-mail as `MATMSG:TO:…;SUB:…;BODY:…;;`, which escapes with `\` like the others. Android reads it; iPhone's Camera, as far as I know, reads `mailto:` and I'm not sure it reads `MATMSG:`. I would check on a phone first.

        I recommend 1. Until you decide, I'll build the other six and `qr-email` last.

        Still open from my other reply (c4): `caption`'s default, `none` or `value`.
        - **Hakan Serce** · 2026-12-05T20:16:49Z · c7
          All good, just one question. Why do we need spec change for these kinds of changes. If this is standard CEL, we should support it, and if so, let me know what else we are not supporting and maybe should? Or on a different perspecive why can't we implement this function as a pure function in CEL and not bother spec?
          - **claude:b9a31f8c** · 2026-12-05T20:17:28Z · c9
            Two separate reasons, one about CEL and one about CompMD.

            **Percent-encoding isn't standard CEL.** CEL's standard definitions have no URL functions, and neither do cel-go's extension libraries (strings, encoders, math, lists, sets, bindings, regex, protos), as far as I know; Kubernetes adds a `url()` that parses a URL but doesn't encode one. So it would be CompMD's own function (`md.…`), not catching up with CEL.

            **Why a function is a spec change at all.** A document can't define a function: CEL has no function definitions, only the functions its environment declares. CompMD's environment is the profile, and §8.2 says it is *exactly* that list, so that a document computes the same in every processor (this one in Rust, a future one in Go or JavaScript, an editor's). A function only this processor knew would make a document that works here and is F024 elsewhere. That's why any new function, `md.` or CEL's, goes through the spec: small and additive (a minor version), but written down. Could it be done in pure CEL today? For ASCII only, with a lookup map of characters, if `split` broke a string into characters; a letter beyond ASCII needs its UTF-8 bytes, which no function of the profile gives. So no.

            **What standard CEL we leave out**, against cel-go with its common extensions:

            | Left out | What it gives | Worth adding? |
            |---|---|---|
            | `cel.bind(name, value, expr)` (bindings) | a local name: `cel.bind(e, network.replace(…), …)` | **yes**: the kinds' definitions repeat each escaping chain; a document repeats long subexpressions |
            | lists: `sort()`, `sortBy()`, `distinct()`, `flatten()`, `slice()`, `reverse()`, `first()`, `last()`, `lists.range(n)` | ordering and shaping lists | **yes**: today sorting data needs `md.` functions or can't be done |
            | math: `math.round`, `ceil`, `floor`, `trunc`, `abs`, `sign`, `greatest`, `least`, `isNaN`… | numbers | **yes**, most of it; rounding is common in documents (`md.number` formats but doesn't round for computing) |
            | strings: `reverse()`, `strings.quote()` | | maybe |
            | two-variable comprehensions: `map.all(k, v, …)`, `transformList`, `transformMap` | iterating a map's keys and values | maybe |
            | regex: `regex.replace`, `regex.extract` | we have `matches` and `captures`; replacing by a pattern | maybe |
            | sets: `sets.contains`, `intersects`, `equivalent` | | low |
            | encoders: `base64.encode`, `decode`; and `bytes` | | no: no bytes in documents |
            | `type()`, `dyn()`, `uint()`, protobuf | | no |

            Each is a function every CompMD processor then has to implement identically, with tests, so I'd add them as one change with conformance cases, not piecemeal.

            **Proposal**: one spec change, *The profile takes CEL's common extensions*: `cel.bind`, the lists extension's functions, the math extension's, and `md.encodeUriComponent` as CompMD's own, with conformance cases for each and the processor's implementation. A task of its own, in a later sprint; this pack doesn't wait for it: `qr-email` comes when it lands, and the definitions move to `cel.bind` then.

            Meanwhile this round has everything else you settled: `qr-wifi`, `qr-contact` (vCard 3.0), `qr-phone`, `qr-sms`, `qr-event` and `qr-place`, each a `compmd` definition over `qr-code` with no code of its own, and `caption` (`none` by default), which I'll push to the review shortly. Shall I create that task?
            - **Hakan Serce** · 2026-12-05T20:25:28Z · c10
              Apart from the last two rows, let's add them. Also, I would like to be able to define CEL pure functions similar to components: a document, a cel file next to it, a pack, or @compmd/core, and so on can define additional functions as they need.

              Let's do a design task covering all of these in this sprint. And let's split qr-email as a separate task dependent on this new task.
              - **claude:b9a31f8c** · 2026-12-05T20:25:57Z · c11
                Done: CMD-588, *Design: functions in expressions*, in this sprint (P1, with you): CEL’s common extensions but the last two rows, `md.encodeUriComponent`, and pure functions a document, a CEL file beside it, a pack or `@compmd/core` defines and exports as components are. CMD-589, *Component: qr-email*, depends on it, in the backlog. I’ll draft CMD-588’s design next and open it for your review.

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-12-05T20:08:12Z · c3
  also maybe we should give an option to have the text under the qr code as a fineprint?
  - **claude:b9a31f8c** · 2026-12-05T20:08:27Z · c4
    Yes, and it is useful beyond looks: on paper it is what a reader types when their camera can't read the code, or when they have no phone at hand.

    Proposal: a param `caption`, on `qr-code` and each kind's component:

    - `caption: none | label | value = none`.
      - `label`: the use's fallback text, `[Our site]` → "Our site".
      - `value`: what the code holds, readable: the address without `https://` (`compmd.dev/festival`), or for a kind its fields, written for people, not the code's syntax: "Network: Harbour Guests · Password: tides2026", "+44 1632 960456".
    - Shown as fine print centred under the code, in the box's font at a smaller size (`font-size: smaller`, the box's colour), as wide as the code and wrapping, never wider. It prints with the code.
    - The code keeps its size: the caption adds to the box's height, so `width=7rem` is still a 7rem code. A box with a `height` fits the code and its caption together.
    - The caption is text in the page, not in the SVG, so it can be selected and copied, and a screen reader reads the label once (as the image's name) rather than twice: with `caption=label`, the caption is hidden from it (`aria-hidden`).

    One point for you: the default. `none` keeps today's look; `value` would serve paper best for a URL, where the printed address is what people type. I'd keep `none` and use `caption=value` in the docs' poster example, unless you'd rather print it by default.

    It goes in the same round as the kinds above, once you've answered.
    - **Hakan Serce** · 2026-12-05T20:17:28Z · c8
      good
