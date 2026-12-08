//! What a document's worker processes it with ([the language server], decision 2): its text to the expanded stage,
//! from what the worker gathered of its project, and an edit of the last result. The server's is
//! [`CompmdProcessor`](crate::compmd_processor::CompmdProcessor); a test gives one of its own, such as one that panics,
//! which the worker recovers from.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use compmd::processor::Expanded;
use compmd::{Processor, TextEdit};

use crate::processor_inputs::ProcessorInputs;

/// Processes a document for its worker, on the worker's thread. A panic in either method is caught by the worker,
/// which logs it and processes the whole text again at the next change.
pub(crate) trait DocumentProcessor: Send + Sync {
    /// The document `inputs` gives, processed to the expanded stage.
    fn process(&self, inputs: ProcessorInputs) -> Processor<Expanded>;

    /// `processor` with `edit` applied, processed again as far as the edit needs.
    fn edit(&self, processor: Processor<Expanded>, edit: &TextEdit) -> Processor<Expanded>;
}
