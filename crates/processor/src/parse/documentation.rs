//! A signature's documentation keys (spec §7.3): `doc` on the signature, its long-form params and its slots,
//! `examples`, and what tools list it by, `parent`, `category` and `keywords`, each kept with where it is written; one
//! whose value has the wrong type is W127, and ignored, as is a `file` param's `accept` or `read` misused.

use super::definitions::names_document;
use crate::diagnostic::Location;
use crate::tree::{Documentation, ExampleLines, SignatureExample, strings};
use serde_json::Value;

/// Where a signature's values are in the document, by JSON pointer.
pub(super) struct Places<'p> {
    /// Where the text of a value starts.
    pub(super) text_at: &'p dyn Fn(&str) -> Option<Location>,
    /// Where the lines of a literal block scalar are; `None` for a value written otherwise.
    pub(super) literal_at: &'p dyn Fn(&str) -> Option<ExampleLines>,
}

/// A signature's documentation keys being read: each whose value has the wrong type is found, with where it is and
/// what W127 says of it.
pub(super) struct DocumentationKeys<'p> {
    places: &'p Places<'p>,
    found: Vec<(Location, String)>,
    listing: Listing,
}

/// What tools list a component by: its `parent`, `category` and `keywords`.
#[derive(Default)]
struct Listing {
    parent: Option<String>,
    category: Option<String>,
    keywords: Vec<String>,
}

/// Whether `text` is a category: lowercase words joined by `-`, at most 32 characters (the registry companion).
fn is_category(text: &str) -> bool {
    text.len() <= 32
        && text.split('-').all(|word| {
            !word.is_empty()
                && word
                    .bytes()
                    .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit())
        })
}

impl<'p> DocumentationKeys<'p> {
    pub(super) fn new(places: &'p Places<'p>) -> Self {
        Self {
            places,
            found: Vec::new(),
            listing: Listing::default(),
        }
    }

    /// The signature `value`'s `parent`, `category` and `keywords`, each kept when its value is of its kind.
    pub(super) fn listing(&mut self, value: &Value) {
        self.listing.parent = self.text(value.get("parent"), "/parent", "the signature's `parent`");
        self.listing.category = match self.text(
            value.get("category"),
            "/category",
            "the signature's `category`",
        ) {
            Some(category) if !is_category(&category) => {
                self.found(
                    "/category",
                    "the signature's `category` isn't a label of lowercase words joined by `-`, so it is ignored"
                        .to_string(),
                );
                None
            }
            category => category,
        };
        self.listing.keywords = match value.get("keywords") {
            None => Vec::new(),
            Some(keywords) => {
                let words: Option<Vec<String>> = keywords.as_array().and_then(|items| {
                    items
                        .iter()
                        .map(|item| item.as_str().map(str::to_string))
                        .collect()
                });
                words.unwrap_or_else(|| {
                    self.found(
                        "/keywords",
                        "`keywords` isn't a list of strings, so it is ignored".to_string(),
                    );
                    Vec::new()
                })
            }
        };
    }

    /// The text of a `doc`, `what`, whose value is `value`, at `pointer`; `None` when it has none, or one that isn't a
    /// string.
    pub(super) fn text(
        &mut self,
        value: Option<&Value>,
        pointer: &str,
        what: &str,
    ) -> Option<String> {
        if let Value::String(text) = value? {
            return Some(text.clone());
        }
        self.found(pointer, format!("{what} isn't a string, so it is ignored"));
        None
    }

    /// The param `name`'s `accept`, `read` and `write`, as its long form `declared` writes them (spec §7.3): found when
    /// the param isn't a `file` param (`file` false), when `accept` isn't a list of strings or `read` or `write` a
    /// boolean, or when `write: true` can't make it writable ([`Self::unwritable`]).
    pub(super) fn file_keys(&mut self, name: &str, declared: &Value, file: bool) {
        let keys = [
            (
                "accept",
                declared
                    .get("accept")
                    .is_some_and(|accept| strings(accept).is_some()),
                "a list of strings",
            ),
            (
                "read",
                declared.get("read").is_some_and(Value::is_boolean),
                "`true` or `false`",
            ),
            (
                "write",
                declared.get("write").is_some_and(Value::is_boolean),
                "`true` or `false`",
            ),
        ];
        for (key, of_its_kind, kind) in keys {
            if declared.get(key).is_none() {
                continue;
            }
            let why = if !file {
                format!("`{key}` is for a `file` param, and `{name}` isn't one, so it is ignored")
            } else if !of_its_kind {
                format!("the param `{name}`'s `{key}` isn't {kind}, so it is ignored")
            } else {
                continue;
            };
            self.found(&format!("/params/{name}/{key}"), why);
        }
        if file && declared.get("write") == Some(&Value::Bool(true)) {
            self.unwritable(name, declared);
        }
    }

    /// The `file` param `name`, declared `write: true`: found when it reads only the file's details, has no `accept`,
    /// or accepts a document, any of which leaves it unwritable (spec §7.3).
    fn unwritable(&mut self, name: &str, declared: &Value) {
        let accept = declared.get("accept").and_then(strings);
        let why = if declared.get("read") == Some(&Value::Bool(false)) {
            "is declared `read: false`, and a writable param is read"
        } else if accept.as_ref().is_none_or(Vec::is_empty) {
            "has no `accept`, which says which files may be written"
        } else if accept.iter().flatten().any(|kind| names_document(kind)) {
            "accepts a document (`.md` or `.comp.md`), which a component never writes"
        } else {
            return;
        };
        self.found(
            &format!("/params/{name}/write"),
            format!("the param `{name}` {why}, so it isn't writable"),
        );
    }

    /// `examples`, `value`: none when it isn't a list of strings.
    pub(super) fn examples(&mut self, value: Option<&Value>) -> Vec<SignatureExample> {
        let Some(value) = value else {
            return Vec::new();
        };
        let sources: Option<Vec<&str>> = value
            .as_array()
            .and_then(|items| items.iter().map(Value::as_str).collect());
        let Some(sources) = sources else {
            self.found(
                "/examples",
                "`examples` isn't a list of strings, so it is ignored".to_string(),
            );
            return Vec::new();
        };
        sources
            .into_iter()
            .enumerate()
            .map(|(index, source)| {
                let pointer = format!("/examples/{index}");
                SignatureExample {
                    source: source.to_string(),
                    lines: (self.places.literal_at)(&pointer),
                    at: (self.places.text_at)(&pointer),
                }
            })
            .collect()
    }

    /// The signature's documentation: its `doc`, its `examples`, what tools list it by and the keys found with the
    /// wrong type; `None` when it has none of them.
    pub(super) fn finish(
        self,
        doc: Option<String>,
        examples: Vec<SignatureExample>,
    ) -> Option<Box<Documentation>> {
        let Listing {
            parent,
            category,
            keywords,
        } = self.listing;
        let any = doc.is_some()
            || !examples.is_empty()
            || parent.is_some()
            || category.is_some()
            || !keywords.is_empty()
            || !self.found.is_empty();
        any.then(|| {
            Box::new(Documentation {
                doc,
                examples,
                parent,
                category,
                keywords,
                misdocumented: self.found,
            })
        })
    }

    fn found(&mut self, pointer: &str, message: String) {
        if let Some(at) = (self.places.text_at)(pointer) {
            self.found.push((at, message));
        }
    }
}

#[cfg(test)]
mod tests;
