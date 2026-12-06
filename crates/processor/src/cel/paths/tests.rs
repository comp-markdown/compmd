use super::{FieldBy, Segment};
use crate::cel::Program;

/// Each path `source` reads under `md.doc`, written as a line: a field by dot by its name, one by index as `[name]`,
/// another index as `[#]`, and `*` for each element; checking that a field's range covers what it says it does.
fn read(source: &str) -> Vec<String> {
    let chars: Vec<char> = source.chars().collect();
    Program::parse(source)
        .expect("an expression")
        .paths("md.doc")
        .into_iter()
        .map(|path| {
            path.segments
                .iter()
                .map(|segment| match segment {
                    Segment::Field { name, range, by } => {
                        let written: String = chars[range.clone()].iter().collect();
                        match by {
                            FieldBy::Dot => {
                                assert_eq!(&written, name, "the range is the name");
                                name.clone()
                            }
                            FieldBy::Index => format!("[{written}]"),
                        }
                    }
                    Segment::Index { at } => {
                        assert_eq!(chars[*at], '[', "at the `[`");
                        "[#]".to_string()
                    }
                    Segment::Each { .. } => "*".to_string(),
                })
                .collect::<Vec<_>>()
                .join(".")
        })
        .collect()
}

#[test]
fn a_path_is_as_deep_as_it_is_written() {
    assert_eq!(read("md.doc.price * 2"), ["price"]);
    assert_eq!(read("md.doc.book.author.name"), ["book.author.name"]);
    assert_eq!(read("size(md.doc.tags)"), ["tags"]);
    assert_eq!(read("md.doc.title.size() > 0"), ["title"], "a call ends it");
    assert_eq!(read("md.doc"), [""], "the root read whole");
    assert_eq!(read("has(md.doc.book.author)"), ["book.author"]);
    assert_eq!(
        read("md.data.x + doc.y"),
        Vec::<String>::new(),
        "not under the root"
    );
}

