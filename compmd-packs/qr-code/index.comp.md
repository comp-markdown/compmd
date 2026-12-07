---
md:
  import:
    - from: ./dist/qr-code.js
      names: [qr-code]
  export:
    pack: "@comp-markdown/qr-code"
    version: "0.2.0"
    names: [qr-code, qr-wifi, qr-contact, qr-phone, qr-sms, qr-email, qr-event, qr-place]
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
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code, what a reader types when a camera can't read it; `label` shows the text in `[…]`, `value` what the code holds, an address without its `https://`.
  readable:
    type: string?
    doc: What `caption=value` shows in place of `value`, written for people; the pack's other components give it.
examples:
  - |
    :: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
```

## A code for each kind of content

A phone does more with some text than show it: it joins a Wi-Fi network, saves a contact, starts a call, a message or an e-mail, adds an event, opens a map. Each needs its text in an exact form, which these components write from plain params, escaping what needs it, so a writer never joins strings by hand. Each is `qr-code` underneath: the same size, `level` and `caption`. Their fallback should say what the code holds, for a reader who can't scan it.

```compmd component=qr-wifi {width=12rem max-width=100%}
doc: A QR code that joins a Wi-Fi network. Its fallback should name the network and its password, for a reader who can't scan it.
keywords: [qr, wifi, network, password]
params:
  network:
    type: string
    doc: The network's name (its SSID).
  password:
    type: string?
    doc: Its password; none for an open network.
  security:
    type: WPA | WEP | none
    default: WPA
    doc: How the network is secured; `WPA` covers WPA2 and WPA3.
  hidden:
    type: boolean
    default: false
    doc: Whether the network hides its name.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the network and its password.
examples:
  - |
    :: qr-wifi[Wi-Fi: Harbour Guests, password tides2026] {network="Harbour Guests" password="tides2026"}
---
:: qr-code[{{md.fallback}}] {value=("WIFI:T:" + (security == "none" ? "nopass" : security) + ";S:" + network.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace(":", "\\:").replace("\"", "\\\"") + ";" + (password != null ? "P:" + password.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace(":", "\\:").replace("\"", "\\\"") + ";" : "") + (hidden ? "H:true;" : "") + ";") level=(level) caption=(caption) readable=("Network: " + network + (password != null ? " · Password: " + password : "")) width=100% height=100%}
```

```compmd component=qr-contact {width=12rem max-width=100%}
doc: A QR code of a contact card (vCard 3.0), which a phone offers to save. Its fallback should give the name and a way to reach them.
keywords: [qr, contact, vcard, business card, phone, email]
params:
  name:
    type: string
    doc: The person's or the organization's name, as it shows.
  organization:
    type: string?
  title:
    type: string?
    doc: Their role, `Club secretary`.
  phone:
    type: string?
  email:
    type: string?
  url:
    type: string?
    doc: Their website.
  address:
    type: string?
    doc: Their postal address, on one line.
  note:
    type: string?
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the name, phone and email.
examples:
  - |
    :: qr-contact[Harbour Rowing Club, +44 1632 960123] {name="Harbour Rowing Club" phone="+44 1632 960123" email="crew@example.org"}
---
:: qr-code[{{md.fallback}}] {value=("BEGIN:VCARD\nVERSION:3.0\nN:" + name.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") + ";;;;\nFN:" + name.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") + (organization != null ? "\nORG:" + organization.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") : "") + (title != null ? "\nTITLE:" + title.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") : "") + (phone != null ? "\nTEL:" + phone : "") + (email != null ? "\nEMAIL:" + email : "") + (url != null ? "\nURL:" + url : "") + (address != null ? "\nADR:;;" + address.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") + ";;;;" : "") + (note != null ? "\nNOTE:" + note.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") : "") + "\nEND:VCARD") level=(level) caption=(caption) readable=(name + (phone != null ? " · " + phone : "") + (email != null ? " · " + email : "")) width=100% height=100%}
```

```compmd component=qr-phone {width=12rem max-width=100%}
doc: A QR code that calls a number. Its fallback should give the number.
keywords: [qr, phone, call, telephone]
params:
  number:
    type: string
    doc: The number, best with its country code, `+44 1632 960456`; spaces are left out of the code.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the number.
examples:
  - |
    :: qr-phone[Call the ferry office: +44 1632 960456] {number="+44 1632 960456"}
