+++
id = "01a21e1a-dffd-764e-8c49-e6404594a1bf"
number = 192
title = "Wiki links and passage links"
status = "approved"
tasks = ["CMD-455"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T17:43:27Z
updated = 2026-11-27T18:23:08Z
+++

Task 5 of [links and headings](docs/language-server.md#links-and-headings) (decision 15, Q11, Q12): wiki links and passage links.

## What to look at

- **The processor (Q11):** `ParseOptions::wiki_links`, the host's opt-in for a file opened as plain Markdown without an `md` key; it is ignored for a CompMD document, which opts in only with `md.syntax`, and for one made plain by F001 or F033. `Processor::has_wiki_links()` says whether a document has them (completion asks it).
- **The fork:** the undefined references (CMD-453) left out a label with an unescaped bracket: the outer pair of `[[Gone]]` was reported as the label `[Gone]`, which no definition can define. Found because `[[Gone]]` in a `.md` file without wiki links gave two warnings.
- **`links/wiki_target.rs`:** a page is a project file by its name without `.comp.md` or `.md`, any case, the nearest to the document first; a page written with folders names the file whose path ends with them; `[[#Heading]]` is the document's own. A heading is named by its text, any case, or by its anchor.
- **`links/passage.rs`:** `#:~:text=[prefix-,]start[,end][,-suffix]`, percent-decoded, the first match of `start` (through `end`) after `prefix` and before `suffix`, spaces allowed between. `Target` gains the passage, and a passage alone leads to the document.
- **`links/wiki_links.rs`:** the switches (`markdown.wikiLinks`, `links.enabled` and `links.wiki`), kept by the project index. The index reads `.md` files with them, and the workers read them from it, both to parse and to know whether to warn about wiki links. When `markdown.wikiLinks` changes, the index reads its files again, but not the open ones (their workers index them), and every document is processed again.
- **The features:**
  - go to definition: to a wiki link's page or heading, and to a passage's match;
  - hover: wiki links included;
  - references: a heading's wiki links across the project;
  - rename: a heading's wiki links get its new text, or its new anchor where they wrote the anchor; a renamed file's wiki links get its new name (its path from the root where the link wrote folders), and a move that keeps the name leaves them;
  - completion after `[[` (`wiki_completion.rs`): pages by name, each once, and after `#` headings by text, only in a document that has wiki links;
  - the warning: a passage that matches nothing, a wiki page or heading that isn't there. A missing page is warned about only once the index has read the root (`ProjectIndex::is_read`), so a document opened early isn't full of false warnings.
- **Settings:** `links.wiki` (`true`) on `LinkSettings`; `markdown.wikiLinks` (`false`).
- The server's README and one phrase in the design (how a heading is named).

## Open points

- **Passages match case and all.** A browser matches a text fragment in any case. Say if the editor should do the same.
- **The preview** of a `.md` file doesn't get `markdown.wikiLinks`: it renders through the WebAssembly package, whose request has no such option, so `[[Page]]` shows as text there. I can add it as a follow-up.

## Checks

- Unit tests for each part and for the features on a project on disk.
- A protocol test: a `.md` file's wiki links followed once `markdown.wikiLinks` is on, until `links.wiki` is off.
- The fork's tests.
- `cargo make ci` green: 99.02% of lines, 4 min 30 s.

The fork's commit is 554df51 (branch `compmd`), not pushed; this repository's pointer to it is ab855f9f.
