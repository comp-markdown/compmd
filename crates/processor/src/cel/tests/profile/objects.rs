//! A host's object types as the checker types them (spec §8.6): a field's type, an optional field, an unknown field
//! with the nearest, `has()` and `.?`, equality between one type only, and an object that isn't a map.

use crate::cel::{ObjectRef, Program, Scope, Type};
use crate::host::{ObjectTypes, TypeDeclaration};
use crate::md::Signatures;
use serde_json::json;
use std::rc::Rc;

/// What checking an expression gives: its type as written, or the 1-based column and message it is refused with.
#[derive(Debug, PartialEq)]
enum CheckOutcome {
    Typed(&'static str),
    Refused(usize, &'static str),
}

use CheckOutcome::{Refused, Typed};

/// A library's books and their authors, and tasks that link to their parents.
fn declarations() -> Rc<ObjectTypes> {
    let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
        { "id": "Book", "label": "Book", "fields": [
            { "id": "title", "label": "Title", "type": "string" },
            { "id": "author", "label": "Author", "type": "Author" },
            { "id": "rating", "label": "Rating", "type": "number?" },
            { "id": "due_date", "label": "Due date", "type": "date?" } ] },
        { "id": "Author", "label": "Author", "fields": [
            { "id": "name", "label": "Name", "type": "string" },
            { "id": "books", "label": "Books", "type": "list<Book>" } ] },
        { "id": "ReadingList", "label": "Reading list", "fields": [
            { "id": "books", "label": "Books", "type": "list<Book>" } ] }
    ]))
    .expect("declarations");
    Rc::new(ObjectTypes::new(&declared).expect("well declared"))
}

fn check(source: &str) -> Result<Type, (usize, String)> {
    let types = declarations();
    let object = |id: &str| Type::Object(ObjectRef::new(&types, id).expect("declared"));
    let scope = Scope::default()
        .with("book", object("Book"))
        .with("other", object("Book"))
        .with("author", object("Author"))
        .with("list", object("ReadingList"))
        .with("anything", Type::Dyn);
    Program::parse(source)
        .and_then(|program| program.check(&scope, &Signatures))
        .map_err(|error| (error.at() + 1, error.message().to_string()))
}

/// Checks each row, and lists the ones that give something else. A refusal's message is compared when the row gives
/// one, and only its column otherwise.
fn rows(rows: &[(&str, CheckOutcome)]) {
    let wrong: Vec<String> = rows
        .iter()
        .filter(|(source, expected)| match (check(source), expected) {
            (Ok(ty), Typed(written)) => ty.to_string() != *written,
            (Err((at, message)), Refused(column, expected)) => {
                at != *column || (!expected.is_empty() && message != *expected)
            }
            _ => true,
        })
        .map(|(source, expected)| {
            format!(
                "{source}\n    expected {expected:?}\n    got      {:?}",
                check(source)
            )
        })
        .collect();
    assert!(
        wrong.is_empty(),
        "{} of {} rows:\n{}",
        wrong.len(),
        rows.len(),
        wrong.join("\n")
    );
}

#[test]
fn a_field_has_its_declared_type_through_links() {
    rows(&[
        ("book", Typed("Book")),
        ("book.title", Typed("string")),
        ("book.author", Typed("Author")),
        ("book.author.name", Typed("string")),
        ("book.author.books", Typed("list(Book)")),
        (
            "book.author.books[0].author.books[0].title",
            Typed("string"),
        ),
        ("book.due_date", Typed("optional(date)")),
        ("book.rating", Typed("optional(double)")),
        ("book.rating.orValue(0.0)", Typed("double")),
        ("list", Typed("Reading list (ReadingList)")),
    ]);
}

#[test]
fn an_unknown_field_is_refused_where_it_is_written_with_the_nearest() {
    rows(&[
        (
            "book.autor",
            Refused(6, "`Book` has no field `autor`; did you mean `author`?"),
        ),
        (
            "has(book.autor)",
            Refused(10, "`Book` has no field `autor`; did you mean `author`?"),
        ),
        (
            "book.?autor",
            Refused(7, "`Book` has no field `autor`; did you mean `author`?"),
        ),
        (
            "book.author.zzz",
            Refused(13, "`Author` has no field `zzz`"),
        ),
        (
            "list.bocks",
            Refused(
                6,
                "`Reading list (ReadingList)` has no field `bocks`; did you mean `books`?",
            ),
        ),
    ]);
}

#[test]
fn has_asks_whether_a_field_is_set_and_dot_question_reads_it_as_an_optional() {
    rows(&[
        ("has(book.author)", Typed("bool")),
        ("has(book.author.name)", Typed("bool")),
        ("book.?author", Typed("optional(Author)")),
        ("book.?author.optMap(a, a.name)", Typed("optional(string)")),
        // An optional field's own optional: `.?` doesn't nest it.
        ("book.?rating", Typed("optional(double)")),
        ("book.?author.name", Typed("optional(string)")),
    ]);
}

#[test]
fn equality_is_between_one_object_type_alone() {
    rows(&[
        ("book == other", Typed("bool")),
        ("book.author != other.author", Typed("bool")),
        ("book == anything", Typed("bool")),
        ("book in author.books", Typed("bool")),
        (
            "author.books.filter(b, b.author == author)",
            Typed("list(Book)"),
        ),
        (
            "book == \"book-17\"",
            Refused(1, "'==' can't be applied to Book and string"),
        ),
        ("book == author", Refused(1, "")),
        ("book.author == null", Refused(1, "")),
        ("\"book-17\" in author.books", Refused(1, "")),
    ]);
}

#[test]
fn an_object_isnt_a_map() {
    rows(&[
        ("\"title\" in book", Refused(1, "")),
        ("size(book)", Refused(1, "")),
        ("book.exists(f, f == \"title\")", Refused(6, "")),
        ("book[\"title\"]", Refused(5, "")),
        ("author.books.map(b, b.title)", Typed("list(string)")),
        (
            "author.books.exists(b, has(b.rating) && b.rating.value() > 4.0)",
            Typed("bool"),
        ),
        ("size(author.books)", Typed("int")),
        (
            "{\"title\": book.title, ?\"rating\": book.rating}",
            Typed("map(string, dyn)"),
        ),
    ]);
}
