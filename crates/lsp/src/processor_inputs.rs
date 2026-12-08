//! What a worker gathered to process its document: its text and name, and what its project gives the processor.

use std::rc::Rc;

use compmd::context::RenderContext;
use compmd::host::ObjectTypes;
use compmd::policy::Policy;
use compmd::{AllowedOrigins, Ambient, ParseOptions};
use compmd_host::ChainedPacks;

use crate::files::EditorFiles;
use crate::processor_reads::ReadRecorder;

/// The document's inputs, each as its stage of the processor takes it; the files and packs recorded as they are read,
/// for the preview's page.
pub(crate) struct ProcessorInputs {
    /// Its path in its project's root, which the processor names it by.
    pub(crate) name: String,
    pub(crate) text: String,
    pub(crate) parse: ParseOptions,
    /// The host's object types, the setting's or the project's file's.
    pub(crate) types: Option<Rc<ObjectTypes>>,
    pub(crate) files: ReadRecorder<EditorFiles>,
    pub(crate) packs: ReadRecorder<ChainedPacks>,
    pub(crate) ambient: Ambient,
    pub(crate) policy: Policy,
    pub(crate) allowed: AllowedOrigins,
    pub(crate) context: RenderContext,
}
