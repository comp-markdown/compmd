//! A host's object as a value (spec §8.6): its type and its id, the host's string for the record, or no id for its
//! type's empty object; its fields are read through the processing's reader when an expression reads them.

use super::object_reader::ObjectReader;
use super::object_type::ObjectRef;
use std::fmt;
use std::rc::Rc;

/// One of a host's objects, or a type's empty object.
pub struct Object {
    ty: ObjectRef,
    id: Option<Rc<str>>,
    reader: Rc<ObjectReader>,
}

impl Object {
    pub(crate) fn new(ty: ObjectRef, id: Option<Rc<str>>, reader: Rc<ObjectReader>) -> Self {
        Self { ty, id, reader }
    }

    /// Its type.
    #[must_use]
    pub fn ty(&self) -> &ObjectRef {
        &self.ty
    }

    /// Its id; `None` for its type's empty object.
    #[must_use]
    pub fn id(&self) -> Option<&str> {
        self.id.as_deref()
    }

    /// The reader its fields are read through.
    pub(crate) fn reader(&self) -> &Rc<ObjectReader> {
        &self.reader
    }

    /// Whether it is the record `other` is: one type and one id. The empty object is no record, so it is never one,
    /// not even itself.
    #[must_use]
    pub fn is_same_record(&self, other: &Self) -> bool {
        self.ty == other.ty && self.id.is_some() && self.id == other.id
    }
}

impl fmt::Debug for Object {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}({})", self.ty.id(), self.id().unwrap_or("empty"))
    }
}
