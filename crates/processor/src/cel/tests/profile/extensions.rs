//! CEL's common extensions in the profile (spec §8.2), as cel-go's extension libraries define them: bindings, lists,
//! math, strings, regex and sets. Two-variable comprehensions are in `comprehensions`.

use super::{Failed, Refused, V, check};
use serde_json::json;

#[test]
fn bind_evaluates_its_value_once_for_its_expression() {
    check(&[
        ("cel.bind(t, price * 2.0, t + t)", V(json!(48.0))),
        (
            "cel.bind(a, 1, cel.bind(b, a + 1, [a, b]))",
            V(json!([1, 2])),
        ),
        // A name it binds hides a variable's.
        ("cel.bind(price, 1, price)", V(json!(1))),
        ("cel.bind(t, 1, t + 'a')", Refused(16)),
        ("cel.bind(1, 1, 1)", Refused(5)),
    ]);
}

#[test]
fn the_lists_extension() {
    check(&[
        ("md.doc.tags.sort()", V(json!(["a", "b"]))),
        ("[3, 1, 2].sort()", V(json!([1, 2, 3]))),
        ("[].sort()", V(json!([]))),
        ("['b', 'B', 'a'].sort()", V(json!(["B", "a", "b"]))),
        ("[1, 2.0].sort()", Failed(10)),
        ("[1.0, 0.0 / 0.0].sort()", Failed(18)),
        ("[[1], [2]].sort()", Failed(12)),
        (
            "md.data.sales.sortBy(s, s.amount).map(s, s.amount)",
            V(json!([2.5, 5.0, 10.0])),
        ),
        (
            "md.data.sales.sortBy(s, s.region).map(s, s.year)",
            V(json!([2025.0, 2026.0, 2026.0])),
        ),
        ("md.data.sales.sortBy(s, s)", Refused(15)),
        ("[1, 2, 1, 3, 2].distinct()", V(json!([1, 2, 3]))),
        ("[1, 1.0, 1u].distinct()", V(json!([1]))),
        (
            "[[1], [1], {'a': 1}, {'a': 1}].distinct()",
            V(json!([[1], {"a": 1}])),
        ),
        ("[[1, [2]], 3].flatten()", V(json!([1, [2], 3]))),
        ("[[1, [2]], 3].flatten(2)", V(json!([1, 2, 3]))),
        ("[[1]].flatten(0)", V(json!([[1]]))),
        ("[1].flatten(-1)", Failed(5)),
        ("rows.slice(1, 3)", V(json!([2.0, 3.0]))),
        ("rows.slice(3, 3)", V(json!([]))),
        ("rows.slice(1, 4)", Failed(6)),
        ("rows.slice(-1, 2)", Failed(6)),
        ("rows.slice(2, 1)", Failed(6)),
        ("rows.slice(0.0, 1)", Refused(6)),
        ("rows.reverse()", V(json!([3.0, 2.0, 1.0]))),
        ("rows.first().value() + rows.last().value()", V(json!(4.0))),
        ("[].first().hasValue()", V(json!(false))),
        ("lists.range(3)", V(json!([0, 1, 2]))),
        ("lists.range(0)", V(json!([]))),
        ("lists.range(-1)", Failed(7)),
    ]);
}

#[test]
fn the_math_extension() {
    check(&[
        ("math.round(2.5)", V(json!(3.0))),
        ("math.round(-2.5)", V(json!(-3.0))),
        ("math.ceil(1.2)", V(json!(2.0))),
        ("math.floor(-1.2)", V(json!(-2.0))),
        ("math.trunc(-1.8)", V(json!(-1.0))),
        ("math.round(2)", Refused(6)),
        ("math.abs(-3)", V(json!(3))),
        ("math.abs(-9223372036854775807 - 1)", Failed(6)),
        ("math.sign(-2.5)", V(json!(-1.0))),
        ("math.sign(0)", V(json!(0))),
        ("math.sign(0.0)", V(json!(0.0))),
        ("math.isNaN(math.sign(0.0 / 0.0))", V(json!(true))),
        (
            "[math.abs(3u), math.sign(3u), math.sign(0u)]",
            V(json!([3, 1, 0])),
        ),
        ("math.isNaN(0.0 / 0.0)", V(json!(true))),
        ("math.isInf(1.0 / 0.0)", V(json!(true))),
        ("math.isFinite(1.0 / 0.0)", V(json!(false))),
        ("math.greatest(1, 3, 2)", V(json!(3))),
        ("math.greatest(rows)", V(json!(3.0))),
        ("math.least(md.data.sales.map(s, s.amount))", V(json!(2.5))),
        ("math.least(7)", V(json!(7))),
        ("math.greatest(1, 2.5)", V(json!(2.5))),
        ("math.greatest([])", Failed(6)),
        ("math.greatest([1.0, 0.0 / 0.0])", Failed(6)),
        ("math.greatest('a', 'b')", Refused(6)),
        ("math.bitAnd(1, 2)", Refused(6)),
    ]);
}

