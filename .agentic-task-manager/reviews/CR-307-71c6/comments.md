## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-03T08:48:45Z · c1
  is tehre anything we need to reuse in lezer grammars cel pieces, or is there any duplication there we need to reconsider?
  - **claude:b9a31f8c** · 2026-12-03T08:49:33Z · c2
    Short answer: nothing in this change duplicates the grammars. The CEL token rules, though, are written separately in four places, and they already disagree.

    **Docs and the catalog: no duplication.**
    - The new catalog (`compmd::syntax`) is the one source of the operators' and literals' text.
    - The Lezer package holds no descriptions and no hover.
    - In CodeMirror, the Developer Tools' hover gets that text from the wasm build (`syntaxParts` in `devtools/src/hint.ts`).
    - The hint finds the token under the cursor with the processor's own CEL lexer, not with a copy of it.

    **CEL's tokens: written four times.** Names, numbers, strings and operators are defined separately in:
    - the processor's `cel::lexer`, in Rust;
    - Lezer's `cel-tokens.ts`;
    - tree-sitter's `cel/grammar.js`;
    - TextMate's `cel` patterns in `textmate/grammar.js`.

    `syntax/patterns.js` shares only `identifier` and a simplified `celString` among them. The copies already differ:
    - TextMate's number pattern misses `.5`.
    - TextMate's `celString` misses triple-quoted, raw and bytes strings, so `'''say "hi"'''` is coloured wrong.
    - TextMate treats `in` as an operator. Lezer reads it as a name.
    - tree-sitter and Lezer cover every string form.

    **What I'd suggest, as a follow-up task in the grammars repo** (not this review's scope):
    - Move CEL's token sources (number, the string forms, bytes, operators) into `syntax/patterns.js`, as is already done for CompMD's own pieces.
    - Have TextMate, tree-sitter and Lezer all read them.
    - Add a shared test: every literal form and example in the catalog (`written` and `examples`, exported to a JSON fixture) must read as the same token in each grammar. Then a new literal form in the spec fails the grammars' tests until they learn it.

    Shall I add that task to this sprint or to the backlog?
    - **Hakan Serce** · 2026-12-03T09:02:04Z · c3
      Do it as part of this task
      - **claude:b9a31f8c** · 2026-12-03T09:12:47Z · c4
        Done as part of this task: 8a51f9b here, plus compmd-grammars cfec1d5, which still needs pushing before this repo's push.

        **Shared in `syntax/`**
        - `patterns.js` gets `cel` (number, string, bytes, operator). TextMate's CEL rules, tree-sitter's `cel` grammar and Lezer's tokenizer all read it now, instead of each writing its own regexes.
        - `celString`, the pattern a param's expression end skips over, now takes triple-quoted strings too.
        - Lezer still scans quoted literals itself, so a string missing its closing quote while it is typed is still a string. The shared test below checks it against the same forms.
        - `tokens.json` gets `cel-number`, `cel-string`, `cel-bytes`, `cel-bool` and `cel-null`, with each grammar's names for them (`semantic: null`, so the language server's legend doesn't change).
        - TextMate's scopes and Lezer's tags for these now come from `tokens.json`.

        **Gaps the shared test found, now fixed**
        - TextMate didn't colour `.5`, triple-quoted, raw or bytes strings.
        - Neither tree-sitter's `cel` grammar nor Lezer's parser read the optional syntax the spec has (§8.2): `a.?b`, `a[?i]`, `[?x]`, `{?"k": v}`. Both read it now, with tests.
        - The tree-sitter runner of the shared set never parsed CEL at all. It does now, so the spec's examples and the conformance set are parsed into their expressions.
        - That surfaced one conformance case: `||` inside a table cell is written `\|\|`. All three grammars now read it as `||`, since the processor un-escapes the cell's pipes before reading CEL.

        **The test from the catalog**
        - `tests/cases/cel-catalog.json` in compmd-grammars is written from `compmd::syntax`. Each literal form must be one token of its kind in every grammar, and each example must parse.
        - `crates/processor/tests/grammar_cases.rs` fails when the file is no longer the catalog's. `cargo test -p compmd --test grammar_cases -- --ignored` writes it again.
        - An unknown literal kind panics until it is given a token.

        **Checked**
        - tree-sitter's, Lezer's and TextMate's own tests.
        - The shared set: 135/135 spans in tree-sitter and Lezer, 139/139 in TextMate.
        - `parse` over the spec and conformance set: 300/300 documents.
        - This repo's semantic token tests, the grammar case test, and clippy.

        **Left for the next grammars release:** Zed's and Helix's copies of the CEL query pin the released grammar. They get the `.?` and `[?` tokens when they move to the next release; a query naming them now wouldn't load.
