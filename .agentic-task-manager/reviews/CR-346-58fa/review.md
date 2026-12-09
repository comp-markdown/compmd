+++
id = "01a249f1-7bcd-741a-aa09-58d78b3858fa"
number = 346
title = "The playground: data files are editable"
status = "approved"
tasks = ["CMD-594"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T06:01:32Z
updated = 2026-12-06T06:29:56Z
+++

The playground's data files can be edited as its document can: `books.csv` in the tour is a text area now, and the page renders again as the reader types in it.

## How
- **`@compmd/devtools`:**
  - a `SupportingFile` with a `path` (its place in the request's `files`) is edited in a text area; one without a path stays read-only;
  - the `Editor` keeps the edits (`editFile`, `fileText`), sends them with every reopen, and drops them when another document opens.
- **The playground:** gives its folder's files a `path`. The packs' files and the remote and host data stay read-only.
- **The tour:** lesson 10 says the file can be edited, and its *Try it* starts with an edit to `books.csv`.

## Checks
- Lint is clean for devtools and the website; devtools' 144 tests and the website's 222 pass.
- The new `playground/test/data-files.test.ts` runs in Chrome and WebKit. It edits *Kindred* to unread in `books.csv`, and checks that:
  - "Read so far" goes from 840 to 576 pages;
  - the edit is still there after switching to the document and back;
  - a broken row lists a diagnostic for `books.csv`.

## To decide
- **No highlighting:** the document's own text area has none either, so a data file gets none.
- **Which files:** only the document's folder files are editable. A pack's files, remote data and host data stay read-only. Say if any of them should be editable too.
