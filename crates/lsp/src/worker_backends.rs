//! The parts of a document's worker a build or a test chooses: where its preview gets its page, and what processes
//! the document.

use std::sync::Arc;

use crate::compmd_processor::CompmdProcessor;
use crate::document_preview::PreviewSource;
use crate::document_processor::DocumentProcessor;

/// Given to each worker the server starts; cheap to clone.
#[derive(Clone)]
pub(crate) struct WorkerBackends {
    pub(crate) previews: PreviewSource,
    pub(crate) processor: Arc<dyn DocumentProcessor>,
}

impl WorkerBackends {
    /// CompMD's processor, with previews' pages from `previews`.
    pub(crate) fn compmd(previews: PreviewSource) -> Self {
        Self {
            previews,
            processor: Arc::new(CompmdProcessor),
        }
    }
}
