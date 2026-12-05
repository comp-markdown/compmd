//! A host's object type as the checker types an expression by it (spec §8.6): the host's declarations and the type's
//! identifier, so a field's type, an object type itself, is found in the same declarations.

use super::types::Type;
use crate::host::{Field, FieldType, ObjectType, ObjectTypes};
use crate::tree::TypeName;
use std::fmt;
use std::rc::Rc;

/// One of a host's object types, with the declarations it is one of.
#[derive(Clone, Debug)]
pub struct ObjectRef {
    types: Rc<ObjectTypes>,
    id: String,
}

impl ObjectRef {
    /// The type `id` of `types`, or `None` when they declare none of that identifier.
    #[must_use]
    pub fn new(types: &Rc<ObjectTypes>, id: &str) -> Option<Self> {
        types.get(id).map(|_| Self {
            types: Rc::clone(types),
            id: id.to_string(),
        })
    }

    /// Its identifier, `Book`.
    #[must_use]
    pub fn id(&self) -> &str {
        &self.id
    }
    /// Its declaration.
    fn declared(&self) -> &ObjectType {
        self.types
            .get(&self.id)
            .expect("an ObjectRef names a declared type")
    }

    /// The field `name`, and the type a read of it gives: an optional field's is `optional(T)`.
    #[must_use]
    pub fn field(&self, name: &str) -> Option<(&Field, Type)> {
        let field = self.declared().field(name)?;
        let ty = self.type_of(&field.field_type);
        Some((
            field,
            if field.optional {
                Type::optional(ty)
            } else {
                ty
            },
        ))
    }

    /// Every field's identifier, in declared order.
    pub(crate) fn field_names(&self) -> impl Iterator<Item = &str> {
        self.declared().fields.iter().map(|field| field.id.as_str())
    }

    /// The CEL type of a field's type, an object type found in the same declarations.
    fn type_of(&self, field_type: &FieldType) -> Type {
        match field_type {
            FieldType::String => Type::String,
            FieldType::Number => Type::Double,
            FieldType::Boolean => Type::Bool,
            FieldType::Int => Type::Int,
            FieldType::Uint => Type::Uint,
            FieldType::Timestamp => Type::Timestamp,
            FieldType::Duration => Type::Duration,
            FieldType::Grammar(TypeName::Date) => Type::Date,
            FieldType::Grammar(name) => Type::Grammar(name.name()),
            FieldType::List(element) => Type::list(self.type_of(element)),
            FieldType::Map(value) => Type::map(Type::String, self.type_of(value)),
            FieldType::Object(id) => Self::new(&self.types, id).map_or(Type::Dyn, Type::Object),
        }
    }
}

/// Two are one type when they have one identifier in one set of declarations.
impl PartialEq for ObjectRef {
    fn eq(&self, other: &Self) -> bool {
        self.id == other.id && (Rc::ptr_eq(&self.types, &other.types) || self.types == other.types)
    }
}

/// By its label, with its identifier beside it when they differ: `Reading list (ReadingList)`.
impl fmt::Display for ObjectRef {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let label = &self.declared().label;
        if *label == self.id {
            f.write_str(label)
        } else {
            write!(f, "{label} ({})", self.id)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::host::TypeDeclaration;
    use serde_json::json;

    pub(crate) fn library() -> Rc<ObjectTypes> {
        let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
            { "id": "Book", "label": "Book", "fields": [
                { "id": "title", "label": "Title", "type": "string" },
                { "id": "author", "label": "Author", "type": "Author" },
                { "id": "rating", "label": "Rating", "type": "number?" },
                { "id": "due", "label": "Due", "type": "date?" },
                { "id": "tint", "label": "Tint", "type": "color", "default": "red" },
                { "id": "tags", "label": "Tags", "type": "map<list<boolean>>" } ] },
            { "id": "Author", "label": "Writer", "fields": [
                { "id": "books", "label": "Books", "type": "list<Book>" } ] }
        ]))
        .expect("declarations");
        Rc::new(ObjectTypes::new(&declared).expect("well declared"))
    }

    #[test]
    fn fields_have_the_types_of_their_declarations() {
        let types = library();
        let book = ObjectRef::new(&types, "Book").expect("Book");
        let author = ObjectRef::new(&types, "Author").expect("Author");
        let ty = |name: &str| book.field(name).map(|(_, ty)| ty);
        assert_eq!(ty("title"), Some(Type::String));
        assert_eq!(ty("author"), Some(Type::Object(author.clone())));
        assert_eq!(ty("rating"), Some(Type::optional(Type::Double)));
        assert_eq!(ty("due"), Some(Type::optional(Type::Date)));
        assert_eq!(ty("tint"), Some(Type::Grammar("color")));
        assert_eq!(
            ty("tags"),
            Some(Type::map(Type::String, Type::list(Type::Bool)))
        );
        assert_eq!(ty("autor"), None);
        assert_eq!(
            author.field("books").map(|(_, ty)| ty),
            Some(Type::list(Type::Object(book.clone())))
        );
        assert_eq!(
            book.field_names().collect::<Vec<_>>(),
            ["title", "author", "rating", "due", "tint", "tags"]
        );
        assert_eq!(ObjectRef::new(&types, "Shelf"), None);
        assert_eq!(book.id(), "Book");
    }

    #[test]
    fn a_type_is_written_by_its_label_with_its_identifier_when_they_differ() {
        let types = library();
        assert_eq!(
            ObjectRef::new(&types, "Book").expect("Book").to_string(),
            "Book"
        );
        assert_eq!(
            ObjectRef::new(&types, "Author")
                .expect("Author")
                .to_string(),
            "Writer (Author)"
        );
    }

    #[test]
    fn two_are_one_type_by_identifier_in_the_same_declarations() {
        let (one, other) = (library(), library());
        let book = ObjectRef::new(&one, "Book");
        assert_eq!(book, ObjectRef::new(&other, "Book"), "declarations alike");
        assert_ne!(book, ObjectRef::new(&one, "Author"));
    }
}
