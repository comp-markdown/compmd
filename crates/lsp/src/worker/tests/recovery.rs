//! A processor that panics: the worker logs it and processes the whole text again at the next change.

use std::sync::atomic::AtomicBool;

use super::*;
use crate::compmd_processor::CompmdProcessor;
use crate::processor_inputs::ProcessorInputs;

/// CompMD's processor, but its first processing panics when `process_panics`, and every edit when `edit_panics`.
struct PanickingProcessor {
    process_panics: AtomicBool,
    edit_panics: bool,
}

impl PanickingProcessor {
    /// One shared with a worker.
    fn shared(process_panics: bool, edit_panics: bool) -> Arc<dyn DocumentProcessor> {
        Arc::new(Self {
            process_panics: AtomicBool::new(process_panics),
            edit_panics,
        })
    }
}

impl DocumentProcessor for PanickingProcessor {
    fn process(&self, inputs: ProcessorInputs) -> Processor<Expanded> {
        assert!(
            !self.process_panics.swap(false, Ordering::Relaxed),
            "processing panicked"
        );
        CompmdProcessor.process(inputs)
    }

    fn edit(&self, processor: Processor<Expanded>, edit: &TextEdit) -> Processor<Expanded> {
        assert!(!self.edit_panics, "the edit panicked");
        CompmdProcessor.edit(processor, edit)
    }
}

/// The next message logged.
fn logged(posted: &Receiver<Output>) -> String {
    loop {
        if let Output::Log(message) = posted.recv().expect("posted") {
            return message;
        }
    }
}

/// The edit of line 2's `nowhere` into `box`.
fn to_box(version: i32) -> Job {
    Job::Change {
        version,
        changes: vec![TextDocumentContentChangeEvent {
            range: Some(lsp_types::Range {
                start: lsp_types::Position {
                    line: 2,
                    character: 3,
                },
                end: lsp_types::Position {
                    line: 2,
                    character: 10,
                },
            }),
            range_length: None,
            text: "box".into(),
        }],
    }
}

const TEXT: &str = "# Notes\n\n:: nowhere[Here]\n";

#[test]
fn an_edit_that_panics_is_logged_and_the_whole_text_processed_again() {
    let root = project();
    let processor = PanickingProcessor::shared(false, true);
    let (jobs, posted) = worker_processing(&root, TEXT, SettingTypes::default(), processor);
    assert_eq!(codes(&posted), (Some(1), vec!["F002".to_owned()]));
    jobs.send(to_box(2)).expect("sent");
    assert!(
        logged(&posted).contains("is processed again at its next change"),
        "logged"
    );
    assert_eq!(
        codes(&posted),
        (Some(2), Vec::new()),
        "processed whole, with the edit"
    );
    jobs.send(Job::Close).expect("sent");
}

#[test]
fn processing_that_panics_is_logged_and_done_again_at_the_next_change() {
    let root = project();
    let processor = PanickingProcessor::shared(true, false);
    let (jobs, posted) = worker_processing(&root, TEXT, SettingTypes::default(), processor);
    assert!(logged(&posted).contains("a.comp.md failed"), "logged");
    jobs.send(to_box(2)).expect("sent");
    assert_eq!(
        codes(&posted),
        (Some(2), Vec::new()),
        "no processor to edit: the whole text"
    );
    jobs.send(Job::Close).expect("sent");
}
