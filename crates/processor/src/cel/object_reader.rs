//! The reader of a host's objects for one processing (spec §8.6): it asks the host for a field the first time an
//! expression reads it and keeps the answer, a failed read too, so one processing sees one value of each field; it
//! reads a value by its field's type, and counts the values that don't fit, once per type and field.

use super::object_type::ObjectRef;
use super::object_value::Object;
use super::time::{parse_duration, parse_timestamp};
use super::value::{Key, Value};
use crate::host::{Field, FieldType, ObjectTypes, Objects, ReadError};
use indexmap::IndexMap;
use serde_json::Value as Json;
use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt;
use std::rc::Rc;

/// The key `$object` writes an object's type with, in the JSON a host gives (spec §8.6).
pub const OBJECT_KEY: &str = "$object";

/// A field of a record: its type's identifier, its id and the field's identifier.
type FieldKey = (String, String, String);

/// What the host answers for a field: its value, none when unset, or why it couldn't read it.
type Answer = Result<Option<Json>, ReadError>;

/// A host's objects as one processing reads them. Make one for each processing: what it keeps lasts as long as it.
pub struct ObjectReader {
    types: Rc<ObjectTypes>,
    objects: Rc<dyn Objects>,
    /// Each field read, by type, id and field: the host's answer.
    kept: RefCell<HashMap<FieldKey, Answer>>,
    /// The records whose value for each type's field didn't fit it, by id: each value counted once, however often
    /// it is read.
    misfits: RefCell<BTreeMap<(String, String), BTreeSet<String>>>,
}

/// Values a host gave for a field that don't fit its type: one W128 (spec §8.6).
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct Misfit {
    /// The type's identifier.
    pub ty: String,
    /// The field's identifier.
    pub field: String,
    /// How many values didn't fit.
    pub count: usize,
}

/// What a field read gives the evaluator: the value, and the size of what the host gave for it when this read asked
/// the host, which the evaluation's budget is spent for.
pub(crate) struct FieldRead {
    pub(crate) value: Result<Value, String>,
    pub(crate) asked: usize,
}

impl ObjectReader {
    /// A reader of `objects`, typed by `types`.
    #[must_use]
    pub fn new(types: Rc<ObjectTypes>, objects: Rc<dyn Objects>) -> Rc<Self> {
        Rc::new(Self {
            types,
            objects,
            kept: RefCell::default(),
            misfits: RefCell::default(),
        })
    }

    /// The value of `json` as the host gives a source or a variable: `{"$object": "Book", "id": "book-17"}` an
    /// object, `{"$object": "Book"}` its type's empty object, and a list of them a list. `None` when it is none of
    /// these, or names a type the declarations don't have.
    #[must_use]
    pub fn value(self: &Rc<Self>, json: &Json) -> Option<Value> {
        match json {
            Json::Array(items) => items
                .iter()
                .map(|item| self.object(item, None))
                .collect::<Option<_>>()
                .map(Value::list),
            other => self.object(other, None),
        }
    }

    /// The values that didn't fit their fields so far, by type and field.
    #[must_use]
    pub fn misfits(&self) -> Vec<Misfit> {
        self.misfits
            .borrow()
            .iter()
            .map(|((ty, field), ids)| Misfit {
                ty: ty.clone(),
                field: field.clone(),
                count: ids.len(),
            })
            .collect()
    }

    /// The object `json` writes, of type `expected` when one is: `None` when it isn't one.
    fn object(self: &Rc<Self>, json: &Json, expected: Option<&str>) -> Option<Value> {
        let Json::Object(entries) = json else {
            return None;
        };
        let ty = entries.get(OBJECT_KEY)?.as_str()?;
        if expected.is_some_and(|expected| expected != ty) {
            return None;
        }
        let id = match entries.get("id") {
            None => None,
            Some(Json::String(id)) => Some(Rc::from(id.as_str())),
            Some(_) => return None,
        };
        let ty = ObjectRef::new(&self.types, ty)?;
        Some(Value::Object(Rc::new(Object::new(ty, id, Rc::clone(self)))))
    }

    /// The field `field` of `object`: the host's value read by the field's type, or what an unset field reads as.
    /// `Ok(None)` for an unset field the caller reads as unset; `Err` with the message of a read the host failed.
    pub(crate) fn field(self: &Rc<Self>, object: &Object, field: &str) -> FieldRead {
        let Some((declared, _)) = object.ty().field(field) else {
            return FieldRead {
                value: Err(format!("`{}` has no field `{field}`", object.ty())),
                asked: 0,
            };
        };
        let (given, asked) = self.given(object, field);
        let value = given
            .map(|given| self.read(object, declared, given.as_ref()))
            .map_err(|error| failed(object, field, &error));
        FieldRead { value, asked }
    }

