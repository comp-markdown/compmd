//! The registry rules ([the registry rules]; [hosting], H1): resolving a request's packs from registries, the policy
//! before any download, checking a tarball and reading it, once, for every host. The rules do no I/O: a [`Resolution`]
//! says what it needs next, and the host does it its own way, synchronously on a thread of its own or awaited, and
//! gives the answer back.
//!
//! ```
//! use std::collections::BTreeMap;
//! use compmd_host::registry::{Answer, NextSteps, Options, Resolution, Step};
//!
//! let options = Options::new(BTreeMap::from([("*".to_owned(), "https://registry.npmjs.org/".to_owned())]));
//! let mut resolution = Resolution::new(options);
//! let resolved = loop {
//!     match resolution.next_steps() {
//!         NextSteps::Steps(steps) => {
//!             for step in steps {
//!                 // The host's I/O: here, a request that imports nothing.
//!                 let answer = match step {
//!                     Step::Missing { .. } => Answer::Missing { packs: Vec::new() },
//!                     _ => Answer::Done,
//!                 };
//!                 resolution.give(step.id(), answer);
//!             }
//!         }
//!         NextSteps::Done(resolved) => break resolved,
//!     }
//! };
//! assert!(resolved.releases.is_empty());
//! ```
//!
//! [the registry rules]: https://github.com/comp-markdown/compmd/blob/main/docs/registry-rules.md
//! [hosting]: https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md

#[cfg(feature = "client")]
mod client;
mod file_types;
mod folder_cache;
mod integrity;
#[cfg(any(test, feature = "local-registry"))]
mod local_registry;
mod metadata;
mod options;
#[cfg(feature = "client")]
mod proxy;
mod resolution;
#[cfg(feature = "client")]
mod resolve;
mod resolved;
mod search;
mod step;
mod tar;
mod verified_release;

#[cfg(feature = "client")]
pub use client::{Client, Metadata};
pub use folder_cache::FolderCache;
#[cfg(any(test, feature = "local-registry"))]
pub use local_registry::{LocalRegistry, ServedPack, tarball};
pub use metadata::{
    ABBREVIATED, VersionInfo, answered_versions, metadata_url, off_origin, versions_of,
};
pub use options::{DEFAULT_MAX_PACK_SIZE, DeniedPack, Options};
#[cfg(feature = "client")]
pub use proxy::Proxy;
#[allow(deprecated)]
pub use resolution::Next;
pub use resolution::{NextSteps, Resolution};
#[cfg(feature = "client")]
pub use resolve::resolve;
pub use resolved::{FrameFile, Problem, Release, ResolvedPacks};
pub use search::{PACK_KEYWORD, search_path, searched};
pub use step::{Answer, Files, KeptRelease, KeptVersions, MissingPack, Step, StepId};
pub use verified_release::VerifiedRelease;
