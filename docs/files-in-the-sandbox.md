# A use's files in the renderer and the sandbox

- **Status:** Approved (2026-12-07, CMD-634, CR-394); built in CMD-634. How `@compmd/render` and `@compmd/sandbox` build [a component's
  files](component-files.md), which spec §7.4, §12.3 and §15 settle: what a component gets, and when. This note
  settles how the files reach it in both page modes, and how `open` is kept to a reader's click.

## Terms

- **A file answer** is what a host gives the renderer for one file param: the `File`, the file's details (`read:
  false`), `{ refused: origin }` when the reader hasn't allowed its origin, or `{ unavailable: why }`, `why` one of
  `missing`, `type` (not a type `accept` lists), `too-large` (over the cap of a read file).
- **The cap** is the largest file read for a component, 25 MB unless the host sets `fileCap` (in bytes).
- **A file's name** is the last segment of its destination's path, percent-decoded (`wonderwall.gp5`).

## Decisions

1. **The renderer asks a `FileSource`, as it asks an `ImageSource`.** `SurfaceOptions.files` is
   `(param: FileParam) => Promise<FileAnswer>`, `FileParam` being the tree's marks: `{ url, pack, accept, read }`.
   `mountComponent` gathers a use's `file` params from the tree (`destination: "file"`), shows the fallback until every
   answer is in, then mounts with each param's value replaced by its `File` or details; an optional one with no value
   is `null`. A `url` param asks the image gate only: its value is the address once its origin is allowed. Without a
   `files` source, a use with a file param shows its fallback with W133 (`missing`): the host gives no files.
2. **W133 is a component error.** `ComponentError.reason` gains `"file"`, with `param` and `why`; the sandbox's
   `diagnosticOf("file")` is W133. The fallback stays until the next update with a new value, or an origin allowed.
3. **Refused, the fallback and a button.** A `{ refused }` answer shows the fallback with "Show files from
   example.org", which calls the surface's `allowOrigin`, as a refused image's button does. The renderer's list of
   refused images keeps the uses too, so `images-allowed` (frame mode) or the gate (host mode) asks their files again.
   No W133. In host mode the host's page asks before it frames a use, so the fallback and its button are in the host's
   page. A use in a permissive frame's slot gets its files with that frame's part: its button sends `allow-origin`,
   which H takes only for an origin that part's files were refused for, and not again within a minute of a refusal (as
   for images); once allowed, H sends the part again with its files answered anew, then `images-allowed`, and the
   frame's region asks again (`Region.imagesAllowed`).
4. **The host's page gets every file; frames never fetch.** Both modes answer through one class in the sandbox,
   `HostFiles`, in the host's page, in `PageImages`' order: one of the host's own schemes from the `file` the host
   gives with its schemes (`OwnImages.file`, which gives any file of them, not only images); a registry pack's file the host holds; the file the host's document folder
   gives (`DocumentFolder.file`, which gains the kind `file`); else fetched once the gate allows its origin, without
   credentials or a `Referer`.
5. **Frame mode: the page frame asks, as for images.** P sends `file {id, param}` for a file param of its page, the
   param as the tree marks it; H answers `file-given {id, answer}`, only for a file param of the trees and splices it
   sent P (a `SentNodes` of the keys of `fileSources(nodes)`, beside `imageSources`; a key is what decides the answer:
   destination, `read`, `pack`, URL and `accept`), so code in P can't ask for anything else.
6. **Host mode: a use frame gets its files with its part.** H answers the use's file params before it sends `part`,
   and sends them in it: `part {node, inputs, files}`, `files` by the key of decision 5. U never asks, so there is no message a
   use's code could send for another use's file. A trusted component in the host's page gets them from the same
   `HostFiles`.
7. **Type and cap are checked in the host's page.** A file's type is the response's `Content-Type`, else the type its
   host gives (`Blob.type`), else its name's extension's (a short table: `.pdf`, `.gp*`, `.musicxml`, `.xlsx`, …).
   `accept` matches a media type exactly or by `type/*`, or an extension against the name. For the cap, a
   `Content-Length` over it is `too-large` without reading; otherwise the body is read as a stream and dropped once
   it passes the cap. A file the host gives is checked by its `size`.
8. **Details without the contents.** For `read: false`: a host-given file's or held pack file's `size`, `type` and
   `lastModified` (a `File`'s, else `null`); a remote one by a `HEAD` request, after the gate as for a fetch:
   `Content-Length`, `Content-Type`, `Last-Modified`. The size is `null` when the host can't tell it (2026-12-11,
   CMD-677): no `Content-Length`, a `Content-Encoding` other than `identity` (a compressed answer's length isn't the
   file's, and a browser always asks for compression), or an answer from another origin, whose `Content-Encoding` a
   page can't read (it isn't a CORS-safelisted header). Before, a size the server didn't give was `0`, and a
   compressed answer's length was taken for the file's.
9. **`open` goes to the host's page, which checks the click.** The component's `open(param)` sends `open {param}`, the
   file param as the tree marks it. H acts only when (a) it is a file param of what it sent that frame (U: of its use),
   and (b) its own window has a transient user activation
   (`navigator.userActivation.isActive`): a click in a frame activates its ancestors too (HTML's *user activation*),
   so a frame's code can't fake it, and a click elsewhere on the page doesn't count for long (Chrome about 5 s, WebKit
   1 s). It then calls the host's `openFile(url, name)` when given, else offers it itself: a host-given or held file,
   or a same-origin one, as a download from a `blob:` URL of a fresh copy with the file's name; a remote one as the
   host's page opens a link (the URL shown to the reader first, spec §15 rule 4). Never the frame's copy.
10. **Settling waits for the files.** A use waiting for its files is a use not drawn yet, so `settled` and print wait
    for it as for any other (§7.4); a refused or unavailable one has drawn its fallback.

## Gaps, listed up front

- **A click in a frame of another use** also activates the host's page, so within that second a use could `open` its
  own file after a click elsewhere. It can only offer its own use's file, which the reader sees offered; that is
  accepted, not closed.
- **A remote file's download** opens the URL as a link does: the browser decides whether it saves or shows it, since
  `download` doesn't apply across origins. A host that wants a save every time gives `openFile`.
- **Streaming a file larger than the cap** isn't offered (component-files.md decision 8).
- **Extensions' types** are a short table, not the whole of the media types' registry; a server's `Content-Type`
  comes first, and `accept` can list extensions.
- **An optional file param with no value** has no value in the tree, so it reaches the component as `undefined`, not
  the `null` decision 1 says: the renderer has the tree's marks, not the component's declaration. Found while building;
  the processor could mark it in a later change.

## Changes

- `render`: `FileSource`, `FileParam`, `FileAnswer`, `ExpandedParam`'s `destination`, `pack`, `accept`, `read`;
  `mountComponent` waiting for the files; `ComponentError`'s `file`; the refused file's button; `fileSources(nodes)`;
  `fallbackMessage`, which words W133 for both modes; `Region.imagesAllowed`.
- `sandbox`: `HostFiles` (fetch, cap, type, details, `open`); `OriginRequests`, the minute's limit on asking again,
  shared with images; the messages `file`, `file-given` and `open`, and
  `part`'s `files`, in `messages.ts`, the schema and [the protocol](sandbox-protocol.md); `diagnosticOf("file")`;
  `createSandbox`'s `fileCap` and `openFile`.
- Tests in Chrome and WebKit, both modes: a pack's file, a folder's file, an own scheme's, a remote one asked about
  (refused shows the button, allowed draws); `read: false` with no fetch of the contents; the cap; `accept`; a frame
  that asks for a file it wasn't sent, or another use's, gets none; `open` without a click is ignored, with one offers
  the file; W133 for each `why`.
- Docs: the sandbox README, the Developer's Guide's chapters on trust and the diagnostics (W133 is reported then).
