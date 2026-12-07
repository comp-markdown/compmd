---
title: "QR codes with CompMD: links, Wi-Fi, contacts and events on paper"
date: 2026-12-09
summary: A link on a printed page does nothing until someone types it. A QR code, written as one line of a document, gives the reader the link, the Wi-Fi password, the contact or the event with a phone's camera.
tags: [packs, print]
socialImage: { url: "qr-codes-with-compmd/social.png", alt: "QR codes with CompMD: three event codes from a club's flyer, each with its title and time printed under it." }
---

Plenty of what we write still ends up on paper: a newsletter pinned to the club's notice board, a poster for the
festival, a flyer on a café table, the slides of a talk. A link on paper does nothing on its own. The reader has to
type it, and most won't.

A QR code fixes that: point a phone's camera at it, and the link opens. It can do more than links, too: join a Wi-Fi
network, save a contact, add an event to a calendar. CompMD has a pack for them, `qr-code`. You write one line, the page
draws the code as SVG, sharp at any size on paper, and a plain Markdown viewer shows the link instead. Let's see what it
can do, with some examples.

## A link on paper, with qr-code

Import `qr-code`, give it the address in `value`, and write the link itself as its fallback, in `[…]`. The fallback is
what a Markdown viewer without the pack shows, and what a screen reader reads:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

:: qr-code[[The harbour festival's programme](https://example.com/festival)] {value="https://example.com/festival" caption=value}
````

`caption=value` prints the address under the code, without its `https://`, for a reader whose camera can't read it.
`caption=label` prints the text in `[…]` instead.

A code is sized like any other part of a document. On a poster it sits beside what it is for, smaller, in a row:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

::: row {gap=m align-items=center flex-wrap=nowrap}
:: qr-code[[The harbour festival's programme](https://example.com/festival)] {value="https://example.com/festival" width=8rem}

**The harbour festival**, 14 June. Scan for the programme, the ferry times and the map.
::: /row
````

A code on a sticker by the boathouse door gets rained on and scratched. `level` says how much of a code can be damaged
and still read: `L`, `M` (the default), `Q` or `H`, about 7, 15, 25 or 30%. A higher level makes a denser code, so
keep it for the codes that need it:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

:: qr-code[[Book a boat](https://example.com/book)] {value="https://example.com/book" level=H width=8rem caption=value}
````

## Codes a phone acts on

A phone does more with some codes than open a link: it joins the network, offers to save the contact, starts the
message. Each of those needs its text in an exact form, with its own escaping, which nobody wants to write by hand.
The pack has a component for each, which writes that text from plain params.

The café's Wi-Fi, on a card on each table. `qr-wifi` joins the network, and the fallback and the fine print give its
name and password for anyone who'd rather type them:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-wifi]
---

:: qr-wifi[Wi-Fi: Harbour Guests, password tides2026] {network="Harbour Guests" password="tides2026" caption=value}
````

The back of a club's flyer: its contact card, its phone and its e-mail, each a code. `qr-contact` writes a contact
card a phone offers to save, `qr-phone` calls the number, and `qr-email` starts an e-mail with its subject written in:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-contact, qr-phone, qr-email]
---

::: grid {min=12rem gap=m}
:: qr-contact[The club's contact card: Harbour Rowing Club, +44 1632 960123] {name="Harbour Rowing Club" phone="+44 1632 960123" email="crew@example.org" url="https://example.org" caption=label}

:: qr-phone[Call the captain: +44 1632 960123] {number="+44 1632 960123" caption=value}

:: qr-email[Write to the club: crew@example.org] {to="crew@example.org" subject="Joining the club" caption=value}
::: /grid
````

The newsletter asks for volunteers. `qr-sms` starts a text message with the words already in it, so a reader only
presses send:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-sms]
---

:: qr-sms[Text "I can help on Saturday" to +44 1632 960456] {number="+44 1632 960456" message="I can help on Saturday" caption=label}
````

And where to find the start of the race. `qr-place` opens a place in the phone's maps:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-place]
---

:: qr-place[The north quay, 50.7184, -1.8724] {latitude=50.7184 longitude=-1.8724 caption=value}
````

Not every phone's camera opens a place. A link to a map in `qr-code` reaches every one, so use that where it matters.

## Codes from your data

The params are values like any other, so they can come from the document's data. Here the season's events live in
the frontmatter, and the page draws one `qr-event` for each. Scanned, it offers to add the event to the reader's
calendar. `start` and `end` are for the phone, `when` for the people reading the flyer. Add a line to the list, and
the flyer has one more code:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-event]
events:
  - { title: "Winter regatta", when: "16 Jan, 10:00", start: "2027-01-16T10:00", end: "2027-01-16T15:00", place: "North quay" }
  - { title: "Club dinner", when: "5 Feb, 19:30", start: "2027-02-05T19:30", end: "2027-02-05T23:00", place: "The Anchor" }
  - { title: "Clean-up", when: "13 Mar, 9:00", start: "2027-03-13T09:00", end: "2027-03-13T12:00", place: "The boathouse" }
---

::: grid {min=12rem gap=m}
::: each {in=(md.doc.events) as=e}
:: qr-event[{{e.title}}, {{e.when}}] {title=(e.title) start=(e.start) end=(e.end) location=(e.place) caption=label}
::: /each
::: /grid
````

## On paper

The code is drawn as SVG, so it prints as sharp as the text around it, at any size. It is dark on white even when the
page is dark, since many scanners don't read a code the other way round, and it keeps the empty margin around it that
scanners need. And the file is still Markdown: open it anywhere without the pack, and every code is its fallback, the
link or the text it holds.

## Conclusion

Feel free to copy the examples and try them in the [playground](https://compmd.dev/playground/), or in your editor:
[VS Code](https://compmd.dev/blog/compmd-in-vs-code/) and the
[other editors](https://compmd.dev/blog/compmd-is-coming-to-your-editor/) have posts of their own. The pack's
[README](https://github.com/comp-markdown/compmd/blob/main/compmd-packs/qr-code/README.md) lists every param. And
please let me know if you see any issues or have any feedback, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Tomorrow: data processing with CompMD, with expressions, sortable tables and jq.

Until next time...

Hakan Serce
