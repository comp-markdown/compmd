---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code, qr-wifi, qr-contact, qr-email, qr-event]
---

Each example of `qr-code` shows its source, then what it draws.

# A link on paper

The code a phone's camera follows, with the link itself as its fallback: what a reader without the pack, or a screen reader, gets.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

:: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
````

# On a poster

Beside what it is for, smaller, in a row, the address printed under it for a reader to type.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

::: row {gap=m align-items=center}
:: qr-code[[The harbour festival's programme](https://example.com/festival)] {value="https://example.com/festival" width=7rem caption=value}

**The harbour festival**, 14 June. Scan for the programme, the ferry times and the map.
::: /row
````

# A contact card, from the document's data

`qr-contact` writes a contact card a phone offers to save, from plain params, here from the frontmatter.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-contact]
club: Harbour Rowing Club
phone: "+44 1632 960123"
---

:: qr-contact[The club's contact card] {name=(md.doc.club) phone=(md.doc.phone) email="crew@example.org" level=Q}
````

# A Wi-Fi network

`qr-wifi` joins the network. The fallback and the fine print give its name and password, for a reader who can't scan it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-wifi]
---

:: qr-wifi[Wi-Fi: Harbour Guests, password tides2026] {network="Harbour Guests" password="tides2026" caption=value}
````

# An e-mail

`qr-email` starts an e-mail to the club, its subject written in.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-email]
---

:: qr-email[Write to the club: crew@example.org] {to="crew@example.org" subject="Joining the club" caption=value}
````

# An event

`qr-event` adds the regatta to the reader's calendar.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-event]
---

:: qr-event[The regatta, 14 June 2027, 10:00 at the north quay] {title="The regatta" start="2027-06-14T10:00" end="2027-06-14T16:00" location="North quay" caption=label}
````

# More than a code can hold

Its fallback shows instead, and the host reports why.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
long: "Every word of the club's rules, far more than a QR code holds. Every word of the club's rules, far more than a QR code holds."
---

:: qr-code[The club's rules] {value=(md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long + md.doc.long) level=H}
````
