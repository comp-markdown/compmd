//! The parts of a document's worker a build or a test chooses: the preview it is shown in, and what processes the
//! document.

use std::sync::Arc;

use crate::compmd_processor::CompmdProcessor;
use crate::document_processor::DocumentProcessor;
use crate::previews::{PreviewSource, Previews};

/// Given to each worker the server starts; cheap to clone.
#[derive(Clone)]
pub(crate) struct WorkerBackends {
    pub(crate) previews: Previews,
    pub(crate) processor: Arc<dyn DocumentProcessor>,
}

impl WorkerBackends {
    /// CompMD's processor, with a preview whose page is from `source`.
    pub(crate) fn compmd(source: PreviewSource) -> Self {
        Self {
            previews: Previews::new(source),
            processor: Arc::new(CompmdProcessor),
        }
    }
}
