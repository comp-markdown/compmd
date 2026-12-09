+++
id = "01a251bb-e13e-76b0-a5a5-81d1df34094c"
number = 392
title = "Blog: QR codes with CompMD"
status = "approved"
tasks = ["CMD-617"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T18:19:57Z
updated = 2026-12-07T20:01:52Z
+++

The QR codes post, dated 2026-12-09, the second of the four, with its social image.

- **A link on paper:** `qr-code` with its link as the fallback, `caption`, a code beside a poster's text, and `level` for a sticker that gets scratched.
- **Codes a phone acts on:** a café's Wi-Fi, a flyer's contact card, phone and e-mail in a grid, a volunteer text message, and a place.
- **Codes from your data:** the season's events in the frontmatter, one `qr-event` each. `when` is written for people, beside `start` and `end` for the phone, since `md.date` formats a day and not a time.
- **On paper**, then the conclusion, which leads into tomorrow's data post.

Checked: the blog processes it with no warnings, and every example draws on the dev server (screenshots taken while making the card). The full site build (`cargo make site`) hasn't run. Tag `print` is new.
