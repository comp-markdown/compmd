# State a component keeps

- **Status:** Proposed (2026-12-19, CMD-17). Decisions 1, 9 and 10 settled with the maintainer on 2026-12-19; the
  rest follow from them, for review. Builds on [a component's files](component-files.md). The spec change comes with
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
   writable: boolean,                                // whether the host writes this use's state files (below)
   ```

   The host writes `contents` to the use's state file of `param`, a writable file param of that use, and fulfils the
   promise once it is written. It rejects, writing nothing, when `param` isn't a writable file param of the use, when
   `writable` is `false`, when the contents are larger than the host's cap for a read file (25 MB unless the host sets
   another, as for reading), or when writing fails. The component keeps its own state either way, and SHOULD say so in
   its box when a save is rejected.
5. **Only after the reader has acted in the box.** The host accepts a save only after a reader's click, touch or key
   press in the component's box since `mount`, and never while `mount` or `update` runs: a component can't rewrite its
   file because it was shown. One action allows the saves after it, so a drawing saves as the reader draws, at its own
   pace (Excalidraw's `onChange`, debounced), with no click per save.
6. **A file not there yet is an empty state.** A writable param whose file doesn't exist gives the component `null`,
   with no W133 and no W134 (the language server's missing file): the first save creates it. So a writer starts a
   drawing by naming its file. A file there that can't be read (too large, of a type `accept` doesn't list) is W133,
   as any file param's.
7. **A host that doesn't write says so up front.** `writable` is `false` where the host keeps no file: a static site
   built from the document, a viewer of someone else's document, a print, a processor with no folder. The component
   then shows its state read-only (Excalidraw's `viewModeEnabled`), and its saves reject. Whether a host writes is its
   own choice, per document: an editor's preview and an application's own documents do, a site's reader doesn't.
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
- **In the editor's preview** the host writes the file in the document's folder (`writable: true`); the drawing is
  versioned with the post.
- **On the blog**, built from the folder, the reader sees the drawing as it was saved, read-only (`writable: false`),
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
- **Two views of one file** may overwrite each other in a host that lets the last save win (decision 9). Hosts that
  show one file twice SHOULD refuse a stale save; the spec leaves it to them.
- **Large drawings.** An Excalidraw scene with pasted images can pass 25 MB; the cap rejects the save, and the
  component says so (decision 4). Measured with the pack (CMD-18).
- **Undo across saves** is the component's (Excalidraw's own history), for as long as it is mounted; reopening the
  document starts from the saved file.
- **A file of the document a pack shouldn't write**, of a kind the pack's `accept` lists (another `.excalidraw` file
  of the folder, named by the author): the component writes only the file the use names, which the author chose.

## Changes, once approved

- **Spec**, with the next revision (CMD-806 is the dirty spec it joins): §7.3 (`write`, and W127 for its misuses),
  §7.4 (`save`, `writable`, a writable param's missing file as `null`, a changed file as an update), §8.7 (the
  sentence on components' outputs), §15 (rule 1, and what `save` costs), F009 for a writable param's remote or pack
  destination; the changelog; conformance cases for the declarations, F009 and W127.
- **Processor:** checking `write`, F009 and W127; no W134 for a writable param's missing file in the language server.
- **Render and sandbox:** `save` and `writable` through the frame's protocol, kept to the use's writable params and
  to after a reader's action, the host's writer (a folder in the editors' preview, none on a static site).
- **The Excalidraw pack** (CMD-18) on top.
