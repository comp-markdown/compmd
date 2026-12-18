# The compmd media type's registration

**Status:** registered on 2026-12-16: [iana.org/assignments/markdown-variants/compmd](https://www.iana.org/assignments/markdown-variants/compmd) (Release 1.0.0, step 13, decision 6; CMD-706; the spec says so since CMD-801).

## Decisions

1. **`compmd` is registered in IANA's [Markdown Variants registry](https://www.iana.org/assignments/markdown-variants/markdown-variants.xhtml)**, made by [RFC 7763](https://www.rfc-editor.org/rfc/rfc7763.html) §6.1, so that `text/markdown; variant=compmd` (spec §2) names a registered variant. The registry is *First Come First Served*: any documentation is enough, and no expert reviews it.
2. **A permanent registration, not a provisional one:** version 1 is released (spec 1.0, then 1.1), and a provisional entry expires after three months.
3. **The identifier is `compmd`,** the media type's value in the spec. It meets RFC 7763's rules: it starts with a letter, holds only letters, and is neither `Standard`, `Common` nor `Markdown`. It can never change, its case included.
4. **The maintainer submits it under their own name** (*Contact Information* below). Their address is theirs to write, and stays out of this repository.
5. **The registration means the latest version of the spec:** its first reference is `compmd.dev/spec/`, which always shows the latest, followed by each released version's own address (`compmd.dev/spec/1.0/`, `compmd.dev/spec/1.1/`), as zipdown's entry does.

## How to submit

Through IANA's **General Request for Assignments** form, [iana.org/form/protocol-assignment](https://www.iana.org/form/protocol-assignment). IANA's [Protocol Registration Forms](https://www.iana.org/protocols/apply) page sends every registry without a form of its own there ("If we don't have a registry-specific form, the General Protocol Registration Request Form should be used"), and the Markdown Variants registry has none. Neither RFC 7763 nor the registry's page names another route, and the form's page gives no email address. Checked on 2026-12-14.

The form's fields, and what goes in each:

| Field | Value |
| --- | --- |
| Contact Name | Hakan Serce |
| Contact Email | the maintainer's address |
| Request Description | The registration of the Markdown variant `compmd` (CompMD, Component Markdown). |
| What type of assignment/registration are you requesting? | A Markdown variant identifier, First Come First Served. |
| Which registry are you requesting this assignment/registration be made in? | Markdown Variants (https://www.iana.org/assignments/markdown-variants/) |
| Why you need it | So that `text/markdown; variant=compmd`, the media type the CompMD specification gives its documents (§2), names a registered variant. |
| Additional Information (a reference to the specification or RFC) | RFC 7763, section 6.1, and the specification at https://compmd.dev/spec/, followed by the whole of *The registration* below, pasted as text, from **Identifier** to **Contact Information** |

The form has no field for a file and none of its own for the registration's template, so the registration goes in *Additional Information*, the form's last free-text field. IANA writes back if it has questions.

RFC 7763 asks that every reference, contact information included, works when the registration is made. The addresses below answered on 2026-12-14; open each again on the day.

## The registration

**Identifier:** compmd

**Name:** CompMD (Component Markdown)

**Description:**

CompMD is CommonMark 0.31 with GitHub Flavored Markdown (tables, task lists, strikethrough, autolinks, footnotes), alerts and math, plus components, containers, slots and layout. A CompMD document stays readable in any CommonMark or GFM renderer: what such a renderer shows of each CompMD construct is set by the spec's degradation contract.

How it differs from CommonMark and GFM:

1. A frontmatter block (YAML between `---` lines, or TOML between `+++` lines), whose `md` key holds what CompMD reads: the document's version, the components it imports, its data and its inputs. A file with an `md` key is a CompMD document; other keys are the author's.
2. Components: an inline component `:name[text]{params}`, a leaf `:: name[text] {params}` on a line of its own, and a container whose body runs from `::: name {params}` to a closing `:::` line. A container's body may be split into named slots by `:: #slot` lines.
3. Parameters in braces, typed by the component's signature, with values that may be expressions.
4. Imports of components from packs (documents or published packages), and components defined in the document itself, in CompMD or in a host language (JavaScript, TypeScript, JSX, TSX, Svelte), which run sandboxed unless the processor's configuration trusts their pack.
5. Interpolation `{{ expression }}`, expressions in CEL (the Common Expression Language), and control flow (`if`, `each`) over the document's data and inputs.
6. Layout: positioning, sizing and breakpoints for blocks inside layout containers.

The usual file extension is `.comp.md`. The spec is versioned `MAJOR.MINOR`; a minor version only adds, and a document names its version in `md.version` (a document without one is version 1).

**Additional Parameters:** None.

**Fragment Identifiers:** None.

**References:** https://compmd.dev/spec/ (current version); https://compmd.dev/spec/1.1/ (version 1.1); https://compmd.dev/spec/1.0/ (version 1.0); https://github.com/comp-markdown/compmd/blob/main/spec/compmd-spec-v1.md (source)

**Contact Information:** (individual) Hakan Serce, with the maintainer's address, written when submitting. IANA's entry shows it with `&` for `@`, as `Name <user&example.org>`.

These fields follow the registry's recent entries: [zipdown](https://www.iana.org/assignments/markdown-variants/zipdown) (registered 2026-11-13) lists its references on one line, the current version's address first, then each version's; it and [mdc](https://www.iana.org/assignments/markdown-variants/mdc) (2026-09-24) write "None." for the optional fields, and both describe their variant in a paragraph or more, as this one does.

## After it is registered

- The spec's §2 table says `compmd` is registered (a change to the spec, with its changelog entry, under the maintainer's go).
- This document's status says when it was registered, with the entry's address. Entries are at `https://www.iana.org/assignments/markdown-variants/<identifier>`, so `compmd`'s will be `https://www.iana.org/assignments/markdown-variants/compmd`, which answered 404 on 2026-12-14: the identifier is free.
