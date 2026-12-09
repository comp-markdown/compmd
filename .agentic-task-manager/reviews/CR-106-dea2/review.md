+++
id = "01a20e05-cd99-7570-999c-bcf8697adea2"
number = 106
title = "Processor: root-folder paths checked as pack paths are"
status = "approved"
tasks = ["CMD-283"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T14:46:31Z
updated = 2026-11-24T16:54:01Z
+++

Audit S21, R4 and A5. A root-folder path is now checked the way a pack path is, so `./..\..\secrets.csv` never reaches `Files::file`.

## What changed
- `Origin::File` holds a `FilePath`. `Origin::join` makes one call for both a root file and a pack, and the old `joined` is gone.
- `Origin::join` returns a `PathRefusal` (new, `resolve/path_refusal.rs`) that says why a path names no file:
  - it leaves its root;
  - a name has `\`, `:` or NUL;
  - the document has no place in its root.
  Each is F026 where the path is written: imports, component files, data `from` and `fallback`, and fonts.
- The host's document path (as you decided): `Origin::main(path)` takes a valid `FilePath`. Any other path (`./a.comp.md`, `/docs/…`, `C:\…`, empty) becomes `Origin::Unplaced`. The document is still processed, and each relative path it writes is F026, saying the document's path isn't one. The spec has no code for a bad host path, so F026 ("source unreachable") carries it. The rule is written on `Processor::new` and on the WebAssembly `Request.path`.
- Folder links keep working (as you decided): `FilePath::join_folder` resolves a folder. A link or image destination in a root file that ends with `/`, `.` or `..` is resolved as a folder: `[docs](./)` written in `parts/cards.comp.md` and seen from `posts/harbour.comp.md` is `../parts/`. Imports, data and fonts still name a file. Pack destinations are unchanged.

## Tests
- `FilePath::join_folder`, and a `\` name refused by `join`.
- `Origin`: Windows names, unplaced documents, and folders refused for files.
- Destinations: folders of the root, the root itself, and names with `:`.
- The host: an import with `\`, a file with `:` and data with NUL are F026, and the host's `Files` is asked only for the plain path. A document at each bad host path reads no relative file and is still shown.
