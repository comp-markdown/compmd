## crates/processor/src/parse.rs:45 · round 1 · t1
>     pub markdown: bool,

- [x] **Hakan Serce** · 2026-11-27T07:32:08Z · c1
  compmd is also markdown, rename this field to be clear: plain_markdown could be a better one
  - **claude:89a77ee9** · 2026-11-27T07:41:52Z · c3
    Renamed: `ParseOptions::plain_markdown`, and `plainMarkdown` in the WebAssembly request and the preview's request. The server's names say the same: `plain_markdown_file.rs`, `is_plain_markdown_file`, `Asked::plain_markdown_file`. The settings keep their approved names (`markdown.enabled`, `render.markdownFiles`).

## crates/processor/src/parse.rs:122 · round 1 · t2
>         compmd = false;

- [x] **Hakan Serce** · 2026-11-27T07:33:07Z · c2
  why in one, you have markdown (to mean plain markdown) and here compmd, why don't you use the same name, same flag?
  - **claude:89a77ee9** · 2026-11-27T07:41:53Z · c4
    They were two values: the option says how the file is opened, and the syntax flag says what the document turned out to be. They differ when a `.md` file has an `md` key (opened as plain Markdown, read as CompMD), and for F001 or F033 (opened as CompMD, read as plain). Both are named `plain_markdown` now: the syntax's flag, `Parsed::plain_markdown()` and `Processor::is_plain_markdown()` (it was `is_compmd`), with the conditions turned around to match.
