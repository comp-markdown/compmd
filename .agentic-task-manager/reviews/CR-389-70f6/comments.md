## docs/component-files.md:103-104 · round 1 · t1
> - **A file's bytes cross a frame's boundary each time it is drawn.** `postMessage` clones a `File` without copying
>   its contents in Chrome and WebKit, but a 25 MB PDF in five frames is five handles to one file, not one: measure it

- [x] **Hakan Serce** · 2026-12-07T17:44:31Z · c1
  isn't it possible to pass a handle to a memory buffer or a file handle (within security restrictions) to the frame?
  - **claude:b9a31f8c** · 2026-12-07T17:45:01Z · c2
    Yes, and that is what decision 4 does: a `File` is that handle. The browser keeps the bytes, and `postMessage` passes the handle, not a copy, so five frames given one PDF share one copy. My gap said it badly; it now says so.

    The copy comes only when a frame reads it (`arrayBuffer()`), into that frame's own memory. The ways around that don't fit a strict frame:
    - **A shared buffer** (`SharedArrayBuffer`) needs the host page cross-origin isolated, which we can't require of hosts.
    - **A file system handle** exists only in Chromium and is tied to an origin, which a strict frame doesn't have.
    - **A transferred `ArrayBuffer`** moves without a copy, but to one frame only.

    So: a handle to every frame, and a copy only in the frames that read it. Fixed in 8672665.
    - **Hakan Serce** · 2026-12-07T17:46:16Z · c3
      what is the proposed option here?
      - **claude:b9a31f8c** · 2026-12-07T17:46:44Z · c4
        Proposed: the parent sends each frame a `File` by `postMessage`. That passes a handle, not the bytes, so every frame given the same file shares one copy. A frame copies the bytes into its own memory only when it reads them (`arrayBuffer()`, `text()`); `embed-file`, which only shows the name and size, never does.

        The three others are rejected: a shared buffer, a file system handle and a transferred `ArrayBuffer`. The gap now says "Proposed" and "Rejected" (8b7914e).
        - **Hakan Serce** · 2026-12-07T17:47:16Z · c5
          good

## docs/component-files.md:118 · round 3 · t2
> 1. **Mermaid:** is "Mermaid diagrams" a diagram kept in its own file (`src=./booking.mmd`), as this note reads it, or

- [x] **Hakan Serce** · 2026-12-07T17:48:42Z · c6
  Nothing special for Mermaid, let's drop mermaid from file parts here. If we want to generalize we can make code from file (for all code fences, not just mermaid), but that is not really a high priority. We can come back to this if needed. Let's drop for now.
  - **claude:b9a31f8c** · 2026-12-07T17:49:11Z · c7
    Dropped: the intro, the table row and the open question no longer mention Mermaid, and the open questions are renumbered 1 to 3. A new decision 17 records that a code block's text from a file (any fence, not only Mermaid) is left for later, if it is needed.

## docs/component-files.md:120 · round 4 · t3
> 2. **The cap:** 25 MB by default, the host's to change?

- [x] **Hakan Serce** · 2026-12-07T17:51:10Z · c8
  For many typical uses where components read it, the cap makes sense, but for attachments where we just let the user see the type/name/size of the file maybe with some metadata and then let them download this can be a separate larger limit. So maybe separate readable vs downloadable, does this fit into the model?
  - **claude:b9a31f8c** · 2026-12-07T17:51:56Z · c9
    Yes, it fits. Downloads were already the host's (decision 10), so an attachment never needs its bytes in the frame. Added in decision 8:

    - **Read by default:** the component gets a `File`, with the 25 MB cap.
    - **`read: false`** in the long form (`src: {type: file, read: false}`): the component gets the file's details (`name`, `type`, `size`, `modified`), never its contents, and the host never fetches them. It learns the details from its folder, from the pack's file, or with a `HEAD` request for a remote file. That request still asks the reader first, since it tells the site the page was opened.
    - **No renderer cap for an unread file:** `open("src")` is the browser's download, which writes to disk as it arrives. A host may still set its own limit.
    - `open` saves from where the file is (its URL or the folder's file), so read and unread files are offered the same way.

    `embed-file` declares `read: false`. Terms, decisions 4, 8 and 10, the table and open question 1 are updated.
    - **Hakan Serce** · 2026-12-07T17:52:58Z · c10
      good, 25 MB default is fine then for readable files
      - **claude:b9a31f8c** · 2026-12-07T17:53:13Z · c11
        Settled: 25 MB for read files. The question is gone from the open ones; two are left.

## docs/component-files.md:133 · round 6 · t4
> 2. **`url` in this spec change, or with CMD-332?** Decision 15 declares the type now and leaves its frame to CMD-332.

- [x] **Hakan Serce** · 2026-12-07T17:53:26Z · c12
  we can do it now
  - **claude:b9a31f8c** · 2026-12-07T17:53:43Z · c13
    Settled: decision 12 stays as written, the warning in the processor when it has the project's files (the CLI, the language server). One open question left: `url` now or with CMD-332.
  - **claude:b9a31f8c** · 2026-12-07T17:54:55Z · c14
    Corrected: this was for `url`, and the warning is a yes too. Both settled: `url` comes with this spec change (decision 15), the warning stays (decision 12). No open questions are left.
