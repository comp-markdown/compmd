+++
id = "01a20bb7-441e-7009-9706-a997931e8191"
number = 96
title = "One line index per document"
status = "approved"
tasks = ["CMD-284"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:01:29Z
updated = 2026-11-24T16:53:47Z
+++

Closes audit B4, B6, R1 and A8: one line index for every count of lines, CR-aware.

- `line_index.rs`: `LineIndex` (was `LineStarts`, moved out of `lines.rs` into a module of its own) counts LF, CRLF and CR alone, as the parser's `Source` already did. It gives a line's start in bytes and code points, the line of a byte (`line_of_byte`), and the line count. `new` reads a document after its byte order mark, and `of` reads a text as it is.
- An edit updates it in place as before. When a CR is next to the edit it may join or part a CRLF, so the index is made again from the new text (`edit` now takes it), which is rare.
- Its users: `Lines` (a line without its ending of any kind), `Source` (the parser's positions), frontmatter's line iterator, the edit's count of line endings, and the CSV reader, which makes one index per file instead of counting each record's line from the file's start.
- Tests: every line ending ends a line; an edit equals a fresh index on LF and CR/CRLF texts, CRLF joined and parted at the edit's edges; a line drops its ending of any kind; a document with a name, a param value and a path to report gives the same places with LF, CR alone and CRLF (`tests/host`); a 100,000-row CRLF CSV has each record on its line, read in well under 5 s.
