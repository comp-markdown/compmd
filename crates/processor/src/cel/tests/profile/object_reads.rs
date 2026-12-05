//! A host's objects evaluated (spec §8.6): fields read through links when an expression reads them, once each; what an
//! unset field reads as; `has()` and `.?`; identity, the empty object equal to nothing; a failed read; values that don't
//! fit, counted; the budget spent for what the host gives. The design's *Examples* (docs/host-object-types.md).

use super::{NOW, Zones};
use crate::cel::{Misfit, ObjectReader, ObjectRef, Program, Scope, Type, Values};
use crate::host::{ObjectTypes, Objects, ReadError, TypeDeclaration};
use crate::md::{Md, Signatures};
use serde_json::{Map, Value as Json, json};
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

/// The declarations: books by authors in countries, and tasks linked to their parents.
fn declarations() -> Rc<ObjectTypes> {
    let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
        { "id": "Book", "label": "Book", "fields": [
            { "id": "title", "label": "Title", "type": "string" },
            { "id": "author", "label": "Author", "type": "Author" },
            { "id": "rating", "label": "Rating", "type": "number?" },
            { "id": "pages", "label": "Pages", "type": "number", "default": 100 },
            { "id": "tags", "label": "Tags", "type": "list<string>" },
            { "id": "counts", "label": "Counts", "type": "map<number>" },
            { "id": "opened", "label": "Opened", "type": "timestamp?" },
            { "id": "due", "label": "Due", "type": "timestamp", "default": "2026-01-01T00:00:00Z" },
            { "id": "loan", "label": "Loan", "type": "duration" },
            { "id": "copies", "label": "Copies", "type": "int" },
            { "id": "shelf", "label": "Shelf", "type": "uint" } ] },
        { "id": "Author", "label": "Author", "fields": [
            { "id": "name", "label": "Name", "type": "string" },
            { "id": "country", "label": "Country", "type": "Country" },
            { "id": "books", "label": "Books", "type": "list<Book>" } ] },
        { "id": "Country", "label": "Country", "fields": [{ "id": "name", "label": "Name", "type": "string" }] },
        { "id": "Task", "label": "Task", "fields": [
            { "id": "name", "label": "Name", "type": "string" },
            { "id": "parent", "label": "Parent", "type": "Task" } ] }
    ]))
    .expect("declarations");
    Rc::new(ObjectTypes::new(&declared).expect("well declared"))
}

/// The host's records, which counts each field it is asked for and fails to read `b9`'s author.
struct Library {
    records: HashMap<String, HashMap<String, Map<String, Json>>>,
    asked: RefCell<Vec<String>>,
}

impl Objects for Library {
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError> {
        self.asked
            .borrow_mut()
            .push(format!("{ty}.{field} of {id}"));
        if (ty, id, field) == ("Book", "b9", "author") {
            return Err(ReadError("the library is offline".into()));
        }
        self.records.field(ty, id, field)
    }
}

fn library() -> Rc<Library> {
    let book = |id: &str| json!({ "$object": "Book", "id": id });
    let author = |id: &str| json!({ "$object": "Author", "id": id });
    let task = |id: &str| json!({ "$object": "Task", "id": id });
    let records = serde_json::from_value(json!({
        "Book": {
            "b1": { "title": "Dune", "author": author("a3"), "rating": 4.5, "tags": ["sand"], "counts": { "loans": 3 },
                    "opened": "2026-10-21T09:00:00Z", "due": "2026-10-28T09:00:00+02:00", "loan": "5400s", "copies": 2, "shelf": 7 },
            "b2": { "title": "Children of Dune", "author": author("a3") },
            "b3": { "title": "Anonymous verses" },
            "b4": { "title": "The Dispossessed", "author": author("a5"), "rating": "great", "pages": "many", "tags": "sf", "counts": [],
                    "opened": "soon", "due": 0, "loan": "long", "copies": 1.5, "shelf": -1 },
            "b5": { "title": "Atlas", "author": { "$object": "Country", "id": "usa" }, "counts": { "loans": "many" } },
            "b9": { "title": "Lost" }
        },
        "Author": {
            "a3": { "name": "Frank", "country": { "$object": "Country", "id": "usa" }, "books": [book("b1"), book("b2")] },
            "a5": { "name": "Ursula", "books": [book("b4")] }
        },
        "Country": { "usa": { "name": "USA" } },
        "Task": {
            "t1": { "name": "Garden", "parent": task("t2") },
            "t2": { "name": "Shed", "parent": task("t1") },
            "t3": { "name": "Fence" },
            "t4": { "name": "Gate" }
        }
    }))
    .expect("records");
    Rc::new(Library {
        records,
        asked: RefCell::default(),
    })
}

