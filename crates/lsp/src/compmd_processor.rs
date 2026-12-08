//! CompMD's processor, as the server's workers run it: components analysed, every heading's place kept for its
//! anchor's links (decision 15), and no host data or remote fetches.

use compmd::expand::Options as ExpandOptions;
use compmd::processor::Expanded;
use compmd::{Processor, TextEdit};
use compmd_components::ComponentReader;

use crate::document_processor::DocumentProcessor;
use crate::processor_inputs::ProcessorInputs;

pub(crate) struct CompmdProcessor;

impl DocumentProcessor for CompmdProcessor {
    fn process(&self, inputs: ProcessorInputs) -> Processor<Expanded> {
        let ProcessorInputs {
            name,
            text,
            parse,
            types,
            files,
            packs,
            ambient,
            policy,
            allowed,
            context,
        } = inputs;
        let parsed = Processor::new(name, text)
            .parse(&parse)
            .analysing(ComponentReader);
        let parsed = match types {
            Some(types) => parsed.declaring(types),
            None => parsed,
        };
        parsed
            .resolve_with(files, packs, &ambient, &policy)
            .validate(allowed)
            .load(context, (), ())
            .expand(&ExpandOptions {
                origins: true,
                ..ExpandOptions::default()
            })
    }

    fn edit(&self, processor: Processor<Expanded>, edit: &TextEdit) -> Processor<Expanded> {
        processor.edit(edit)
    }
}
