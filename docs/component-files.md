# A component's files

- **Status:** Approved (2026-12-07, CMD-631, CR-389). Option B of the maintainer's choice: a param that names a
  file, resolved as a destination and delivered as images are. Not built yet: the spec change comes first.

A component sometimes draws from a file that the document links: a Guitar Pro tab, a PDF, a spreadsheet to attach, a
web page. A strict frame fetches nothing (spec §15), and data imports read only YAML,
JSON, CSV and CompMD files (§8.6), so today no component can. Images already have the model this needs: the processor
resolves the address relative to whoever wrote it, the tree names every image, and the host fetches each one and hands
the frame its file, under the reader's consent for a remote site. This note gives components the same.

## Terms

- **A file param** is a param a signature declares `file` (or `file?`). Its value is a destination: the address of a
  file, written as a link's is (`src=./songs/wonderwall.gp5`). The component receives the file, never the address.
- **A page param** is a param a signature declares `url` (or `url?`). Its value is a destination too, resolved and
  consented to as a file param's, but the component shows it in a frame of its own (a web page) rather than reading
  it.
- **The file value** is what a component's `context.params` holds for a file param: a web platform `File` (name,
  type, size, `arrayBuffer()`, `text()`), whose contents the host fetched.
- **A file's details** are what a component that doesn't read the file gets instead (`read: false`, decision 8): its
  `name`, `type`, `size` and `modified`, which the host learns without fetching the contents.
- **The use's files** are the files a use's file params name, after resolution. A frame gets those and no others.

## Decisions

