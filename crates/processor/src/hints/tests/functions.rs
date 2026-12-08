//! Hints on the functions a document defines or imports (spec §7.9), and on namespaced calls: what a call names,
//! what a call can name, and where its fence is.

use super::{CARET, hint_with, texts};
use crate::context::RenderContext;
use crate::expand::Options;
use crate::hints::{DefinitionSite, SignatureHelp};
use crate::processor::Expanded;
use crate::{Ambient, ParseOptions, Processor};
use serde_json::Value;
use std::collections::HashMap;
use std::rc::Rc;

/// A file of functions, `text-functions.comp.md`, that exports `shout`, on its line 7, and `upper`.
const TEXT: &str = "---\nmd:\n  export:\n    functions: \"*\"\n---\n\n```compmd function=shout\nparams:\n  text: string\nreturns: string\ndoc: The text in capitals, with an exclamation mark.\n---\nupper(text) + \"!\"\n```\n\n```compmd function=upper\nparams:\n  text: string\nreturns: string\n---\ntext.upperAscii()\n```\n";

/// The files beside the documents of these tests.
const FILES: &[(&str, &str)] = &[("text-functions.comp.md", TEXT)];

/// A document that imports `TEXT`'s functions, then defines `initial` on its line 8.
const DOCUMENT: &str = "---\nmd:\n  import:\n    - from: ./text-functions.comp.md\n      functions: \"*\"\n---\n\n```compmd function=initial\nparams:\n  name: string\nreturns: string\ndoc: The first letter of a name.\n---\nname.substring(0, 1)\n```\n\n";

/// The processed `text`, at its caret, with `FILES`: the caret's offset and the processor.
fn processed(text: &str) -> (usize, Processor<Expanded>) {
    let offset = text.chars().position(|c| c == CARET).expect("a caret");
    let files: HashMap<String, String> = FILES
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    let context = RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::default(),
    };
    let processor = Processor::new("a.comp.md", text.replacen(CARET, "", 1))
        .parse(&ParseOptions::default())
        .resolve(files, (), &Ambient::default())
        .validate(&[])
        .load(context, (), ())
        .expand(&Options::default());
    (offset, processor)
}

/// `DOCUMENT` and then `line`.
fn document(line: &str) -> String {
    format!("{DOCUMENT}{line}\n")
}

/// The hint at the caret of `DOCUMENT` and then `line`.
fn hint(line: &str) -> Value {
    hint_with(&document(line), FILES)
}

/// Where the caret of `DOCUMENT` and then `line` names is defined: its file and the line it starts on.
fn defined(line: &str) -> Option<(Option<String>, Option<usize>)> {
    let (offset, processor) = processed(&document(line));
    let DefinitionSite { file, range } = processor.definition_at(offset)?;
    Some((file, range.map(|range| range.start.line)))
}

/// The function and argument of the call at the caret of `DOCUMENT` and then `line`, with the call's signature.
fn call(line: &str) -> Option<(String, usize, String)> {
    let (offset, processor) = processed(&document(line));
    match processor.signature_at(offset)? {
        SignatureHelp::Call { function, argument } => Some((
            function.name,
            argument,
            function.signatures[0].written.clone(),
        )),
        SignatureHelp::Params { .. } => None,
    }
}

#[test]
fn a_call_of_a_defined_function_names_it_with_its_fences_signature_and_doc() {
    let own = hint(":value[A]{of=(ini‸tial(md.doc.title))}");
    assert_eq!(own["subject"]["kind"], "function");
    assert_eq!(own["subject"]["name"], "initial");
    assert_eq!(own["subject"]["function"]["kind"], "defined");
    assert_eq!(
        own["subject"]["function"]["signatures"][0]["written"],
        "initial(name: string) → string"
    );
    assert_eq!(
        own["subject"]["function"]["description"],
        "The first letter of a name."
    );
    let imported = hint(":value[A]{of=(text.sho‸ut(md.doc.title))}");
    assert_eq!(imported["subject"]["name"], "text.shout");
    assert_eq!(
        imported["subject"]["function"]["signatures"][0]["written"],
        "text.shout(text: string) → string"
    );
    let unknown = hint(":value[A]{of=(text.whis‸per(md.doc.title))}");
    assert_eq!(unknown["subject"]["name"], "text.whisper");
    assert!(unknown["subject"]["function"].is_null(), "no such function");
}