/// A processing: the library's reader, and its variables.
struct Processing {
    library: Rc<Library>,
    reader: Rc<ObjectReader>,
    scope: Scope,
    values: Values,
}

impl Processing {
    fn new() -> Self {
        let (types, library) = (declarations(), library());
        let reader = ObjectReader::new(Rc::clone(&types), Rc::clone(&library) as Rc<dyn Objects>);
        let variables = [
            ("book", "Book", json!({ "$object": "Book", "id": "b1" })),
            ("other", "Book", json!({ "$object": "Book", "id": "b2" })),
            ("nameless", "Book", json!({ "$object": "Book", "id": "b3" })),
            ("misfit", "Book", json!({ "$object": "Book", "id": "b4" })),
            ("broken", "Book", json!({ "$object": "Book", "id": "b9" })),
            ("atlas", "Book", json!({ "$object": "Book", "id": "b5" })),
            ("task", "Task", json!({ "$object": "Task", "id": "t1" })),
            ("none", "Task", json!({ "$object": "Task" })),
        ];
        let (mut scope, mut values) = (Scope::default(), Values::default());
        for (name, ty, json) in variables {
            let ty = Type::Object(ObjectRef::new(&types, ty).expect("declared"));
            scope = scope.with(name, ty);
            values = values.with(name, reader.value(&json).expect("an object"));
        }
        let tasks =
            json!(["t1", "t2", "t3", "t4"].map(|id| json!({ "$object": "Task", "id": id })));
        let task_type = Type::Object(ObjectRef::new(&types, "Task").expect("declared"));
        Self {
            scope: scope.with("tasks", Type::list(task_type)),
            values: values.with("tasks", reader.value(&tasks).expect("objects")),
            library,
            reader,
        }
    }

    /// What `source` gives, as JSON, or the 1-based column and message it fails with.
    fn run(&self, source: &str) -> Result<Json, (usize, String)> {
        let program = Program::parse(source)
            .and_then(|program| program.check(&self.scope, &Signatures).map(|_| program))
            .map_err(|error| (error.at() + 1, format!("refused: {}", error.message())))?;
        program
            .evaluate(&self.values, &Md::new(NOW, "en", "UTC", &Zones))
            .map(|value| value.to_json())
            .map_err(|error| (error.at() + 1, error.message().to_string()))
    }
}