1. **Two new declaration types, `file` and `url`** (§7.3's grammar), each optional with `?`, neither with a default:
   a default would name a file of the pack, which a pack ships as its own anyway. `input<file>` is F037: a file is
   not an input's value.
2. **A file param's value is resolved as a destination** (§8.6 and §12.3): relative to the file it is written in, so
   a pack's definition body passing its own `./font-sample.pdf` gives the pack's file, and a caller's
   `src=./minutes.pdf` gives the caller's. A value that starts with an interpolation of a param is the caller's, as
   for links. `../` beyond the root is F026. A pack's file is written by its place with `pack: true`; a file of the
   processed document's root folder relative to the processed document. `https://` and the host's own schemes
   (`app:`) pass as written. A value given by an expression (`src=(md.data.files[0])`) resolves against the document
   that wrote the expression.
3. **The tree marks it.** The param's entry in the expanded tree gains `destination: "file"` or `"url"`, and
   `pack: true` for a pack's file: `{"key": "src", "breakpoint": null, "value": "../songs/wonderwall.gp5",
   "destination": "file"}`. A renderer finds the use's files from the tree alone, as it finds images.
4. **The host fetches, the component reads.** Before `mount`, the renderer gets each of the use's files as it gets an
   image's (`PageImages`, `hostImages`): a registry pack's file the host holds; the file the host's document folder
   gives for a relative one (CMD-614's resolver); one of the host's own schemes from the host; any other fetched
   without credentials or a `Referer`. The component's `context.params.src` is a `File`, or the file's details for
   one declared `read: false` (decision 8). Until every file is there,
   the use shows its fallback, as any component not drawn yet does (§7.4); `update` gets a new `File` when the
   param's value changes.
5. **A remote file asks the reader first**, with the images' and the data's answers (spec §15, *Privacy*; [remote
   images](remote-images.md)). Refused, the use shows its fallback and a button, "Show files from example.org", as a
   refused image does; no diagnostic, since it is the reader's choice.
6. **A frame gets its use's files and no others.** The parent serves a frame only the files its use's file params
   name, as `PageImages` serves a page frame only its trees' images. A component can't read another use's file, the
   document's other files, or anything by an address it makes up.
7. **A file that can't be had shows the fallback, with a warning.** Missing, not found, larger than the cap or of a
   type the param doesn't accept: the use shows its fallback and the renderer reports a new warning (W1xx, *file not
   available*), naming the param and why. An optional file param (`file?`) with no value gives the component
   `null`; one whose file can't be had shows the fallback too, since the author named a file.
8. **Size: a file read is capped; a file only offered is not.** A file param is read by default: the host fetches
   it and the component gets a `File`, capped per file at 25 MB by default, the host's to change. A signature that
   only shows a file and offers it to the reader declares `read: false` in the long form
   (`src: {type: file, read: false}`): the component gets the file's details, never its contents, and the host never
   fetches them for it. It learns the details from its document folder, from the pack's file, or with a `HEAD`
   request for a remote one, which asks the reader first as a fetch does (decision 5). Such a file has no cap of the
   renderer's: offering it (decision 10) is the browser's download, which writes to disk as it comes. A host MAY set
   its own limit for it. A larger file than a read cap shows the fallback with the warning of decision 7. A component
   that streams (a long video) is not this note's: a read file param is read whole.
9. **Types: what a signature accepts, in its long form.** `accept` lists media types or extensions, as HTML's file
   input does: `{type: file, accept: [application/pdf, .pdf]}`. A file's type is the `Content-Type` its host or server
   gives, else its extension's; a file of another type is decision 7's warning. Without `accept`, any type.
10. **Downloads are the processor's.** A strict frame can't save a file, and shouldn't be able to make the reader
    save anything. The host contract gains `open(param)`: the processor offers the reader the file of that file param
    (a save, or the browser's own viewer), only for a file param of that use and only from a reader's click in it.
    `embed-file`'s button calls it. The host saves the file from where it is (its URL, or the folder's file), never
    from bytes the frame holds, so a read and an unread file param are offered the same way.
11. **Print waits for the files**, since a use isn't drawn until they are there (decision 4); a component that draws
    from its file later calls `busy` (§7.4) as now.
12. **Processing alone reads no file.** The processor resolves, marks and checks the path's place (decision 2), but
    never reads a file param's file: rendering does. A processor that has the project's files (the CLI, an editor)
    SHOULD report a new warning (W1xx, *no such file*) for a local file param naming no file, at the value, as a
    typo's help. A plain Markdown renderer shows the fallback, which a component of files writes as a link
    (`::embed-pdf[The November minutes](./minutes/2026-11.pdf){src=./minutes/2026-11.pdf}`).
13. **Static output copies the files.** A host that writes a document out as files (a site's build) copies the use's
    files as it copies images (§12.3), so the page reads them from its own folder.
14. **Editors resolve them as images.** The preview gets a file param's file from the document folder it uses for
    images; a change to the file draws the use again. Completion offers paths after `src=` for a file param.
    *Built (2026-12-07, CMD-635):* the preview's server watches the files it served the page. Once a file's size and
    time have been still for half a second, it sends the page a `files` event with the file's path. The page passes it
    to `View.filesChanged`, and the images and uses that read the file ask for it again, in both page modes, keeping
    what they show until the new file is there. A file that changes without the page having asked for it isn't
    watched: nothing shows it.
15. **A page param shares 2, 3 and 5, not 4.** A `url` param is resolved and marked as a file param, but never
    fetched into the component: the component shows the address in a frame of its own. The type comes with this spec
    change, so the model is one change; how that frame is made and what its policy allows is the provider embeds'
    frame's design (CMD-332), which `embed-page` follows. Its consent is that design's too (its decision 9): a strict
    or permissive component gets the address with no question, the reader's click in its box being the consent; a
    trusted one gets it after the reader allowed its site.
16. **Data imports stay as they are.** A data import gives values to expressions; a file param gives a component
    something to draw. A CSV a table shows stays a data import.
17. **A code block's text from a file is not this note's.** A code renderer (Mermaid, alphaTex) takes its text from
    the block. Reading any code fence's text from a file would be a change for every code block, not a file param of
    one component; it is left for later, if it is needed.

## What it gives the components waiting for it

```markdown
::guitar-tab[Wonderwall, the intro](./songs/wonderwall.gp5){src=./songs/wonderwall.gp5}

