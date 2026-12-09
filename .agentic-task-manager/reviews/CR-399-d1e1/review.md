+++
id = "01a253a6-7c06-7483-9463-64195c0ad1e1"
number = 399
title = "Blog: CompMD for musicians, the draft"
status = "approved"
tasks = ["CMD-342"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T03:15:49Z
updated = 2026-12-08T04:41:05Z
+++

The draft of the musicians post, dated 11 December, the last of the four.

- Its sections: music-abc (Üsküdar'a Gider İken with its chords, the opening of Rondo alla Turca), chord (by name, on a ukulele, a voicing, a fingering of your own), chord-sheet (Amazing Grace with its strum, Silent Night with the Easy capo, Oh! Susanna transposed), guitar-tab (a warm-up in alphaTex), and a songbook as a blog made with `@compmd/blog`.
- Guitar Pro and MusicXML files are described in a sentence, not drawn: a post's page doesn't seem to serve a use's file params, so a file example would probably show its fallback.
- `website/blog/package.json` installs the four music packs, which the blog didn't before.
- The social image is the card with the Üsküdar score.

Checked: all eight examples draw in Chrome with no console error; no sideways overflow at a phone's width, dark; the blog builds it with drafts with no warning. `cargo make site` passes, but skips the post as scheduled.
