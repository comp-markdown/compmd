//! A host's object types (spec §8.6): its declarations as it gives them, and the checked set the processor types
//! objects by.
//!
//! ```
//! use compmd::host::{FieldType, ObjectTypes, TypeDeclaration};
//! use serde_json::json;
//!
//! let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
//!     { "id": "Book", "label": "Book", "fields": [
//!         { "id": "title", "label": "Title", "type": "string" },
//!         { "id": "author", "label": "Author", "type": "Author" },
//!         { "id": "rating", "label": "Rating", "type": "number?" } ] },
//!     { "id": "Author", "label": "Author", "fields": [{ "id": "name", "label": "Name", "type": "string" }] }
//! ]))?;
//! let types = ObjectTypes::new(&declared).expect("well declared");
//! let rating = types.get("Book").and_then(|book| book.field("rating")).expect("a field");
//! assert_eq!((&rating.field_type, rating.optional), (&FieldType::Number, true));
//! # Ok::<(), serde_json::Error>(())
//! ```

use super::declaration_error::DeclarationError;
use super::field_type::{FieldType, WrittenType};
use crate::reserved;
use crate::values::forms::is_identifier;
use serde::Deserialize;
use serde_json::Value as Json;
use std::collections::{BTreeMap, HashSet};

/// An object type as a host declares it.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[non_exhaustive]
pub struct TypeDeclaration {
    /// Its identifier, what expressions and `$object` write: `Book`.
    pub id: String,
    /// What people read: `Book`, `Reading list`.
    pub label: String,
    /// Its fields.
    pub fields: Vec<FieldDeclaration>,
}

/// A field of an object type as a host declares it.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[non_exhaustive]
pub struct FieldDeclaration {
    /// Its identifier, what expressions write: `due_date`.
    pub id: String,
    /// What people read: `Due date`.
    pub label: String,
    /// Its type as written: `string`, `number?`, `list<Book>`, `Author`.
    #[serde(rename = "type")]
    pub written_type: String,
    /// A description for editors and tools, in Markdown.
    #[serde(default)]
    pub doc: Option<String>,
    /// What it reads as when the record has no value for it.
    #[serde(default)]
    pub default: Option<Json>,
}

/// A host's object types, checked, and the type of each `host:` source it gives as objects.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ObjectTypes {
    types: Vec<ObjectType>,
    sources: BTreeMap<String, FieldType>,
}

/// A checked object type.
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub struct ObjectType {
    /// Its identifier.
    pub id: String,
    /// Its label.
    pub label: String,
    /// Its fields, in declared order.
    pub fields: Vec<Field>,
}

/// A checked field.
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub struct Field {
    /// Its identifier.
    pub id: String,
    /// Its label.
    pub label: String,
    /// Its type.
    pub field_type: FieldType,
    /// Whether it is optional, read as `optional(T)`.
    pub optional: bool,
    /// Its description.
    pub doc: Option<String>,
    /// What it reads as when unset: its `default`, else its type's zero value; `None` for an optional field or a
    /// link, which read as none and as the empty object.
    pub unset: Option<Json>,
}

impl ObjectTypes {
    /// Checks `declared`, or gives every mistake in it: an identifier that isn't one, a name given twice, a type
    /// named as another type is, a field's type that isn't one or names no declared type, a `default` of another
    /// type, and a field of a type with no zero value that is neither optional nor given a `default`.
    ///
    /// # Errors
    ///
    /// The mistakes, in declared order.
    pub fn new(declared: &[TypeDeclaration]) -> Result<Self, Vec<DeclarationError>> {
        let mut errors = Vec::new();
        let ids: HashSet<&str> = declared.iter().map(|ty| ty.id.as_str()).collect();
        let mut seen = HashSet::new();
        for ty in declared {
            let refused = type_refusal(&ty.id).or_else(|| {
                (!seen.insert(ty.id.as_str())).then(|| "two types have this identifier".into())
            });
            if let Some(reason) = refused {
                errors.push(DeclarationError {
                    place: ty.id.clone(),
                    reason,
                });
            }
        }
        let types = declared
            .iter()
            .map(|ty| ObjectType {
                id: ty.id.clone(),
                label: ty.label.clone(),
                fields: fields(ty, &ids, &mut errors),
            })
            .collect();
        if errors.is_empty() {
            Ok(Self {
                types,
                sources: BTreeMap::new(),
            })
        } else {
            Err(errors)
        }
    }