::embed-pdf[The November minutes](./minutes/2026-11.pdf){src=./minutes/2026-11.pdf}

::embed-file[The budget, as a spreadsheet](./budget.xlsx){src=./budget.xlsx}

::embed-page[The ferry timetable](https://example.org/timetable){src=https://example.org/timetable}
```

| Component | Declares | Reads |
| --- | --- | --- |
| `guitar-tab` (CMD-330) | `src: file?`, `accept: [.gp, .gp3, .gp4, .gp5, .gpx, .musicxml, .xml]`, and `renders: alphatex` for text | `arrayBuffer()` into alphaTab |
| `embed-pdf` (CMD-629) | `src: file`, `accept: [application/pdf]` | `arrayBuffer()` into pdf.js, drawn in its strict frame |
| `embed-file` (CMD-628) | `src: {type: file, read: false}` | its details; `open("src")` from its button |
| `embed-page` (CMD-630) | `src: url` | the address, in CMD-332's frame |
| `before-after` (CMD-266) | `before: file`, `after: file`, `accept: [image/*]` | each as a `blob:` URL in an `img` |

### Images in a component written in code

Decided 2026-12-08 (CMD-266), with the maintainer: a component written in code gets an image as a file param with
`accept: [image/*]`, with no rule of its own. A strict frame's policy loads images from `blob:` (spec §15, rule 2), so
the component makes the `File` a `blob:` URL (`URL.createObjectURL`) and shows it in an `img`, revoking the URL when
the drawing goes. What that gives:

- **The images the writer named, and no others.** The frame gets the use's files only (decision 5): a component can't
  read another image of the document, another post's, or one it guesses the address of.
- **The images' rules, unchanged.** The document's folder, the pack's files and the host's schemes, and a remote
  image only once the reader allows its site (§15, *Privacy*); until then the use shows its fallback with the way to
  allow it, as an image does. Both page modes deliver the file the same way.
- **Not a slot's images.** A `compmd` definition (`figure`, the card gallery) draws the document's own images, in the
  page; a component in a frame gets only its params' files. Handing a slot's images to the frame is left out.

## Gaps, listed up front

- **The frame gets a handle; reading it makes a copy.** Proposed: the parent sends each frame a `File` by
  `postMessage`, which passes a handle to bytes the browser keeps, not the bytes, so five frames given one 25 MB PDF
  share one copy until they read it. A frame that reads it (`arrayBuffer()`, `text()`) gets the bytes in its own
  memory; a component that only shows a name and a size (`embed-file`) never does. Rejected: a buffer frames share
  (`SharedArrayBuffer`) needs the host's page cross-origin isolated, which a host can't be made to be; a file system
  handle is Chromium's alone and tied to an origin a strict frame doesn't have; a transferred `ArrayBuffer` moves
  without a copy, but to one frame only, and is gone from the parent. Measure it with the performance KPIs.
- **Print of a large PDF** draws every page before printing; `embed-pdf` decides what it prints (its first pages, or
  all), as `print` already lets a component choose.
- **A host with no network and no folder** (an editor showing an unsaved document) has no file to give: the fallback
  and the warning of decision 7 show, which is right but should say why.
- **Moving a document** breaks its relative file params as it breaks its images; nothing new.

## Changes, once approved

- **Spec:** §7.3 (`file`, `url`, `accept`), §7.4 (the file value, `open`), §12.3 (the tree's `destination`, static
  output copying the files), §15 (a frame's files, remote files asked about), two warnings; the changelog; conformance
  cases for resolution, the tree, the types and the warnings.
- **Processor:** resolving and marking file and page params; the warning of decision 12 in the CLI and the language
  server.
- **Render and sandbox:** a use's files gathered from the tree, fetched under the image rules, served to its frame
  only, `open`, the refused file's button, the warning of decision 7.
- **Editors and packs:** completion for file params; then CMD-330, CMD-628, CMD-629 and CMD-630 on top.