/// Runs each row in one processing, and lists the ones that give something else.
fn rows(rows: &[(&str, Json)]) {
    let processing = Processing::new();
    let wrong: Vec<String> = rows
        .iter()
        .filter_map(|(source, expected)| {
            let got = processing.run(source);
            (got.as_ref() != Ok(expected))
                .then(|| format!("{source}\n    expected {expected}\n    got      {got:?}"))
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
fn the_designs_examples_read_through_links_and_unset_ones() {
    rows(&[
        // All set, no country (Ursula), no author (b3).
        ("book.author.name", json!("Frank")),
        ("misfit.author.name", json!("Ursula")),
        ("nameless.author.name", json!("")),
        ("book.author.country.name", json!("USA")),
        ("misfit.author.country.name", json!("")),
        ("nameless.author.country.name", json!("")),
        (
            "[has(book.author), has(misfit.author), has(nameless.author)]",
            json!([true, true, false]),
        ),
        (
            "[has(book.author.country), has(misfit.author.country), has(nameless.author.country)]",
            json!([true, false, false]),
        ),
        ("book.author == other.author", json!(true)),
        ("nameless.author == other.author", json!(false)),
        ("book.rating.orValue(0.0)", json!(4.5)),
        ("nameless.rating.orValue(0.0)", json!(0)),
        ("book.?author.optMap(a, a.name)", json!("Frank")),
        (
            "nameless.?author.optMap(a, a.name).hasValue()",
            json!(false),
        ),
        (
            "book.author.books.map(b, b.title)",
            json!(["Dune", "Children of Dune"]),
        ),
        (
            "book.author.books.exists(b, has(b.rating) && b.rating.value() > 4.0)",
            json!(true),
        ),
        ("size(book.author.books.filter(b, has(b.author)))", json!(2)),
    ]);
}

#[test]
fn an_unset_field_reads_as_its_default_zero_or_none() {
    rows(&[
        ("nameless.tags", json!([])),
        ("nameless.pages", json!(100)),
        ("book.?rating", json!(4.5)),
        ("nameless.?rating.hasValue()", json!(false)),
        ("book.?title", json!("Dune")),
        ("nameless.?author.hasValue()", json!(false)),
        ("book.?author.?name", json!("Frank")),
        ("book.counts.loans", json!(3)),
        ("nameless.counts", json!({})),
        // A value of another shape, or a link to another type, doesn't fit: it reads as unset.
        (
            "[misfit.tags, misfit.counts, atlas.counts]",
            json!([[], {}, {}]),
        ),
        ("[atlas.author.name, has(atlas.author)]", json!(["", false])),
        // The empty object, a source with no record: every field unset.
        (
            "[none.name, has(none.name), has(none.parent), none.parent.parent.name]",
            json!(["", false, false, ""]),
        ),
    ]);
}

#[test]
fn the_profiles_types_read_as_their_values_and_compute() {
    rows(&[
        ("string(book.opened.value())", json!("2026-10-21T09:00:00Z")),
        // 09:00 at +02:00 is 07:00 in UTC: a week less two hours.
        (
            "book.due - book.opened.value() == duration('166h')",
            json!(true),
        ),
        ("book.opened.value().getHours('UTC')", json!(9)),
        ("string(book.loan)", json!("5400s")),
        ("book.loan > duration('1h')", json!(true)),
        ("[book.copies + 1, book.shelf + 1u]", json!([3, 8])),
        // Unset: a default read by its type, the zero values, none.
        ("string(nameless.due)", json!("2026-01-01T00:00:00Z")),
        ("string(nameless.loan)", json!("0s")),
        ("[nameless.copies, nameless.shelf]", json!([0, 0])),
        ("nameless.?opened.hasValue()", json!(false)),
        // Values that don't parse, or a number that isn't whole or is below zero, read as unset.
        (
            "[misfit.?opened.hasValue(), string(misfit.due), string(misfit.loan), misfit.copies, misfit.shelf]",
            json!([false, "2026-01-01T00:00:00Z", "0s", 0, 0]),
        ),
        ("[has(book.loan), has(misfit.loan)]", json!([true, false])),
    ]);
}

#[test]
fn equality_is_identity_and_the_empty_object_equals_nothing() {
    rows(&[
        ("task.parent.parent == task", json!(true)),
        ("task.parent.parent.name", json!("Garden")),
        (
            "tasks.filter(t, t.parent == task.parent).map(t, t.name)",
            json!(["Garden"]),
        ),
        // A top-level task's siblings: none, an unset parent equals no other.
        ("tasks.filter(t, t.parent == tasks[2].parent)", json!([])),
        ("tasks[2].parent == tasks[2].parent", json!(false)),
        ("none == none", json!(false)),
        ("tasks[3].parent != tasks[2].parent", json!(true)),
        ("task in tasks", json!(true)),
        ("none in tasks", json!(false)),
        ("book.author.books[0] == book", json!(true)),
        ("book == other", json!(false)),
        ("[book, other][1] == other", json!(true)),
        // Different types through `dyn` are unequal.
        ("[book, task][0] == [task, book][0]", json!(false)),
        (
            "{\"title\": book.title, ?\"rating\": book.rating, ?\"none\": nameless.rating}",
            json!({ "title": "Dune", "rating": 4.5 }),
        ),
    ]);
}

#[test]
fn a_failed_read_is_an_error_where_the_field_is_written_every_time() {
    let processing = Processing::new();
    let message =
        "the host couldn't read `Book.author` of `b9`: the library is offline".to_string();
    assert_eq!(
        processing.run("broken.author.name"),
        Err((8, message.clone()))
    );
    assert_eq!(
        processing.run("has(broken.author)"),
        Err((12, message.clone()))
    );
    assert_eq!(processing.run("broken.?author"), Err((9, message)));
    assert_eq!(processing.run("broken.title"), Ok(json!("Lost")));
    // A field the type lacks, reached through `dyn`, where the checker couldn't tell.
    let no_title = "`Task` has no field `title`".to_string();
    assert_eq!(
        processing.run("[book, task][1].title"),
        Err((17, no_title.clone()))
    );
    assert_eq!(
        processing.run("has([book, task][1].title)"),
        Err((21, no_title))
    );
    let asked = processing.library.asked.borrow();
    assert_eq!(
        asked
            .iter()
            .filter(|asked| *asked == "Book.author of b9")
            .count(),
        1,
        "asked once, kept failed"
    );
}

#[test]
fn a_field_is_asked_for_once_in_a_processing() {
    let processing = Processing::new();
    for _ in 0..3 {
        assert_eq!(
            processing.run("book.author.name + book.title"),
            Ok(json!("FrankDune"))
        );
    }
    assert_eq!(
        *processing.library.asked.borrow(),
        ["Book.author of b1", "Author.name of a3", "Book.title of b1"]
    );
    // A new processing asks again.
    let again = Processing::new();
    assert_eq!(again.run("book.title"), Ok(json!("Dune")));
    assert_eq!(*again.library.asked.borrow(), ["Book.title of b1"]);
}

#[test]
fn a_value_that_doesnt_fit_reads_as_unset_and_is_counted_once_per_field() {
    let processing = Processing::new();
    assert_eq!(processing.run("misfit.rating.hasValue()"), Ok(json!(false)));
    assert_eq!(processing.run("has(misfit.rating)"), Ok(json!(false)));
    assert_eq!(processing.run("misfit.pages"), Ok(json!(100)));
    assert_eq!(
        processing.run("misfit.rating.orValue(1.0) + misfit.pages"),
        Ok(json!(101))
    );
    assert_eq!(
        processing.run("size(misfit.counts) + size(atlas.counts)"),
        Ok(json!(0))
    );
    // Each record's value once, however often it is read: two records' counts, one record's pages and rating.
    let misfit = |field: &str, count| Misfit {
        ty: "Book".into(),
        field: field.into(),
        count,
    };
    assert_eq!(
        processing.reader.misfits(),
        [misfit("counts", 2), misfit("pages", 1), misfit("rating", 1)]
    );
}

#[test]
fn an_object_is_written_as_the_host_gives_it_and_never_as_text() {
    let processing = Processing::new();
    assert_eq!(
        processing.run("book"),
        Ok(json!({ "$object": "Book", "id": "b1" }))
    );
    assert_eq!(processing.run("none"), Ok(json!({ "$object": "Task" })));
    let reader = &processing.reader;
    let book = reader
        .value(&json!({ "$object": "Book", "id": "b1" }))
        .expect("an object");
    assert_eq!(
        book.written(),
        Err("an object can't be shown; show one of its fields")
    );
    assert_eq!(book.kind(), "object");
    assert_eq!(book.text(), r#"{"$object":"Book","id":"b1"}"#);
    assert_eq!(format!("{book:?}"), "Object(Book(b1))");
    let none = reader
        .value(&json!({ "$object": "Task" }))
        .expect("the empty object");
    assert_eq!(format!("{none:?}"), "Object(Task(empty))");
    assert!(format!("{reader:?}").starts_with("ObjectReader"));
    for not_one in [
        json!({ "$object": "Shelf", "id": "s1" }),
        json!({ "$object": "Book", "id": 7 }),
        json!("b1"),
        json!([{ "id": "b1" }]),
    ] {
        assert!(reader.value(&not_one).is_none(), "{not_one}");
    }
}

#[test]
fn the_budget_is_spent_for_what_the_host_gives_once() {
    let processing = Processing::new();
    let program = |source: &str| Program::parse(source).expect("an expression");
    let md = Md::new(NOW, "en", "UTC", &Zones);
    let title = program("book.title");
    // The first read asks the host: one step a node, and the size of `"Dune"`, 6 characters as JSON.
    assert!(title.evaluate_within(&processing.values, &md, 8).is_ok());
    let fresh = Processing::new();
    assert!(
        title.evaluate_within(&fresh.values, &md, 7).is_err(),
        "too little for the first read"
    );
    // A later read of the kept value costs its node alone.
    assert!(title.evaluate_within(&processing.values, &md, 2).is_ok());
}
