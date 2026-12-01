//! A host's objects (spec §8.6): each one's fields, read when an expression reads them.
//!
//! ```
//! use compmd::host::{Objects, ReadError};
//! use serde_json::{Value, json};
//!
//! /// One book, whose author the library can't read while it is offline.
//! struct Library;
//!
//! impl Objects for Library {
//!     fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Value>, ReadError> {
//!         match (ty, id, field) {
//!             ("Book", "book-17", "title") => Ok(Some(json!("Dune"))),
//!             ("Book", "book-17", "author") => Err(ReadError("the library is offline".into())),
//!             _ => Ok(None),
//!         }
//!     }
//! }
//!
//! assert_eq!(Library.field("Book", "book-17", "title"), Ok(Some(json!("Dune"))));
//! assert_eq!(Library.field("Book", "book-17", "rating"), Ok(None), "unset");
//! ```

use serde_json::{Map, Value as Json};
use std::collections::HashMap;
use std::fmt;
use std::hash::BuildHasher;
use std::rc::Rc;

/// A host's objects: each one's fields, read when an expression reads them, once per processing.
pub trait Objects {
    /// The field `field` of the object `id` of type `ty`: `Ok(Some(_))` when set, `Ok(None)` when unset, `Err` when
    /// the host couldn't read it (its database is down, the record is gone). A value is JSON, an object in it written
    /// `{"$object": "Author", "id": "author-3"}`.
    ///
    /// # Errors
    ///
    /// When the host couldn't read the field: the expression reading it fails with the error's message, never
    /// reading it as unset.
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError>;
}

/// Why a host couldn't read a field, in its own words.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ReadError(pub String);

impl fmt::Display for ReadError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for ReadError {}

/// No objects: every field is unset.
impl Objects for () {
    fn field(&self, _ty: &str, _id: &str, _field: &str) -> Result<Option<Json>, ReadError> {
        Ok(None)
    }
}

/// Objects held in memory: each one's fields, by type, then id.
impl<S: BuildHasher, T: BuildHasher> Objects
    for HashMap<String, HashMap<String, Map<String, Json>, T>, S>
{
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError> {
        Ok(self
            .get(ty)
            .and_then(|objects| objects.get(id))
            .and_then(|fields| fields.get(field))
            .cloned())
    }
}

/// Objects a host shares with the processor.
impl<O: Objects + ?Sized> Objects for Rc<O> {
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError> {
        (**self).field(ty, id, field)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn no_objects_have_no_fields_set() {
        assert_eq!(().field("Book", "b1", "title"), Ok(None));
    }

    #[test]
    fn objects_in_memory_give_their_fields_by_type_and_id() {
        let objects: HashMap<String, HashMap<String, Map<String, Json>>> =
            serde_json::from_value(json!({ "Book": { "b1": { "title": "Dune" } } }))
                .expect("objects");
        let shared = Rc::new(objects);
        assert_eq!(shared.field("Book", "b1", "title"), Ok(Some(json!("Dune"))));
        assert_eq!(shared.field("Book", "b1", "rating"), Ok(None));
        assert_eq!(shared.field("Book", "b2", "title"), Ok(None));
        assert_eq!(shared.field("Author", "b1", "title"), Ok(None));
    }

    #[test]
    fn a_read_error_is_the_hosts_message() {
        assert_eq!(ReadError("offline".into()).to_string(), "offline");
    }
}
