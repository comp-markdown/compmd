//! The [CompMD](https://compmd.dev/) processor: parses, validates and expands documents written in CompMD (Component
//! Markdown), as the [CompMD specification](https://github.com/comp-markdown/compmd/blob/main/spec/compmd-spec-v1.md)
//! describes, at the version [`SPEC_VERSION`] names.
//!
//! It implements stages 1 to 4b, everything up to rendering, as the states of a [`Processor`]: parsing gives a
//! document's [tree], resolving loads its imports and binds every component name, validating checks it against the
//! signatures, loading gives the inputs their values and loads the data, and expanding makes the [expanded
//! tree](expanded) a renderer draws, for one [render context](context); every stage adds its
//! [diagnostics](diagnostic). Expressions follow the CompMD CEL profile, with the `md.` functions (spec §8.2).
//!
//! The processor does no I/O: the caller hands it files, packs, remote and host data, and the time zones, through the
//! traits of [`host`], so it runs anywhere, a browser among them.
//!
//! ```
//! use compmd::{ParseOptions, Processor};
//!
//! let parsed = Processor::new("a.comp.md", ":: chart[Weekly installs] {src=installs.csv}\n")
//!     .parse(&ParseOptions::default());
//! let json = serde_json::to_value(parsed.tree()).unwrap();
//! assert_eq!(json["children"][0]["type"], "componentLeaf");
//! ```
//!
//! # Stable surface
//!
//! What the crate keeps from one minor version to the next ([compatibility]): [`Processor`] ([`processor`]) and what
//! its stages take and give: [`ParseOptions`], [`Ambient`], [`AllowedOrigins`], [`TextEdit`], the host's traits
//! ([`host`]), the [render context](context), the [`policy`], the expansion's [options](expand::Options), the trees
//! ([`tree`], [`expanded`]) and the [diagnostics](diagnostic); the outputs for editors and tools ([`hints`],
//! [`tokens`], [`components`], [`frontmatter`], [`evaluations`], [`path_references`], [`rendered_blocks`],
//! [`unresolved_references`]); the catalogs ([`functions`], [`syntax`], [`values`], [`controls`]); expressions
//! outside a document ([`cel`], [`md`]); [`analysis`], [`plain`] and [`render`]; and [`SPEC_VERSION`], [`BASICS`],
//! [`tzdb_version`] and [`pack`]. Anything this documentation doesn't show is internal, and so is `compmd-macros`,
//! this crate's own.
//!
//! Its option and output types that a minor version may add to are `#[non_exhaustive]`: a caller makes one with its
//! constructor or `default()` and sets the fields it needs, and a `match` on such an enum has a `_` arm.
//!
//! [compatibility]: https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md

mod allowed_origins;
pub mod analysis;
mod breakpoint;
pub mod cel;
pub mod components;
pub mod context;
pub mod controls;
pub mod diagnostic;
mod direction;
pub mod evaluations;
pub mod expand;
pub mod expanded;
pub mod frontmatter;
pub mod functions;
pub mod hints;
pub mod host;
mod line_index;
mod lines;
mod load;
pub mod md;
mod named;
mod nearest;
mod nesting;
mod parse;
pub mod path_references;
pub mod plain;
pub mod policy;
pub mod processor;
pub mod render;
pub mod rendered_blocks;
mod reserved;
mod resolve;
mod settings;
mod spec_version;
mod surrounding;
pub mod syntax;
#[cfg(test)]
mod testing;
pub mod tokens;
pub mod tree;
pub mod unresolved_references;
mod url_scheme;
mod validate;
pub mod values;
mod written_expressions;

/// `@compmd/basics`, the pack of the components a sandbox ships, which the processor builds in and serves when the
/// host lists it as ambient (spec §6.4): a host's configuration lists it unless it turns it off.
///
/// ```
/// assert_eq!(compmd::BASICS, "@compmd/basics");
/// ```
pub const BASICS: &str = "@compmd/basics";

pub use allowed_origins::AllowedOrigins;
pub use cel::zones::tzdb_version;
/// The names packs and their files are known by: `PackName`, `ReleaseId`, `FilePath`, `Place`, `Integrity`.
pub use compmd_pack as pack;
pub use parse::{ParseOptions, TextEdit};
pub use processor::Processor;
pub use resolve::{Ambient, Language};

/// The version of the CompMD specification this processor implements (spec §1): a release, `1.0`, or a draft of the
/// next, `1.1-draft.N`. The spec is versioned on its own, apart from this crate.
///
/// ```
/// assert!(compmd::SPEC_VERSION.starts_with("1.0"));
/// ```
pub const SPEC_VERSION: &str = "1.0-draft.33";

#[cfg(test)]
mod tests {
    #[test]
    fn the_readme_names_the_spec_version_implemented() {
        assert!(include_str!("../README.md").contains(super::SPEC_VERSION));
    }
}
