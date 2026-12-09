+++
id = "01a21699-af0d-749f-9b31-4f55153e9fdf"
number = 167
title = "Opening the browser preview from the editor"
status = "approved"
tasks = ["CMD-30"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T06:45:00Z
updated = 2026-11-26T06:45:38Z
+++

Opening the preview (editor-support.md decision 8; language-server.md decision 13), part 4 of 4. It joins CMD-426's server to the document's worker.

## The command and the code action

- `compmd.preview` (`workspace/executeCommand`, taking the document's URI) is listed in `executeCommandProvider`.
  - The server hands it to the document's worker, which opens the preview if it isn't open yet and posts its address.
  - The server then opens the browser and answers the request with that address.
  - An unknown command, a document that isn't open, or malformed parameters get an `InvalidParams` error. A browser that can't be started gets `RequestFailed`, with why.
- *Open preview*, of kind `source.compmd.preview`, is offered on any line and carries the command with the document's URI.
- `browser.rs` uses `open` on macOS, `xdg-open` on other Unix systems, and `cmd /c start "" <url>` on Windows, with no dependency. `compmd.preview.browser` names a browser instead. In the tests, the server records what it would open (`Opener`).

## The worker and the preview

- `processor_reads.rs`: the worker's `Files` and `Packs` are wrapped in `Recorded`, which records each file, release and pack file the processor reads, edits included.
- `preview/page_request.rs`: the request the page gets in `request.json`:
  - the document's path;
  - the files and pack files read;
  - the policy;
  - the ambient packs;
  - the allowed origins.

  `compmd::policy::Policy` and its parts now derive `Serialize`, written as they are read, with a round-trip test. The page adds `now` itself (`main.ts`).
- `document_preview.rs`: a document's preview.
  - It opens on the first command. Its page and bundle come from a `PreviewSource`: the embedded files, or a test's.
  - Its frames read the project's folder and installed packs (`preview/project_store.rs`) as bytes.
  - Its `registry/` passes on to the editor's registry options.
  - After each processing it gets the request again: a `reload` when what was read changed.
  - Each change sends the text and the line being edited, from 1: where the last change's text ends.
  - It stops when the document closes and the worker drops it.
  - A build without the preview gets an answer saying so.
- `#[expect(dead_code)]` on `preview` is gone.
- The small HTTP client the preview's tests use moved to `preview/testing.rs`, shared with the server's tests.

## Check

- `server/tests/preview.rs`:
  - the command opens the browser named in the settings, at the page's address, and asking again gives the same preview;
  - `request.json` has the path and the CSV the document reads;
  - the events give the text, then a change with the line being edited;
  - an unknown command, a document not open and malformed parameters are errors, with no browser opened.
- Unit tests:
  - *Open preview*, and `source` actions;
  - the browser command on each platform's branch;
  - the line being edited;
  - a build without the preview;
  - the recorded reads, the page request and the project store.
- README: the preview.
- `browser.rs` chooses the command by the OS's name, `std::env::consts::OS`, so one test covers every platform's command. The first CI run fell to 98.99% line coverage with only this machine's branch tested.
- `cargo make --time-summary ci` passes in 264 s, at 99.02% line coverage.
