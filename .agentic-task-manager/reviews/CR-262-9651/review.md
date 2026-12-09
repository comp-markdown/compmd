+++
id = "01a230e2-2c92-71eb-927a-10bea4569651"
number = 262
title = "Language server: known packs from the pack index"
status = "approved"
tasks = ["CMD-510"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T09:14:18Z
updated = 2026-12-01T16:49:25Z
+++

I12 of the pack index: the language server offers the packs a pack index lists, for names nothing gives a document.

- **`compmd::tree::Signature::from_json`** (processor, `tree/signature_json.rs`) reads a signature back from the JSON the parse tree writes, which is what an index's entry holds (companion §6.4). The test is a round trip: every signature the parser makes, written as JSON and read back, writes the same JSON again. Malformed JSON is `None`, and a test covers each way it can be malformed.
- **`pack_index`** (language server; client, cache and reader in modules of their own):
  - It reads `packs.json`, then each listed pack's newest entry, and gives `PackComponent`s: name, import (`@scope/name@1`), the pack's description, and the signature. Built-ins are skipped, since the processor has them.
  - The `ureq` client is its own, not the registry client: an index isn't a registry.
  - The cache is in the user's cache folder (`compmd/index/<root>`). An entry is kept for good. `packs.json` is read again after an hour, and used as kept when the index can't be reached or the network is off.
- **The fetch thread reads the index once for the server**, again after an hour, and sends the components to each document's worker (`Job::Indexed`). What it couldn't read goes to the editor's log.
- **The worker adds the index's components after the project's and the suggested scopes'**, leaving out packs those already offer. So completion, auto-import, the quick fix for an unknown name and a code block's renderer suggestions all offer them, docs included.
- **The `compmd.packs.index` setting** gives the index's root. It defaults to CompMD's, `https://index.compmd.dev/v1/`, and `""` turns it off. `compmd.packs.network: false` leaves only what was kept. Changing the setting reloads every document.
- **`@comp-markdown` is no longer a default suggested scope**, because the index lists CompMD's packs. The suggested scopes are now the project's, then the writer's.
- **Docs:** the language server's design (decision 7, decision 12, the glossary, the features table), its README and its 0.15.0 line, the processor's 0.15.0 line, and the Developer's Guide's settings table.

**Where this differs from the task's words. Please check these:**
- **Not through `Packs::known`.** An entry isn't a release the processor can process: it has signatures, not files. So the index is a source of components beside the processed packs, rather than another `Packs` source.
- **`names.json` isn't read.** Each listed pack's newest entry has every component's signature, which completion needs. Entries are read once and kept for good, so reading them all costs one request per pack, once ever. `names.json` would matter for an index too large to read whole; that can come later.
- **"Hover docs from the imported version's entry"** isn't separate work. Hover on a component of an imported pack already shows its doc from the processor's own read of that version, and completion shows an index pack's docs before it is imported.

**Tests:**
- `signature_json` (4), and `pack_index` (5) against an index served by `tiny_http`: newest versions only, built-ins skipped, what's kept and when it's read again, offline, failures, malformed files, a cache path that would leave its folder.
- `pack_components`: the index's components come last, minus packs already held.
- The server: the index's pack is offered with its import, docs and params; one read a session however many documents ask; no registry is searched for CompMD's packs; network off uses what was kept; `index: ""` offers nothing.
- The suggested scopes' tests are updated for the new default.

Checked: `cargo test -p compmd-lsp --lib` (384) and the processor's new tests pass, clippy is clean, and formatting is applied. The full CI runs before the release.
