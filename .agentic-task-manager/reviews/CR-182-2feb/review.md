+++
id = "01a21bd3-461a-7798-a0d7-9d7d4de12feb"
number = 182
title = "Auto-import for a code block’s language"
status = "approved"
tasks = ["CMD-435"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T07:06:00Z
updated = 2026-11-27T07:09:15Z
+++

Auto-import for a code block's language, with option A for the processor (the answer on the task): a new hint subject on every fence's language.

## What to look at

- **The processor: `Subject::Language { language, renderer, component }`** (`hints/language.rs`, a module of its own). Every fenced code block's language has it, an empty one too (the caret right after the backticks), `compmd` examples' too. `renderer` and `component` are the code renderer the language selects; `None` when none renders it, or two do (F023). The completions are the languages the document's renderers render, as before. Before, a fence's language had a hint only when a renderer rendered it, and it was a `Subject::Component`, so a language completed as if it were a component name. Go to definition follows `component`, as it did.
- **WebAssembly and the Developer Tools:** `HintSubject`'s `language` kind; the hint line names the renderer as a component's, or says the language shows as code, with the languages as its buttons.
- **Completion:** on a language, the languages the known packs' code renderers render (their signature's `renders`, `PackComponent::languages`), each importing its renderer, YAML, TOML or a new frontmatter, as a component's import does (`import_edit::adding_import`); one the document already renders is offered once, without an import; two packs rendering one language are both offered. The component import and the language import now share one builder.
- **The quick fix** (`code_actions/language_imports.rs`): anywhere in a code block whose language no renderer the document names renders but a known pack's does, *Import `<pack>` to render this block*, one for each pack; no diagnostic with it. It finds the block in the processor's tree and asks the hint at its language for whether anything renders it. Finding the language's column on the opening line (past the fence and its spaces) is a few lines, the same rule as the processor's `language_at`, which is crate-private.
- **Q4:** a pack the site can't load is imported as any other; the import's warning then offers its registry (the existing `registry_fix`), so nothing new was needed for it.
- **Hover:** the renderer as a component's hover; a language nothing renders, "No renderer here renders `sh`: the block shows as code".
- **Docs:** the language server's design (decision 7, auto-import, the quick fixes), the processor's positional hints, the server's README.

## Tests

Processor: the language's hint on a rendered and a plain block, empty, under `~~~`, in the fence (none), an example's. Server: completion (two packs, YAML, TOML, no frontmatter, a language already rendered), the quick fix (on the language and in the code inside a container, outside, YAML and TOML, a rendered, an unknown and an empty language), hover. Developer Tools: the hint line.

## Checks

`cargo make ci` green (273 s; packages 210 s, coverage 44 s), lines 99.06%.