#[test]
fn the_strings_extensions_reverse_and_quote() {
    check(&[
        ("'abc'.reverse()", V(json!("cba"))),
        ("'añb'.reverse()", V(json!("bña"))),
        (
            "strings.quote('say \"hi\"\\n')",
            V(json!("\"say \\\"hi\\\"\\n\"")),
        ),
        ("strings.quote('')", V(json!("\"\""))),
        (
            "strings.quote('\\a\\b\\f\\r\\t\\v')",
            V(json!("\"\\a\\b\\f\\r\\t\\v\"")),
        ),
    ]);
}

#[test]
fn the_regex_extension() {
    check(&[
        (r#"regex.replace("a1b22", r"\d+", "_")"#, V(json!("a_b_"))),
        (
            r#"regex.replace("2026-10", r"(\d+)-(\d+)", r"\2/\1")"#,
            V(json!("10/2026")),
        ),
        (r#"regex.replace("abc", "x", "y")"#, V(json!("abc"))),
        (r#"regex.extract("id: 42", r"\d+").value()"#, V(json!("42"))),
        (
            r#"regex.extract("id: 42", r"id: (\d+)").value()"#,
            V(json!("42")),
        ),
        (
            r#"regex.extract("none", r"\d+").hasValue()"#,
            V(json!(false)),
        ),
        (
            r#"regex.extractAll("a1b22", r"\d+")"#,
            V(json!(["1", "22"])),
        ),
        (r#"regex.extractAll("abc", r"\d")"#, V(json!([]))),
        // A group that takes no part, or matches nothing, gives nothing.
        (
            r#"regex.extract("ab", "a(x*)b").hasValue()"#,
            V(json!(false)),
        ),
        (
            r#"regex.extract("ab", "a(x)?b").hasValue()"#,
            V(json!(false)),
        ),
        (r#"regex.extractAll("ab", "a(x*)b")"#, V(json!([]))),
        // A pattern is refused at the pattern.
        (r#"regex.extract("ab", "(a)(b)")"#, Refused(21)),
        (r#"regex.replace("a", "(", "")"#, Refused(20)),
        (r#"regex.replace("a", md.doc.title, "")"#, Refused(20)),
        (r#"regex.replace("a", "a", r"\3")"#, Failed(7)),
    ]);
}

#[test]
fn the_sets_extension() {
    check(&[
        ("sets.contains([1, 2, 3], [3, 1])", V(json!(true))),
        ("sets.contains([1], [])", V(json!(true))),
        ("sets.contains([1], [1.0])", V(json!(true))),
        ("sets.contains([1], [2])", V(json!(false))),
        ("sets.equivalent([1, 1, 2], [2, 1])", V(json!(true))),
        ("sets.equivalent([1], [1, 2])", V(json!(false))),
        ("sets.intersects([1, 2], [2, 3])", V(json!(true))),
        ("sets.intersects([], [])", V(json!(false))),
        ("sets.contains(1, [1])", Refused(6)),
    ]);
}

#[test]
fn a_namespace_is_called_even_where_a_variable_has_its_name() {
    check(&[
        ("[1].all(math, math.abs(-1) == 1)", V(json!(true))),
        (
            "[{'total': 2}].map(math, math.round(math.total + 0.4))",
            V(json!([2.0])),
        ),
        (
            "cel.bind(lists, [3], lists.range(lists[0]))",
            V(json!([0, 1, 2])),
        ),
    ]);
}

#[test]
fn the_extensions_count_against_the_bound() {
    check(&[
        ("lists.range(100000).size()", Failed(7)),
        ("lists.range(1000).map(i, i).sort().size()", V(json!(1000))),
        (
            "lists.range(300).map(i, lists.range(300)).flatten().size()",
            Failed(43),
        ),
        ("lists.range(400).map(i, [i]).distinct().size()", Failed(30)),
    ]);
}