#[test]
fn a_call_offers_the_functions_its_namespace_has() {
    let imported = hint(":value[A]{of=(text.sho‸ut(md.doc.title))}");
    assert_eq!(texts(&imported), ["shout", "upper"]);
    assert_eq!(
        imported["completions"][0]["detail"],
        "text.shout(text: string) → string"
    );
    assert_eq!(
        imported["completions"][0]["doc"],
        "The text in capitals, with an exclamation mark."
    );
    assert_eq!(imported["completions"][0]["function"]["kind"], "defined");
    let bare = hint(":value[A]{of=(ini‸tial(md.doc.title))}");
    assert!(texts(&bare).contains(&"initial"), "the document's own");
    assert!(texts(&bare).contains(&"size"), "and CEL's");
    let extension = hint(":value[A]{of=(math.ab‸s(1))}");
    assert!(texts(&extension).contains(&"abs"));
    assert!(
        !texts(&extension).contains(&"initial"),
        "never the document's own"
    );
}

#[test]
fn a_path_offers_the_document_s_functions_and_an_import_s_after_its_namespace() {
    let first = hint(":value[A]{of=(ini‸)}");
    assert!(texts(&first).contains(&"initial"));
    let namespace = hint(":value[A]{of=(text.‸)}");
    assert_eq!(texts(&namespace), ["shout", "upper"]);
    let md = hint(":value[A]{of=(md.cur‸)}");
    assert!(
        md["completions"]
            .as_array()
            .expect("completions")
            .iter()
            .any(|completion| completion["text"] == "currency"
                && completion["function"]["kind"] == "md")
    );
}

#[test]
fn a_defined_function_s_name_goes_to_its_fence() {
    assert_eq!(
        defined(":value[A]{of=(ini‸tial(md.doc.title))}"),
        Some((None, Some(8)))
    );
    assert_eq!(
        defined(":value[A]{of=(text.sho‸ut(md.doc.title))}"),
        Some((Some("text-functions.comp.md".into()), Some(7)))
    );
    let (file, line) = defined(":value[A]{of=(md.curr‸ency(1, \"EUR\"))}").expect("core's fence");
    assert!(
        file.is_some_and(|file| file.contains("@compmd/core")),
        "an `md.` function's signature is `@compmd/core`'s"
    );
    assert!(line.is_some());
    assert_eq!(defined(":value[A]{of=(math.ab‸s(1))}"), None, "CEL's");
    assert_eq!(
        defined(":value[A]{of=(md.doc.title.tr‸im())}"),
        None,
        "a method"
    );
}

#[test]
fn signature_help_finds_a_namespaced_or_defined_call() {
    assert_eq!(
        call(":value[A]{of=(text.shout(‸))}"),
        Some((
            "text.shout".into(),
            0,
            "text.shout(text: string) → string".into()
        ))
    );
    assert_eq!(
        call(":value[A]{of=(initial(‸))}").map(|(name, ..)| name),
        Some("initial".into())
    );
    assert_eq!(
        call(":value[A]{of=(math.greatest(1, ‸))}").map(|(name, argument, _)| (name, argument)),
        Some(("math.greatest".into(), 1)),
        "an extension's namespace"
    );
    assert_eq!(
        call(":value[A]{of=(math.greatest(math.abs(-1), ‸))}")
            .map(|(name, argument, _)| (name, argument)),
        Some(("math.greatest".into(), 1)),
        "past a call that closed"
    );
    assert_eq!(
        call(":value[A]{of=(md.doc.title.trim(‸))}").map(|(name, ..)| name),
        Some("trim".into()),
        "a method on a value"
    );
}
