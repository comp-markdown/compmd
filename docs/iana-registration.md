# The compmd media type's registration

**Status:** drafted, for the maintainer to submit (Release 1.0.0, step 13, decision 6; CMD-706).

## Decisions

1. **`compmd` is registered in IANA's [Markdown Variants registry](https://www.iana.org/assignments/markdown-variants/markdown-variants.xhtml)**, made by [RFC 7763](https://www.rfc-editor.org/rfc/rfc7763.html) §6.1, so that `text/markdown; variant=compmd` (spec §2) names a registered variant. The registry is *First Come First Served*: any documentation is enough, and no expert reviews it.
2. **A permanent registration, not a provisional one:** version 1 is released (spec 1.0, then 1.1), and a provisional entry expires after three months.
3. **The identifier is `compmd`,** the media type's value in the spec. It meets RFC 7763's rules: it starts with a letter, holds only letters, and is neither `Standard`, `Common` nor `Markdown`. It can never change, its case included.
4. **The maintainer submits it under their own name** (*Contact Information* below). Their address is theirs to write, and stays out of this repository.
5. **The registration names no version of the spec:** like CommonMark's entry, it refers to the latest, and the spec's address stays the same across versions (`compmd.dev/spec/`, each released version also at its own, `compmd.dev/spec/1.0/`).

## How to submit

Neither the RFC nor the registry's page names a route. IANA takes registrations to its protocol registries through its general request form, [iana.org/form/protocol-assignment](https://www.iana.org/form/protocol-assignment), or by email to `iana@iana.org`. Check the form is still IANA's route when submitting. Name the registry (*Markdown Variants*, RFC 7763), and paste the fields below.

RFC 7763 asks that every reference, contact information included, works when the registration is made: open each address below on the day.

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

**Additional Parameters:** none.

**Fragment Identifiers:** none beyond `text/markdown`'s.

**References:**

- The specification: <https://compmd.dev/spec/> (its source: <https://github.com/comp-markdown/compmd/blob/main/spec/compmd-spec-v1.md>)
- Version 1.0, released: <https://compmd.dev/spec/1.0/>
- The project: <https://compmd.dev/>

**Contact Information:** (individual) Hakan Serce, *the maintainer's address, written when submitting*

## After it is registered

- The spec's §2 table says `compmd` is registered (a change to the spec, with its changelog entry, under the maintainer's go).
- This document's status says when it was registered, with the entry's address (`https://www.iana.org/assignments/markdown-variants/compmd`).