---
:: qr-code[{{md.fallback}}] {value=("tel:" + number.replace(" ", "")) level=(level) caption=(caption) readable=(number) width=100% height=100%}
```

```compmd component=qr-sms {width=12rem max-width=100%}
doc: A QR code that starts a text message to a number, with its text written in. Its fallback should give the number and the text.
keywords: [qr, sms, text message]
params:
  number:
    type: string
    doc: The number to text; spaces are left out of the code.
  message:
    type: string?
    doc: The message's text, which the reader can still change before sending.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the number and the message.
examples:
  - |
    :: qr-sms[Text JOIN to 60123] {number="60123" message="JOIN"}
---
:: qr-code[{{md.fallback}}] {value=("SMSTO:" + number.replace(" ", "") + ":" + (message != null ? message : "")) level=(level) caption=(caption) readable=(number + (message != null ? " · " + message : "")) width=100% height=100%}
```

```compmd component=qr-email {width=12rem max-width=100%}
doc: A QR code that starts an e-mail, its subject and text written in. Its fallback should give the address.
keywords: [qr, email, mail, mailto]
params:
  to:
    type: string
    doc: The address to write to.
  subject:
    type: string?
  body:
    type: string?
    doc: The e-mail's text, which the reader can still change before sending.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the address and the subject.
examples:
  - |
    :: qr-email[Write to the club: crew@example.org] {to="crew@example.org" subject="Joining the club"}
---
:: qr-code[{{md.fallback}}] {value=("mailto:" + to + (subject != null || body != null ? "?" : "") + (subject != null ? "subject=" + md.encodeUriComponent(subject) : "") + (subject != null && body != null ? "&" : "") + (body != null ? "body=" + md.encodeUriComponent(body) : "")) level=(level) caption=(caption) readable=(to + (subject != null ? " · " + subject : "")) width=100% height=100%}
```

```compmd component=qr-event {width=12rem max-width=100%}
doc: A QR code of an event, which a phone offers to add to its calendar. Its fallback should give what, when and where.
keywords: [qr, event, calendar, ical, date]
params:
  title:
    type: string
  start:
    type: string
    doc: A day, `2027-06-14`, for an event of whole days, or a day and a time, `2027-06-14T10:00`, in the reader's time zone.
  end:
    type: string?
    doc: As `start`; for whole days, the day after the last one.
  location:
    type: string?
  description:
    type: string?
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the title, when and where.
examples:
  - |
    :: qr-event[The regatta, 14 June, 10:00 at the north quay] {title="The regatta" start="2027-06-14T10:00" end="2027-06-14T16:00" location="North quay"}
---
:: qr-code[{{md.fallback}}] {value=("BEGIN:VEVENT\nSUMMARY:" + title.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") + (start.contains("T") ? "\nDTSTART:" + start.replace("-", "").replace(":", "") + (start.size() == 16 ? "00" : "") : "\nDTSTART;VALUE=DATE:" + start.replace("-", "")) + (end != null ? (end.contains("T") ? "\nDTEND:" + end.replace("-", "").replace(":", "") + (end.size() == 16 ? "00" : "") : "\nDTEND;VALUE=DATE:" + end.replace("-", "")) : "") + (location != null ? "\nLOCATION:" + location.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") : "") + (description != null ? "\nDESCRIPTION:" + description.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;").replace("\n", "\\n") : "") + "\nEND:VEVENT") level=(level) caption=(caption) readable=(title + " · " + start.replace("T", " ") + (end != null ? " to " + end.replace("T", " ") : "") + (location != null ? " · " + location : "")) width=100% height=100%}
```

```compmd component=qr-place {width=12rem max-width=100%}
doc: A QR code of a place, which a phone opens in its maps. Its fallback should name the place. Some phones' cameras don't open a place; a maps address in `qr-code` reaches every one.
keywords: [qr, place, location, map, geo]
params:
  latitude:
    type: number
    doc: Degrees north, negative south.
  longitude:
    type: number
    doc: Degrees east, negative west.
  level:
    type: L | M | Q | H
    default: M
    doc: How much of the code may be damaged and still read, as `qr-code`'s.
  caption:
    type: none | label | value
    default: none
    doc: Fine print under the code; `value` shows the coordinates.
examples:
  - |
    :: qr-place[The north quay] {latitude=50.7184 longitude=-1.8724}
---
:: qr-code[{{md.fallback}}] {value=("geo:" + string(latitude) + "," + string(longitude)) level=(level) caption=(caption) readable=(string(latitude) + ", " + string(longitude)) width=100% height=100%}
```
