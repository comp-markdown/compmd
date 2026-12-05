---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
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

Beside what it is for, smaller, in a row.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

::: row {gap=m align-items=center}
:: qr-code[[The harbour festival's programme](https://example.com/festival)] {value="https://example.com/festival" width=7rem}

**The harbour festival**, 14 June. Scan for the programme, the ferry times and the map.
::: /row
````

# From the document's data

Its `value` computed: here a contact card, which a phone offers to save.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
club: Harbour Rowing Club
phone: "+44 1632 960123"
---

:: qr-code[The club's contact card] {value=("BEGIN:VCARD\nVERSION:3.0\nFN:" + md.doc.club + "\nTEL:" + md.doc.phone + "\nEND:VCARD") level=Q}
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
