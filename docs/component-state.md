# State a component keeps

- **Status:** Proposed (2026-12-19, CMD-17). Decisions 1, 7, 9, 10 and 14 to 19 settled with the maintainer on
  2026-12-19; the rest follow from them, for review. Builds on [a component's files](component-files.md). The spec change comes with
  the next revision of the spec, with the Excalidraw pack (CMD-18).

Some components have state of their own that the document's author doesn't write: the drawing in an Excalidraw
diagram a reader draws in place, the marks on a floor plan. It isn't a param, which the author writes, and it isn't an
input (spec §8.7), which holds a value of a few types for expressions to read and lasts no longer than a render. Today
a component gets params and slots and can `set` its bound inputs (§7.4), so such state has nowhere to live. This note
gives it a place: a file the use names, which the component writes back.

## Terms

- **A writable file param** is a file param ([a component's files](component-files.md)) whose signature declares
  `write: true` in its long form. Its value is a destination as any file param's: `src=./garden-plan.excalidraw`.
- **The use's state file** is the file a writable file param names, after resolution: the one file the component may
  write.
- **A save** is the component handing the host new contents for its state file, through `save` (decision 4).

## Decisions

1. **The state lives in a file the use names** (settled 2026-12-19). The component's state is a file beside the
   document, as an image is, named by a writable file param:

   ```md
   :: excalidraw[Garden plan: the beds, the shed and the paths] {src=./garden-plan.excalidraw}
   ```

   It moves with the document's folder, is versioned with it, and opens in Excalidraw's own app. Rejected: a fenced
   block in the document, which the processor would have to rewrite in the document's source and which a plain
   renderer shows as a long block of JSON; and the host's own storage, keyed by the document, which is lost when the
   document is copied, moved or opened elsewhere.
2. **`write: true`, in the long form, with `accept`.** A signature declares it beside `read`:

   ```yaml
   params:
     src: {type: file, write: true, accept: [.excalidraw, application/vnd.excalidraw+json]}
   ```

   A writable param is read too (`read: false` with `write: true` is W127, `write` ignored). `accept` is required: the
   host writes only a file whose name has one of `accept`'s extensions, so a component can't be aimed at a file of
   another kind. `write` without `accept`, `write` on a type that isn't `file`, or an `accept` that lists `.md`, or
   `.comp.md`, with `write`, is W127 at the value, and the param isn't writable. A pack can never rewrite a document.
3. **The document's own files only.** A writable param's destination is a relative path in the caller's document, or
   a URL of a scheme the host names as its own (an application's `app:`), which the host resolves. An `https:` or
   `http:` URL, or a pack's own file (a literal relative path in a pack's definition body), is F009 at the value: no
   host writes to someone else's server, and a pack's files are published and never change.
4. **`save(param, contents)` writes it.** The host contract (§7.4) gains:

   ```ts
   save(param: string, contents: Blob): Promise<void>, // writes the use's state file of a writable file param (below)
   mode: "edit" | "view",                            // whether the component offers editing and saves (decision 7)
   ```

   The host writes `contents` to the use's state file of `param`, a writable file param of that use, and fulfils the
   promise once it is written. It rejects, writing nothing, when `param` isn't a writable file param of the use, when
   `mode` is `view`, when the contents are larger than the host's cap for a saved file (decision 15), or when writing
   fails. The component keeps its own state either way, and SHOULD say so in its box when a save is rejected.
5. **Only after the reader has acted in the box.** The host accepts a save only after a reader's click, touch or key
   press in the component's box since `mount`, and never while `mount` or `update` runs: a component can't rewrite its
   file because it was shown. One action allows the saves after it, so a drawing saves as the reader draws, at its own
   pace (Excalidraw's `onChange`, debounced), with no click per save.
6. **A file not there yet is an empty state.** A writable param whose file doesn't exist gives the component `null`,
   with no W133 and no W134 (the language server's missing file): the first save creates it. So a writer starts a
   drawing by naming its file. A file there that can't be read (too large, of a type `accept` doesn't list) is W133,
   as any file param's.
7. **The component gets a mode, `edit` or `view`, never why** (settled 2026-12-19). With `edit`, the component offers
   its editing (Excalidraw's tools) and its saves are written; with `view`, it shows its state without them
   (Excalidraw's `viewModeEnabled`), and its saves reject. Every reason a host doesn't write gives `view`, and the
   component can't tell them apart:

   | Reason | For example |
   | --- | --- |
   | the host has no way to write | a static site built from the document, a viewer with no folder |
   | the host's configuration denies the pack saving | a pack the host doesn't trust with it (decision 15) |
   | the document isn't the reader's own | a document from someone else, opened from an email or a download (decision 18) |
   | the use is read-only | its author wrote `read-only=true`, a drawing only shown or one that is done (decision 19) |
   | the host shows a read-only view | a reader's view beside a writer's, a view kept light for speed, a reader without the right to change the document |
   | the document is printed | a print, for its length (§14) |
   | the state file can't be written | larger than the cap, of a type `accept` doesn't list, a destination the host can't write |

   Not telling the component why keeps the host's configuration from a strict component, and leaves one thing for it
   to do: show its state, with or without editing. A use whose component has no writable file param gets `view`.
8. **A changed file comes as an update.** When the state file changes other than by the use's own save (the writer
   edits it in Excalidraw's app, another view saves it), the host gives the component the new file through `update`,
   as for any file param whose file changes. A save of its own isn't sent back.
9. **Conflicts are the host's** (settled 2026-12-19). The spec says nothing about two saves to one file. A host that
   shows one file in two places (an editor's preview and a browser tab) chooses: the last save wins, or it refuses a
   save made on an older file and sends the newer one through `update` (decision 8). The case seen most is one writer
   with two views open; a host that shows documents to several people at once has its own way of merging, which the
   spec doesn't choose.
10. **A plain renderer shows the fallback text** (settled 2026-12-19), as for every leaf (§14): one line, "Garden plan:
    the beds, the shed and the paths". No image is written beside the drawing. A writer who wants a picture in plain
    renderers exports one and puts it in the document as an image.
11. **Full screen is `expand`.** The contract already has `expand(on)` and `expanded` (§7.4): the processor shows the
    box over the window on the reader's click, as the document's content, and the component lays itself out for the
    room it has. A drawing needs nothing more.
12. **The sandbox: one file, its own.** A strict component gets `save` as it gets `open`, for its use's writable file
    params only (§15, rule 1); it still has no network and no storage (rules 2 and 3). What a component can do with
    `save` is write anything, up to the cap, into the file the document's author named, of a kind its `accept` lists:
    it can spoil that drawing, nothing else. §15 says so where it lists what the contract gives.
13. **One direction stays.** Inputs still flow one way (§8.7). A state file is a param's file, not an input: no
    expression reads it, and a save doesn't render the document again.
14. **The reason is for troubleshooting** (settled 2026-12-19). The processor gives the host, for each use in `view`,
    the reason of decision 7's table, and the host's developer tools show it beside the use (`@compmd/devtools`), as
    they show its diagnostics. It never reaches the component. The reader learns why from the host's own interface,
    when the host chooses to say.
15. **Saving is allowed by default, with a cap** (settled 2026-12-19). Where a host writes, in the reader's own
    documents (decision 18), any pack may save, since
    it writes only its use's state file, of a kind its `accept` lists (decisions 2 and 12). The host's configuration
    may deny a pack saving, which then gets `view`, and sets the cap on a saved file, 25 MB unless it sets another, for
    every pack or for one: a save larger than it rejects (decision 4). Low friction by default, the stricter setting a
    switch, as for the other grants of §15.
16. **The mode changes through `update`** (settled 2026-12-19). A host that switches a document between editing and
    reading, and a print, sets `mode` and calls `update` with the same params and slots, as for `scheme` and
    `expanded` (§7.4): the component keeps its state, its history and its zoom. When the mode turns to `view`, a save
    still pending rejects; a print sets `view` for its length and sets back the mode it had.
17. **On a website, the reader views; the writer edits through the site** (settled 2026-12-19). A site that renders
    documents others keep (a code host showing a repository's `README.md`, a blog) gives its readers `view`: they see
    the drawing as saved with the document, and have no right to change it. A site with an editing of its own, its
    writer signed in (a code host's edit of a file), MAY give that writer `edit`, and stores a save as it stores the
    writer's other changes (in a commit, a pull request), through its own scheme (decision 3); how is the site's.
    A reader's own copy, saved in the reader's browser and never in the document (a worksheet each reader draws on),
    is left out (see *Gaps*).
18. **Someone else's document is `view` until the reader says otherwise** (settled 2026-12-19, from case 10 below).
    A host SHOULD give `view` to a document it doesn't hold as the reader's own (one opened from an email, a download
    or another person's folder) until the reader allows editing in the host's own interface, which no document or
    component can reach, as an editor asks before it trusts a folder. A document's author chose its paths: in the
    reader's folder, a document from elsewhere could name another drawing of the folder, of a kind its pack accepts,
    and overwrite it on the reader's first click. What counts as the reader's own is the host's: the documents of a
    folder the reader opened and trusts, those the reader wrote in the application.
19. **The author makes a use read-only with `read-only=true`** (from the maintainer's review, 2026-12-19). A drawing
    is sometimes only shown, sometimes drawn, and sometimes drawn until it is done, then frozen: the author decides,
    per use. Every use of a component with a writable file param accepts `read-only`, a boolean, `false` by default;
    with `true` the component gets `view`, the host refuses the use's saves, and the reason in the developer tools is
    *the use is read-only* (decision 14). Like `alt` and `render` (§7.7), it is the processor's: the component never
    gets it, and a signature can't declare it (F013), so every component with state is frozen the same way, and a
    frozen drawing stays so whatever its pack does. On a use of a component with no writable file param it is F008.
    It can only narrow: `read-only=false` never gives `edit` where the host gives `view`.

    ```md
    :: excalidraw[The plan we agreed on, 3 December] {src=./plan-v1.excalidraw read-only=true}

    :: excalidraw[Next year's plan, still in progress] {src=./plan-v2.excalidraw}
    ```

## Out of scope

- **Live collaboration** (case 4): several people drawing in one drawing at once need it synced stroke by stroke,
  which whole-file saves can't express. A host that offers it does so through its own API, `host`, for permissive and
  trusted packs (§7.4); `save` doesn't stretch to it.
- **A reader's input sent somewhere** (case 9): a signature on a contract, an answer submitted. The reader isn't the
  document's writer, and the document's folder is the wrong place for it: it is a form, a design of its own if it is
  ever needed.

## Use cases, tested

Ten cases, run through the decisions on 2026-12-19:

| # | Case | What happens | Verdict |
| --- | --- | --- | --- |
| 1 | A writer draws a garden plan in an editor's preview, in a folder the editor trusts | `edit`; the first stroke creates `garden-plan.excalidraw` beside the post (decision 6); an edit in Excalidraw's app comes as an update (decision 8) | works |
| 2 | The same post on its static blog | `view` (decision 17); the build copies the file as any file param's; full screen by `expand` (decision 11) | works |
| 3 | The README on a code host that doesn't run CompMD | the fallback line (decision 10); a PNG the writer exports for plain renderers goes stale when the drawing changes | works; the stale picture is a gap |
| 4 | A team wiki with live editing, three people on one whiteboard | whole-file saves lose each other's strokes unless the host merges | out of scope |
| 5 | A class assignment in a learning platform, each student drawing an answer in one document | the document names `app:answers/q3.excalidraw`; the platform resolves its own scheme per student signed in (decision 3), so each has a file, and the teacher's view lists them | works |
| 6 | A print, and a PDF through pandoc | a print gives `view` for its length and waits for the drawing (`busy`); pandoc, with no browser, gives the fallback text | works |
| 7 | One file in two uses: a small one at the top, the drawing below | a save from one comes to the other as an update (decision 8) | works |
| 8 | A pack's floor-plan template, a drawing starting from the pack's layout | the pack's definition passes the caller's `src` (writable) and its own `template` (a read-only file param); with `src` still empty, the component starts from the template | works, with two params |
| 9 | A contract the reader signs | the signer is a reader: `view` on a site, and a signature isn't the document's state | out of scope |
| 10 | Someone else's document, opened in an application that writes the reader's files | without decision 18, `edit`, and its author's path can name another drawing of the folder, overwritten on the reader's first click | works with decision 18 |

## What it gives

A post about a garden, its plan drawn by the reader, in an editor's preview:

````md
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

# Elm Street Garden

The plan for next year, as we drew it in November. Draw on it: it saves as you go.

:: excalidraw[Garden plan: the beds, the shed and the paths] {src=./garden-plan.excalidraw height=480}
````

- **The first time**, `garden-plan.excalidraw` isn't there: the component shows an empty canvas, and the first stroke
  creates the file (decision 6).
- **In the editor's preview** the host writes the file in the document's folder (`mode: "edit"`); the drawing is
  versioned with the post.
- **On the blog**, built from the folder, the reader sees the drawing as it was saved, read-only (`mode: "view"`, decision 17),
  and opens it full screen with the box's control (decision 11).
- **On GitHub**, the line reads as its fallback text.

A meeting's whiteboard, in an application that hosts its notes:

```md
:: excalidraw[The sketch from the 12 December planning meeting] {src=app:files/planning-2026-12-12.excalidraw}
```

The application resolves `app:` and stores the file as it stores the notes' attachments; how it does is its own
(decision 3).

## Gaps, listed up front

- **Naming a new drawing's file is the writer's.** The component can't pick a file name or add a param to the
  document. An editor could offer a code action that writes one (`src=./drawing-1.excalidraw`); left for later.
- **Two views of one file** may overwrite each other in a host that lets the last save win (decision 9). Refusing a
  stale save is the host's choice; the spec says nothing.
- **A reader's own copy** (decision 17, left out on 2026-12-19): a page each reader draws on, a worksheet or a
  tutorial, its saves kept in the reader's browser and never in the document. It needs rules of its own (the copy
  when the document's file changes, a way to start again, privacy), and would add nothing to the contract: the
  component sees `edit` either way. A later design, if a pack needs it. A platform with readers signed in already
  gives each a file of their own through its scheme (case 5).
- **A picture that keeps up with the drawing** (case 3): plain renderers show only the fallback text, and a picture
  the writer exports goes stale. A component saving a preview image beside its state file is a decision for later.
- **Large drawings.** An Excalidraw scene with pasted images can pass 25 MB; the cap rejects the save, and the
  component says so (decision 4). Measured with the pack (CMD-18).
- **Undo across saves** is the component's (Excalidraw's own history), for as long as it is mounted; reopening the
  document starts from the saved file.
- **A file of the document a pack shouldn't write**, of a kind the pack's `accept` lists (another `.excalidraw` file
  of the folder, named by the author): the component writes only the file the use names, which the author chose. In
  the reader's own documents the author is the reader; someone else's is `view` until the reader allows it
  (decision 18).

## Changes, once approved

- **Spec**, in its next minor version, 1.2 (`cargo make spec-revision --release`, with CMD-806's two changes): all of
  it adds, and nothing that works today changes, so the implementation that follows is a minor version too (1.3.0).
  §7.3 (`write`, and W127 for its misuses), §7.7's list of what the processor owns (`read-only`, F008 and F013),
  §7.4 (`save`, `mode` and how it changes, a writable param's missing file as `null`, a changed file as an update),
  §8.7 (the sentence on components' outputs), §14 (a print in `view`), §15 (rule 1, what `save` costs, saving
  allowed by default and the cap a configuration sets, someone else's document in `view`), F009 for a writable param's remote or pack
  destination; the changelog; conformance cases for the declarations, `read-only`, F008, F009, F013 and W127.
- **Processor:** checking `write`, `read-only`, F008, F009, F013 and W127; no W134 for a writable param's missing file in the language server.
- **Devtools:** each use's reason for `view` (decision 14).
- **Render and sandbox:** `save` and `mode` through the frame's protocol, kept to the use's writable params and
  to after a reader's action, the host's writer (a folder in the editors' preview, none on a static site).
- **The Excalidraw pack** (CMD-18) on top.