    /// These types with the type of each `host:` source the host gives as objects, by the source's name (what follows
    /// `host:`, up to any `?`): an object type's identifier, or `list<T>` of one. A document is checked with them, so
    /// `md.data.book` is a `Book` before the host's data loads.
    ///
    /// ```
    /// use compmd::host::{FieldType, ObjectTypes, TypeDeclaration};
    /// use serde_json::json;
    /// use std::collections::BTreeMap;
    ///
    /// let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
    ///     { "id": "Book", "label": "Book", "fields": [{ "id": "title", "label": "Title", "type": "string" }] }
    /// ]))?;
    /// let sources = BTreeMap::from([("current-book".into(), "Book".into()), ("books".into(), "list<Book>".into())]);
    /// let types = ObjectTypes::new(&declared).and_then(|types| types.with_sources(&sources)).expect("well declared");
    /// assert_eq!(types.source("books"), Some(&FieldType::List(Box::new(FieldType::Object("Book".into())))));
    /// # Ok::<(), serde_json::Error>(())
    /// ```
    ///
    /// # Errors
    ///
    /// Each source whose type isn't an object type these declare, or a list of one.
    pub fn with_sources(
        mut self,
        sources: &BTreeMap<String, String>,
    ) -> Result<Self, Vec<DeclarationError>> {
        let mut errors = Vec::new();
        for (name, written) in sources {
            match self.source_type(written) {
                Ok(ty) => {
                    self.sources.insert(name.clone(), ty);
                }
                Err(reason) => errors.push(DeclarationError {
                    place: format!("host:{name}"),
                    reason,
                }),
            }
        }
        if errors.is_empty() {
            Ok(self)
        } else {
            Err(errors)
        }
    }

    /// The type `written` names for a source, or why a source can't have it.
    fn source_type(&self, written: &str) -> Result<FieldType, String> {
        let refusal = || {
            format!(
                "`{written}` isn't a source's type: a `host:` source given as objects is an object type or a list of one"
            )
        };
        let WrittenType {
            field_type,
            optional,
        } = WrittenType::read(written).map_err(|_| refusal())?;
        let object = match &field_type {
            FieldType::Object(id) => id,
            FieldType::List(element) => match &**element {
                FieldType::Object(id) => id,
                _ => return Err(refusal()),
            },
            _ => return Err(refusal()),
        };
        if optional {
            return Err(refusal());
        }
        if self.get(object).is_none() {
            return Err(format!("`{object}` names no declared type"));
        }
        Ok(field_type)
    }

    /// The type of the `host:` source `name` (what follows `host:`, up to any `?`), when the host named one.
    #[must_use]
    pub fn source(&self, name: &str) -> Option<&FieldType> {
        self.sources.get(name)
    }

    /// The type `id`.
    #[must_use]
    pub fn get(&self, id: &str) -> Option<&ObjectType> {
        self.types.iter().find(|ty| ty.id == id)
    }

    /// Every type, in declared order.
    #[must_use]
    pub fn types(&self) -> &[ObjectType] {
        &self.types
    }
}

impl ObjectType {
    /// Its field `id`.
    #[must_use]
    pub fn field(&self, id: &str) -> Option<&Field> {
        self.fields.iter().find(|field| field.id == id)
    }
}

/// Why `id` can't be a type's identifier, or `None` when it can.
fn type_refusal(id: &str) -> Option<String> {
    if is_identifier(id) {
        reserved::as_object_type(id)
    } else {
        Some("an identifier is a CEL identifier, `[A-Za-z_][A-Za-z0-9_]*`".into())
    }
}

/// `ty`'s fields checked, `ids` being every declared type's; its mistakes added to `errors`.
fn fields(
    ty: &TypeDeclaration,
    ids: &HashSet<&str>,
    errors: &mut Vec<DeclarationError>,
) -> Vec<Field> {
    let mut seen = HashSet::new();
    let mut fields = Vec::new();
    for declared in &ty.fields {
        let place = format!("{}.{}", ty.id, declared.id);
        let duplicate = !seen.insert(declared.id.as_str());
        match field(declared, ids, duplicate) {
            Ok(field) => fields.push(field),
            Err(reason) => errors.push(DeclarationError { place, reason }),
        }
    }
    fields
}