    /// Whether the record `object` is has a value for `field` that fits it (spec §8.6, `has()`): never on the empty
    /// object; `Err` when the host couldn't read it.
    pub(crate) fn has(self: &Rc<Self>, object: &Object, field: &str) -> FieldRead {
        let Some((declared, _)) = object.ty().field(field) else {
            return FieldRead {
                value: Err(format!("`{}` has no field `{field}`", object.ty())),
                asked: 0,
            };
        };
        let (given, asked) = self.given(object, field);
        let value = given
            .map(|given| Value::Bool(given.is_some_and(|given| self.fits(declared, &given))))
            .map_err(|error| failed(object, field, &error));
        FieldRead { value, asked }
    }

    /// What the host gave for `object`'s `field`, asked once, with the size this read asked for: nothing for the
    /// empty object, which is no record.
    fn given(&self, object: &Object, field: &str) -> (Result<Option<Json>, ReadError>, usize) {
        match object.id() {
            None => (Ok(None), 0),
            Some(id) => self.ask(object.ty().id(), id, field),
        }
    }

    /// The host's answer for a field, asked once: with the size of what it gave when this read asked.
    fn ask(&self, ty: &str, id: &str, field: &str) -> (Result<Option<Json>, ReadError>, usize) {
        let key = (ty.to_string(), id.to_string(), field.to_string());
        if let Some(kept) = self.kept.borrow().get(&key) {
            return (kept.clone(), 0);
        }
        let given = self.objects.field(ty, id, field);
        let asked = match &given {
            Ok(Some(json)) => json.to_string().chars().count(),
            _ => 1,
        };
        self.kept.borrow_mut().insert(key, given.clone());
        (given, asked)
    }

    /// What `given`, the host's value for `object`'s field `declared` (`None` when unset), reads as: by the field's
    /// type, or as unset when it doesn't fit, the record counted for that field.
    fn read(self: &Rc<Self>, object: &Object, declared: &Field, given: Option<&Json>) -> Value {
        let found = given.and_then(|given| {
            let value = self.typed(&declared.field_type, given);
            if value.is_none() {
                self.misfits
                    .borrow_mut()
                    .entry((object.ty().id().to_string(), declared.id.clone()))
                    .or_default()
                    .insert(object.id().unwrap_or_default().to_string());
            }
            value
        });
        match (found, declared.optional) {
            (Some(value), true) => Value::optional(Some(value)),
            (Some(value), false) => value,
            (None, true) => Value::optional(None),
            (None, false) => self.unset(declared),
        }
    }

    /// What an unset field that isn't optional reads as: a link, its type's empty object; any other, its default or
    /// its type's zero value.
    fn unset(self: &Rc<Self>, declared: &Field) -> Value {
        if let FieldType::Object(id) = &declared.field_type
            && let Some(ty) = ObjectRef::new(&self.types, id)
        {
            return Value::Object(Rc::new(Object::new(ty, None, Rc::clone(self))));
        }
        // Read by its type, as a given value is: a `timestamp` default is text, an `int`'s a JSON number.
        declared
            .unset
            .as_ref()
            .and_then(|json| self.typed(&declared.field_type, json))
            .unwrap_or(Value::Null)
    }

    /// Whether `given` fits `declared`'s type.
    fn fits(self: &Rc<Self>, declared: &Field, given: &Json) -> bool {
        self.typed(&declared.field_type, given).is_some()
    }

    /// `json` read as a value of `field_type`, or `None` when it doesn't fit.
    fn typed(self: &Rc<Self>, field_type: &FieldType, json: &Json) -> Option<Value> {
        match field_type {
            FieldType::Object(id) => self.object(json, Some(id)),
            FieldType::List(element) => match json {
                Json::Array(items) => items
                    .iter()
                    .map(|item| self.typed(element, item))
                    .collect::<Option<_>>()
                    .map(Value::list),
                _ => None,
            },
            FieldType::Map(value) => match json {
                Json::Object(entries) => entries
                    .iter()
                    .map(|(key, entry)| {
                        Some((
                            Key::String(Rc::from(key.as_str())),
                            self.typed(value, entry)?,
                        ))
                    })
                    .collect::<Option<IndexMap<_, _>>>()
                    .map(|map| Value::Map(Rc::new(map))),
                _ => None,
            },
            FieldType::Int => json.as_i64().map(Value::Int),
            FieldType::Uint => json.as_u64().map(Value::Uint),
            FieldType::Timestamp => json
                .as_str()
                .and_then(parse_timestamp)
                .map(Value::Timestamp),
            FieldType::Duration => json.as_str().and_then(parse_duration).map(Value::Duration),
            scalar => scalar.fits(json).then(|| Value::from_json(json)),
        }
    }
}

/// The message of a read the host failed, with its own words: `` the host couldn't read `Book.author` of `book-17`:
/// … ``.
fn failed(object: &Object, field: &str, error: &ReadError) -> String {
    format!(
        "the host couldn't read `{}.{field}` of `{}`: {error}",
        object.ty().id(),
        object.id().unwrap_or_default()
    )
}

impl fmt::Debug for ObjectReader {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("ObjectReader")
            .field("kept", &self.kept.borrow().len())
            .finish_non_exhaustive()
    }
}
