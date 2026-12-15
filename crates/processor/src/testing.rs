//! What the processor's unit tests share: a document processed in memory, with no files, packs or ambient packs,
//! and its diagnostics as their codes and places.

use crate::context::RenderContext;
use crate::diagnostic::Range;
use crate::expand;
use crate::parse::ParseOptions;
use crate::processor::{Expanded, Parsed, Processor, Validated};
use crate::resolve::Ambient;
use std::collections::HashMap;
use std::rc::Rc;

pub(crate) mod library;

/// A render context at the epoch, in UTC, with no inputs set.
pub(crate) fn context() -> RenderContext {
    RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::new(),
    }
}

/// `text`, as `notes.comp.md`, parsed.
pub(crate) fn parsed(text: &str) -> Processor<Parsed> {
    Processor::new("notes.comp.md", text).parse(&ParseOptions::default())
}

/// `text`, as `notes.comp.md`, validated beside `files` with no remote origin allowed.
pub(crate) fn validated_beside(text: &str, files: &[(&str, &str)]) -> Processor<Validated> {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    parsed(text)
        .resolve(files, (), &Ambient::default())
        .validate(&[])
}

/// `text`, as `notes.comp.md`, validated with no files.
pub(crate) fn validated(text: &str) -> Processor<Validated> {
    validated_beside(text, &[])
}

/// `text`, as `notes.comp.md`, processed with no files and expanded with `options`.
pub(crate) fn expanded(text: &str, options: &expand::Options) -> Processor<Expanded> {
    expanded_beside(text, &[], options)
}

/// `text`, as `notes.comp.md`, processed beside `files` and expanded with `options`.
pub(crate) fn expanded_beside(
    text: &str,
    files: &[(&str, &str)],
    options: &expand::Options,
) -> Processor<Expanded> {
    validated_beside(text, files)
        .load(context(), (), ())
        .expand(options)
}

/// Each diagnostic so far as its code and where it starts: `F009 2:13`.
pub(crate) fn codes_at<S>(processor: &Processor<S>) -> Vec<String> {
    processor
        .diagnostics()
        .iter()
        .map(|diagnostic| {
            let start = diagnostic.range.start;
            format!("{} {}:{}", diagnostic.code, start.line, start.column)
        })
        .collect()
}

/// Each diagnostic so far as its code and its range: `F008 3:17-3:23`, or `F008 3:17` when its end isn't known.
pub(crate) fn codes_over<S>(processor: &Processor<S>) -> Vec<String> {
    processor
        .diagnostics()
        .iter()
        .map(|diagnostic| {
            let Range { start, end } = diagnostic.range;
            let end = end.map_or_else(String::new, |end| format!("-{}:{}", end.line, end.column));
            format!("{} {}:{}{end}", diagnostic.code, start.line, start.column)
        })
        .collect()
}

/// The text of each fix the diagnostics so far suggest, in order.
pub(crate) fn fixes<S>(processor: &Processor<S>) -> Vec<String> {
    processor
        .diagnostics()
        .iter()
        .filter_map(|diagnostic| diagnostic.fix.as_ref().map(|fix| fix.text.clone()))
        .collect()
}