/// `declared` checked, or why it can't be: `duplicate` when its type has another field of its identifier.
fn field(
    declared: &FieldDeclaration,
    ids: &HashSet<&str>,
    duplicate: bool,
) -> Result<Field, String> {
    if !is_identifier(&declared.id) {
        return Err("an identifier is a CEL identifier, `[A-Za-z_][A-Za-z0-9_]*`".into());
    }
    if let Some(reason) = reserved::as_field(&declared.id) {
        return Err(reason);
    }
    if duplicate {
        return Err("two fields of the type have this identifier".into());
    }
    let WrittenType {
        field_type,
        optional,
    } = WrittenType::read(&declared.written_type)?;
    if let Some(named) = field_type.object_type().filter(|id| !ids.contains(id)) {
        return Err(format!("`{named}` names no declared type"));
    }
    let unset = unset_value(declared, &field_type, optional)?;
    Ok(Field {
        id: declared.id.clone(),
        label: declared.label.clone(),
        field_type,
        optional,
        doc: declared.doc.clone(),
        unset,
    })
}

/// What a field of `field_type` reads as when unset, or why it has nothing to read as.
fn unset_value(
    declared: &FieldDeclaration,
    field_type: &FieldType,
    optional: bool,
) -> Result<Option<Json>, String> {
    match &declared.default {
        Some(_) if matches!(field_type, FieldType::Object(_)) => Err(
            "a link takes no `default`: unset, it reads as its type's empty object".into(),
        ),
        Some(default) if !field_type.fits(default) => {
            Err(format!("its `default` isn't a `{field_type}`"))
        }
        Some(default) => Ok(Some(default.clone())),
        None if optional || matches!(field_type, FieldType::Object(_)) => Ok(None),
        None => field_type.zero().map(Some).ok_or_else(|| {
            format!("a `{field_type}` has no zero value, so the field must be optional or have a `default`")
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn check(declared: Json) -> Result<ObjectTypes, Vec<DeclarationError>> {
        let declared: Vec<TypeDeclaration> =
            serde_json::from_value(declared).expect("declarations");
        ObjectTypes::new(&declared)
    }

    /// The places and reasons `declared` is refused with.
    fn refused(declared: Json) -> Vec<String> {
        check(declared)
            .expect_err("refused")
            .iter()
            .map(ToString::to_string)
            .collect()
    }

    fn book(fields: &Json) -> Json {
        json!([{ "id": "Book", "label": "Book", "fields": fields }])
    }

    #[test]
    fn well_declared_types_are_kept_with_what_unset_fields_read_as() {
        let types = check(json!([
            { "id": "Task", "label": "Task", "fields": [
                { "id": "name", "label": "Name", "type": "string", "doc": "What to do." },
                { "id": "parent", "label": "Parent", "type": "Task" },
                { "id": "start", "label": "Start", "type": "date", "default": "2026-01-01" },
                { "id": "due_date", "label": "Due date", "type": "date?" },
                { "id": "tags", "label": "Tags", "type": "list<string>" } ] }
        ]))
        .expect("well declared");
        let task = types.get("Task").expect("Task");
        let unset: Vec<Option<Json>> = task
            .fields
            .iter()
            .map(|field| field.unset.clone())
            .collect();
        assert_eq!(
            unset,
            [
                Some(json!("")),
                None,
                Some(json!("2026-01-01")),
                None,
                Some(json!([]))
            ]
        );
        assert_eq!(
            task.field("name").and_then(|name| name.doc.as_deref()),
            Some("What to do.")
        );
        assert_eq!(task.label, "Task");
        assert_eq!(types.types().len(), 1);
        assert_eq!(types.get("Book"), None);
        assert_eq!(task.field("owner"), None);
    }

    #[test]
    fn type_identifiers_are_identifiers_unique_and_no_types_name() {
        assert_eq!(
            refused(json!([
                { "id": "Reading list", "label": "Reading list", "fields": [] },
                { "id": "map", "label": "Map", "fields": [] },
                { "id": "number", "label": "Number", "fields": [] },
                { "id": "Book", "label": "Book", "fields": [] },
                { "id": "Book", "label": "Another book", "fields": [] }
            ])),
            [
                "`Reading list`: an identifier is a CEL identifier, `[A-Za-z_][A-Za-z0-9_]*`",
                "`map`: `map` is a type's name already, so no object type may be named it",
                "`number`: `number` is a type's name already, so no object type may be named it",
                "`Book`: two types have this identifier",
            ]
        );
    }

    #[test]
    fn field_identifiers_are_identifiers_unique_and_no_cel_words() {
        assert_eq!(
            refused(book(&json!([
                { "id": "Due date", "label": "Due date", "type": "date?" },
                { "id": "in", "label": "In", "type": "string" },
                { "id": "title", "label": "Title", "type": "string" },
                { "id": "title", "label": "Title again", "type": "string" }
            ]))),
            [
                "`Book.Due date`: an identifier is a CEL identifier, `[A-Za-z_][A-Za-z0-9_]*`",
                "`Book.in`: `in` is a reserved word or type name of CEL, so expressions can't read a field named it",
                "`Book.title`: two fields of the type have this identifier",
            ]
        );
    }

    #[test]
    fn field_types_are_types_of_declared_objects() {
        assert_eq!(
            refused(book(&json!([
                { "id": "author", "label": "Author", "type": "Author" },
                { "id": "shelves", "label": "Shelves", "type": "list<Shelf>" },
                { "id": "ratings", "label": "Ratings", "type": "list<number?>" },
                { "id": "meta", "label": "Meta", "type": "object" }
            ]))),
            [
                "`Book.author`: `Author` names no declared type",
                "`Book.shelves`: `Shelf` names no declared type",
                "`Book.ratings`: a list or a map holds values, so `number?` can't be optional: one that may be missing is empty when unset",
                "`Book.meta`: `object` isn't a field's type: a field takes a type of the expressions' profile (`string`, `number`, `boolean`, `int`, `uint`, `timestamp`, `duration`), `date`, a grammar type, `list<T>`, `map<T>` or an object type",
            ]
        );
    }

    #[test]
    fn defaults_fit_their_field_and_types_without_a_zero_need_one() {
        assert_eq!(
            refused(book(&json!([
                { "id": "pages", "label": "Pages", "type": "number", "default": "many" },
                { "id": "next", "label": "Next", "type": "Book", "default": {} },
                { "id": "due", "label": "Due", "type": "date" },
                { "id": "tint", "label": "Tint", "type": "color" },
                { "id": "lent", "label": "Lent", "type": "date", "default": "2026-10-21" },
                { "id": "read", "label": "Read", "type": "boolean?", "default": true },
                { "id": "opened", "label": "Opened", "type": "timestamp", "default": "yesterday" },
                { "id": "closed", "label": "Closed", "type": "timestamp" },
                { "id": "started", "label": "Started", "type": "timestamp", "default": "2026-10-21T10:00:00Z" },
                { "id": "spent", "label": "Spent", "type": "duration" }
            ]))),
            [
                "`Book.pages`: its `default` isn't a `number`",
                "`Book.next`: a link takes no `default`: unset, it reads as its type's empty object",
                "`Book.due`: a `date` has no zero value, so the field must be optional or have a `default`",
                "`Book.tint`: a `color` has no zero value, so the field must be optional or have a `default`",
                "`Book.opened`: its `default` isn't a `timestamp`",
                "`Book.closed`: a `timestamp` has no zero value, so the field must be optional or have a `default`",
            ]
        );
    }

    #[test]
    fn sources_are_given_an_object_type_or_a_list_of_one() {
        let declared = book(&json!([{ "id": "title", "label": "Title", "type": "string" }]));
        let types = check(declared).expect("well declared");
        let named = |pairs: &[(&str, &str)]| {
            pairs
                .iter()
                .map(|(name, ty)| ((*name).to_string(), (*ty).to_string()))
                .collect::<BTreeMap<_, _>>()
        };
        let with_sources = types
            .clone()
            .with_sources(&named(&[("current-book", "Book"), ("books", "list<Book>")]))
            .expect("well named");
        assert_eq!(
            with_sources.source("current-book"),
            Some(&FieldType::Object("Book".into()))
        );
        assert_eq!(with_sources.source("tasks"), None);
        let refusals: Vec<String> = types
            .with_sources(&named(&[
                ("a", "Shelf"),
                ("b", "string"),
                ("c", "Book?"),
                ("d", "list<list<Book>>"),
                ("e", "map<Book>"),
                ("f", "list<"),
            ]))
            .expect_err("refused")
            .iter()
            .map(ToString::to_string)
            .collect();
        let not_a_source = |place: &str, ty: &str| {
            format!(
                "`host:{place}`: `{ty}` isn't a source's type: a `host:` source given as objects is an object type or a list of one"
            )
        };
        assert_eq!(
            refusals,
            [
                "`host:a`: `Shelf` names no declared type".to_string(),
                not_a_source("b", "string"),
                not_a_source("c", "Book?"),
                not_a_source("d", "list<list<Book>>"),
                not_a_source("e", "map<Book>"),
                not_a_source("f", "list<"),
            ]
        );
    }

    #[test]
    fn an_error_says_where_and_what() {
        let error = DeclarationError {
            place: "Book.rating".into(),
            reason: "its `default` isn't a `number`".into(),
        };
        assert_eq!(
            error.to_string(),
            "`Book.rating`: its `default` isn't a `number`"
        );
    }
}