#[test]
fn indexes_by_a_string_by_a_number_and_computed() {
    assert_eq!(
        read(r#"md.doc["due"] < md.doc[r'note'] + md.doc.tasks[0].hours + md.doc.tasks[i].hours"#),
        [
            r#"["due"]"#,
            "[r'note']",
            "tasks.[#].hours",
            "tasks.[#].hours"
        ]
    );
    assert_eq!(
        read("md.doc[md.doc['k']]"),
        ["[#]", "['k']"],
        "an index within an index"
    );
    assert_eq!(
        read("md.doc.?a.?b.orValue(0) + md.doc[?'c']"),
        ["a.b", "['c']"],
        "optionally"
    );
}

#[test]
fn a_comprehensions_variable_stands_for_each_element_of_its_range() {
    assert_eq!(
        read("md.doc.tasks.map(t, t.hours).size()"),
        ["tasks.*.hours"]
    );
    assert_eq!(
        read("md.doc.tasks.exists(t, t.parent.done)"),
        ["tasks.*.parent.done"]
    );
    assert_eq!(
        read("md.doc.tasks.map(t, t.subtasks.map(s, s.hours))"),
        ["tasks.*.subtasks.*.hours"],
        "nested"
    );
    assert_eq!(
        read("md.doc.tasks.all(t, true)"),
        ["tasks.*"],
        "the range, when the variable isn't read"
    );
    assert_eq!(
        read("md.doc.tasks.map(t, [t])"),
        ["tasks.*"],
        "the element read whole"
    );
    assert_eq!(
        read("md.doc.tasks.map(t, t.hours * md.doc.rate)"),
        ["tasks.*.hours", "rate"]
    );
}

#[test]
fn with_two_variables_the_second_stands_for_each_element() {
    assert_eq!(
        read("md.doc.tasks.all(i, t, i < 3 || t.done)"),
        ["tasks.*.done"]
    );
    assert_eq!(
        read("md.doc.tasks.transformList(i, t, i > 0, t.hours)"),
        ["tasks.*.hours"]
    );
    assert_eq!(
        read("md.doc.prices.transformMap(k, v, k)"),
        ["prices.*"],
        "the range, when its elements aren't read"
    );
}

#[test]
fn a_binding_stands_for_its_values_path() {
    assert_eq!(
        read("cel.bind(b, md.doc.book, b.author.name + b.title)"),
        ["book.author.name", "book.title"]
    );
    assert_eq!(
        read("cel.bind(b, md.doc.book, 1)"),
        ["book"],
        "the value, when the name isn't read"
    );
    assert_eq!(
        read("cel.bind(n, md.doc.a + 1, n * md.doc.b)"),
        ["a", "b"],
        "a value with no path"
    );
}

#[test]
fn a_variable_hides_one_of_its_name_and_the_root() {
    assert_eq!(
        read("md.doc.tasks.map(t, md.doc.people.map(t, t.name))"),
        ["tasks.*", "people.*.name"],
        "the inner `t`, so the outer isn't read"
    );
    assert_eq!(
        read("md.doc.tasks.map(md, md.doc.x)"),
        ["tasks.*.doc.x"],
        "a variable `md` is the element"
    );
    assert_eq!(
        read("[1].map(md, md.doc.x) + md.doc.y"),
        ["y"],
        "a variable with no path hides the root too"
    );
}

#[test]
fn filter_passes_its_ranges_elements_on() {
    assert_eq!(
        read("md.doc.tasks.filter(t, t.done).map(u, u.hours)"),
        ["tasks.*.done", "tasks.*.hours"]
    );
    assert_eq!(
        read("md.doc.tasks.filter(t, !t.done)[0].hours"),
        ["tasks.*.done", "tasks.*.hours"],
        "an index of its result is one of the range's elements"
    );
    assert_eq!(
        read("md.doc.tasks.filter(t, !t.done)[?0].?hours"),
        ["tasks.*.done", "tasks.*.hours"]
    );
    assert_eq!(
        read("md.doc.tasks.filter(t, t.done).size()"),
        ["tasks", "tasks.*.done"],
        "its result read whole, a path that ends before the predicate's"
    );
}

#[test]
fn paths_are_found_in_every_kind_of_expression() {
    assert_eq!(
        read("md.doc.a && md.doc.b || !md.doc.c ? {'k': md.doc.d, md.doc.e: 1} : [md.doc.f]"),
        ["a", "b", "c", "d", "e", "f"]
    );
    assert_eq!(
        read("x.?y + has(z.w) + [md.doc.g][0] + [md.doc.h][?0]"),
        ["g", "h"],
        "in what isn't a path, and an index of a list built"
    );
}

#[test]
fn what_is_read_of_a_value_with_no_path_isnt_given() {
    assert_eq!(
        read("md.doc.tasks.map(t, t.owner).map(o, o.name)"),
        ["tasks.*.owner"]
    );
    assert_eq!(read("(md.doc.a + md.doc.b).map(x, x.c)"), ["a", "b"]);
    assert_eq!(read("[md.doc.a].map(x, x.c)"), ["a"]);
}

#[test]
fn an_optionals_value_is_its_path() {
    assert_eq!(read("md.doc.?book.optMap(b, b.author)"), ["book.author"]);
}

#[test]
fn ranges_are_in_code_points() {
    let paths = Program::parse("'é' + md.doc['ü'].x")
        .expect("an expression")
        .paths("md.doc");
    assert_eq!(
        paths[0].segments,
        [
            Segment::Field {
                name: "ü".into(),
                range: 13..16,
                by: FieldBy::Index
            },
            Segment::Field {
                name: "x".into(),
                range: 18..19,
                by: FieldBy::Dot
            }
        ]
    );
}

#[test]
fn a_programs_source_isnt_part_of_its_equality() {
    assert_eq!(
        Program::parse("md.doc.a + 1").expect("an expression"),
        Program::parse("md.doc.a + 1 // the rate").expect("an expression"),
        "a comment is nothing of the expression"
    );
}
