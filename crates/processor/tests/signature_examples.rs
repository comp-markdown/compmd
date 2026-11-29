//! A signature's examples (spec §7.3) beyond the conformance set: processed with their document only when it has a
//! place in its root, kept through an edit that doesn't move them, and not shown, so their host-language components
//! are no renderer's.

use compmd::context::RenderContext;
use compmd::expand::Options;
use compmd::{Ambient, ParseOptions, Processor, TextEdit};
use std::collections::HashMap;
use std::rc::Rc;

fn context() -> RenderContext {
    RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::new(),
    }
}

fn process(path: &str, text: &str) -> Processor<compmd::processor::Expanded> {
    Processor::new(path, text)
        .parse(&ParseOptions::default())
        .resolve(HashMap::<String, String>::new(), (), &Ambient::default())
        .validate(&[])
        .load(context(), (), ())
        .expand(&Options::default())
}

/// Each diagnostic, as `(code, line, column)`.
fn found(processor: &Processor<compmd::processor::Expanded>) -> Vec<(String, usize, usize)> {
    processor
        .diagnostics()
        .iter()
        .map(|d| (d.code.to_string(), d.range.start.line, d.range.start.column))
        .collect()
}

/// A note whose one example reads a key its frontmatter doesn't have: F014 on its line, 4, at column 23, past the
/// example's indentation.
const NOTE: &str = "```compmd component=note\nexamples:\n  - |\n    :: note[A note, {{md.doc.missing}}]\n---\nN.\n```\n";

#[test]
fn an_examples_diagnostics_are_the_documents() {
    assert_eq!(
        found(&process("post.comp.md", NOTE)),
        [("F014".to_string(), 4, 23)]
    );
}

#[test]
fn an_example_names_the_documents_components_its_own_first() {
    let family = "```compmd component=timeline\nslots: [default]\nexamples:\n  - |\n    ::: timeline\n    :: event[1897]\n    ::: /timeline\n---\n{{md.slot}}\n```\n\n```compmd component=event\n---\n{{md.fallback}}\n```\n";
    assert_eq!(
        found(&process("post.comp.md", family)),
        [],
        "`event` is the document's"
    );
    let own = "```compmd component=note\nexamples:\n  - |\n    ```compmd component=note\n    params:\n      size: number\n    ---\n    N.\n    ```\n\n    :: note[A note] {size=2}\n---\nN.\n```\n";
    assert_eq!(
        found(&process("post.comp.md", own)),
        [],
        "the example's own `note`, which takes `size`"
    );
}

#[test]
fn a_document_with_no_place_in_its_root_processes_no_signatures_example() {
    assert_eq!(found(&process("./post.comp.md", NOTE)), []);
}

#[test]
fn an_edit_keeps_an_example_where_it_is_and_processes_it_again_where_it_moved() {
    let text = format!("Intro.\n\n{NOTE}\nLast.\n");
    let processor = process("post.comp.md", &text);
    let last = text.find("Last").expect("a paragraph");
    let below = processor.edit(&TextEdit {
        start: last,
        end: last + 4,
        text: "End".into(),
    });
    assert_eq!(
        found(&below),
        [("F014".to_string(), 6, 23)],
        "an edit below it"
    );
    let above = below.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "A new first line.\n\n".into(),
    });
    assert_eq!(
        found(&above),
        [("F014".to_string(), 8, 23)],
        "an edit above it moves it"
    );
    let fresh = process(
        "post.comp.md",
        &format!("A new first line.\n\n{}", text.replace("Last", "End")),
    );
    assert_eq!(above.diagnostics(), fresh.diagnostics());
}

#[test]
fn a_signatures_example_isnt_shown_so_its_components_are_no_renderers() {
    let hello = "```js component=hello\nexport default (target) => { target.textContent = \"hi\"; };\n```\n\n```compmd component=hello signature\nexamples:\n  - \":: hello[Hi]\"\n```\n";
    let processor = process("post.comp.md", hello);
    assert_eq!(found(&processor), []);
    assert_eq!(processor.host_components(), []);
    let json = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(json["children"], serde_json::json!([]));
}
