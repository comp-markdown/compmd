# The formatter's rules

- **Status:** Proposed (2026-12-03, CMD-34), for the maintainer's review before it is built.

The language server's formatter (`textDocument/formatting`, and `rangeFormatting` for the lines a range meets) writes a
document in one canonical form ([editor support](editor-support.md), decision 5). The spec's *Canonical form* (§3.3,
informative) already settles what it may do: it keeps a document's meaning, so it changes only whitespace and blank
lines, never quoting, param order, how params are split across continuation lines, or the text. These rules apply that
to every CompMD construct; Markdown's own text stays as the writer wrote it.

## Decisions

1. **Only CompMD's lines, and tables.** The formatter touches component lines (openers, closers, continuations, leaves,
   slots), inline components' param lists, a definition fence's info string, and tables (aligned as they are today,
   [a document drawn in the editor](editor-rendering.md), decision 7). A paragraph, a heading, a list, a quote, code,
   the frontmatter and a definition's signature (YAML) are never changed. *Organize imports* and *organize the
   frontmatter* stay code actions, not formatting.

2. **Inside a line, one space where the syntax allows space, and none where it allows none** (§3.1, §3.3):
   - one space after `:::` and `::`, and after `::: +`: `:::   card` is `::: card`, `:::+  gap=l` is `::: + gap=l`;
   - a closer as `::: /name`, a slot as `:: #name`;
   - on a block line, one space before `{`; on an inline component, none (`:badge[x]{tone=info}`);
   - inside a param list, no space after `{` or before `}`, and one between params: `{  title="A"   tone=warn }` is
     `{title="A" tone=warn}`;
   - a leaf's fallback right after its name (`:: chart[Weekly installs]`), as the grammar has it;
   - no space at the end of a component line.
   A value is left as written: a quoted string's inside, an expression's inside (its CEL), a JSON value.

3. **Indentation kept where it means something, removed where it doesn't.** A component line at a document's or a
   container's level loses its indentation (up to 3 spaces, which change nothing); in a list item or a block quote it
   keeps the item's content column, as written. A continuation line takes its opener's indentation. Containers' bodies
   aren't indented: CompMD never nests by indentation, and a plain renderer would show indented lines as code.

4. **A blank line before and after block component lines** (§3.3), which also avoids W108: an opener or a leaf after a
   paragraph gets one before it; a paragraph after a closer gets one after it. Two or more blank lines between blocks
   become one. A continuation line stays right after the line it continues, and a slot line keeps the blank lines the
   writer gave it. *Open question 2* asks about consecutive component lines.

5. **A definition fence's info string** is a param list without braces: `compmd component=card  signature` is
   `compmd component=card signature`, its params as rule 2 spaces them.

6. **Safe by construction, and checked.** The formatter works from the processor's tree and tokens, never from a
   pattern over the text; it is idempotent (formatting twice changes nothing the second time), and a test formats every
   example of the spec, the guides and the conformance set and checks that the processor's result (the tree and the
   diagnostics, positions aside) is the same before and after. A line the processor marks as broken (a param list
   that isn't closed, F016) is left as it is.

7. **Edits only where something changes**, line by line, so an editor keeps the cursor and the undo history; a range
   formats the lines it meets.

## Open questions

1. **Long lines.** §3.3 forbids splitting params across continuation lines, so a long opener stays one line. Should the
   formatter instead offer that as a code action (*Split params onto continuation lines*), at a width the writer sets,
   or leave it out?
2. **Consecutive component lines.** Does an opener directly inside another opener, or a closer right after a closer,
   get a blank line between them? `::: grid` then `::: box` reads fine without one, and §3.3's rule is about
   avoiding W108, which a component line after a component line doesn't raise. Proposed: no blank line between two
   component lines; a blank line only between a component line and Markdown text.
3. **Markdown's own whitespace.** Leave it as written (proposed), or also trim trailing spaces on every line and end the
   file with one newline, as most formatters do? Trailing spaces can mean a hard line break in Markdown, so trimming
   them could change meaning.

## Tests

A test per rule, the idempotence test, and the meaning test over the spec's examples, the guides' examples and the
conformance set; the server's `textDocument/formatting` and `rangeFormatting` against a document of each construct.
