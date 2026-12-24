//! `compmd-lsp`: the [CompMD](https://compmd.dev/) language server ([the language server]), on the processor. One
//! binary, synchronous, on threads: a main loop reads the client's messages and hands each document's work to its
//! own worker, which owns the document's processor and posts its diagnostics (decision 2).
//!
//! A document's root is the nearest folder above it with a configuration, else the editor's workspace folder, else
//! its own (decision 3); its configuration and packs are read as a host reads them (`compmd-project`), so the editor
//! sees what the site will render (decision 4), and its components are analysed (W104, `compmd-components`).
//!
//! # Stable surface
//!
//! What the crate keeps from one minor version to the next ([compatibility]): the `compmd-lsp` command, with the
//! protocol, the requests of its own and the settings its README describes, and for a program that runs the server
//! itself, [`serve`] and [`ServerError`]. Anything this documentation doesn't show is internal.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md
//! [compatibility]: https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md

mod add_registry;
mod browser;
mod client;
mod compmd_processor;
mod diagnostics;
mod document_preview;
mod document_processor;
mod encoding;
mod error;
mod features;
mod fetched_packs;
mod file_types;
mod files;
mod json_object;
mod links;
mod new_file;
mod object_types;
mod own_packs;
mod pack_components;
mod pack_index;
mod places;
mod plain_markdown_file;
mod preview;
mod previews;
mod processor_inputs;
mod processor_reads;
mod project;
mod project_index;
mod project_walk;
mod registry_packs;
mod request_timeout;
mod server;
mod settings;
mod suggested_packs;
mod watched_files;
mod worker;
mod worker_backends;

pub use error::ServerError;
pub use server::serve;
