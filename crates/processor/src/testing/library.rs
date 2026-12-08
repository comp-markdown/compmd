//! A host with objects (spec §8.6), for the tests that need them: a library whose `host:book` is a `Book`,
//! `host:books` a list of them, `host:author` an `Author` named a `Book`, `host:stack` one book named a list of them,
//! and `host:loose` a book and `host:pile` a list of books, both of which it names no type for. Each book's title and page count are a number and text, so
//! neither fits its field.

use super::context;
use crate::expand;
use crate::host::{Data, ObjectTypes, Objects, ReadError, TypeDeclaration};
use crate::parse::ParseOptions;
use crate::processor::{Expanded, Processor};
use crate::resolve::Ambient;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::rc::Rc;

struct Library;

impl Data for Library {
    fn data(&self, source: &str) -> Option<Value> {
        let book = json!({ "$object": "Book", "id": "b1" });
        let sources = json!({
            "book": book,
            "loose": book,
            "books": [book, { "$object": "Book", "id": "b2" }],
            "author": { "$object": "Author", "id": "a1" },
            "pile": [book],
            "stack": book,
        });
        sources.get(source).cloned()
    }

    fn objects(&self) -> Option<Rc<dyn Objects>> {
        Some(Rc::new(Library))
    }
}

impl Objects for Library {
    fn field(&self, _ty: &str, _id: &str, field: &str) -> Result<Option<Value>, ReadError> {
        Ok(json!({ "title": 3, "pages": "many" }).get(field).cloned())
    }
}

/// `text`, as `notes.comp.md`, loaded from the library and expanded.
pub(crate) fn from_the_library(text: &str) -> Processor<Expanded> {
    let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
        { "id": "Book", "label": "Book", "fields": [
            { "id": "title", "label": "Title", "type": "string" },
            { "id": "pages", "label": "Pages", "type": "number" } ] },
        { "id": "Author", "label": "Author", "fields": [] }
    ]))
    .expect("declarations");
    let sources = BTreeMap::from([
        ("book".to_string(), "Book".to_string()),
        ("books".to_string(), "list<Book>".to_string()),
        ("author".to_string(), "Book".to_string()),
        ("stack".to_string(), "list<Book>".to_string()),
    ]);
    let types = ObjectTypes::new(&declared)
        .and_then(|types| types.with_sources(&sources))
        .expect("well declared");
    Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .declaring(Rc::new(types))
        .resolve((), (), &Ambient::default())
        .validate(&[])
        .load(context(), (), Library)
        .expand(&expand::Options::default())
}
