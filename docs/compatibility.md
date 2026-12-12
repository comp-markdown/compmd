# What 1.0 promises

**Status: accepted** (2026-12-12, [Release 1.0.0](release-1.0.md), decisions 8, 9, 12 and 13).

What version 1.0 of the spec and 1.0.0 of the packages and crates keep through every 1.x, and what support comes with them. [Releases](releases.md) decides the versions themselves: the spec's `MAJOR.MINOR`, and one version for every package and crate, `1.0.0` with the spec's version 1 (decisions 2 and 3).

## Decisions

1. **A minor version only adds** (spec §1). What 1.0 writes, reads or runs keeps working in every 1.x; a change that breaks it is a new major version, of the spec or of the packages.
2. **Documents.** A document written for 1.0 processes the same in every 1.x: the same expanded tree and the same diagnostics. Two things may change, as the spec says: the text the formatting functions give, which follows a recent CLDR (spec §8.2, *Locale*), and what a processor did where it didn't do what the spec says, which a fix brings to the spec. A document of a later minor version than a processor implements is W110 there, and what it uses that the processor doesn't know fails with its own diagnostics (spec §2.2).
3. **Packs.** A pack written for 1.0 keeps working in every 1.x. A pack names the version it is written for, `compmd.spec` in its `package.json`, `1.0` when it names none (spec §6.4): a processor loads one of its major version, warns of a later minor version (W110), and refuses another major version (F026).
4. **Hosts.** A host built on 1.0.0's packages keeps building on every 1.x release of them. A host's page and the frames it serves speak the sandbox's protocol of one version: a frame of another version gets nothing and is reported with the reason `version`, so a host always knows a frame it can't use. A new protocol version is a new major version of the packages, unless its frames and parents also accept the version before it ([the sandbox protocol](sandbox-protocol.md#versions)).
5. **The stable surface** is what the packages keep: for an npm package, the entry points its `package.json` `exports` names and the types they export; for a crate, its documented entry points. Anything else is internal, and may change in any release: `compmd-macros`, which is the processor's own and hidden from the docs, a crate's undocumented items, a package's files outside `exports`. Each crate's docs and each package's README name its entry points. Public enums and structs that a minor version may add to are `#[non_exhaustive]`, so adding a variant or a field breaks no one.
6. **Removing is announced a minor version ahead.** What a major version will remove is deprecated in a 1.x minor version first: `@deprecated` in TypeScript, `#[deprecated]` in Rust, and a sentence in the spec, with what to use instead.
7. **The spec's released versions stay published.** `/spec/1.0/` stays online, frozen, after 1.1 and after 2.0 ([releases](releases.md), decision 1), so the version a document or pack names can always be read.
8. **Support is for the latest release, best effort.** A fix goes into the next release of the latest version; nothing is backported to an earlier minor or major version, and there is no support period, since upgrading within 1.x is safe by decision 1. After 1.0.0, `0.x` gets no fixes. A vulnerability is reported privately, as [SECURITY.md](../SECURITY.md) says.

## Why

- **Promises the project can keep.** CompMD has one maintainer. Compatibility within 1.x costs no one's time later, since it is about the code and the spec as they are written; a support period or backports would cost time for as long as they last, which an open-source project without a company or a foundation behind it can't promise. This is the usual stance of such projects: semantic versioning is the promise, and the latest release is the supported one.
- **A named surface lets 1.x grow.** With every public item stable, an internal module couldn't change without a major version; with the surface named, the rest can.
- **Packs and documents name their version.** A processor can then say why something doesn't work, instead of failing on an unknown construct with a diagnostic that doesn't say a later version is needed.
