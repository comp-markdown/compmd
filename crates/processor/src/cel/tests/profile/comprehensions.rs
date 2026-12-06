//! CEL's two-variable comprehensions in the profile (spec §8.2): `all`, `exists` and `exists_one` with an index or a
//! key and an element or a value, and `transformList`, `transformMap` and `transformMapEntry`.

use super::{Failed, Refused, V, check};
use serde_json::json;

#[test]
fn all_exists_and_exists_one_take_two_variables() {
    check(&[
        ("rows.all(i, x, x == double(i + 1))", V(json!(true))),
        ("rows.exists(i, x, i == 2 && x == 3.0)", V(json!(true))),
        ("rows.exists_one(i, x, x > 1.0)", V(json!(false))),
        ("{'a': 1, 'b': 2}.all(k, v, k.size() == v)", V(json!(false))),
        (
            "{'a': 1, 'b': 1}.exists_one(k, v, k == 'b')",
            V(json!(true)),
        ),
        // As with one variable, an element that decides absorbs another's error.
        ("[0, 1].exists(i, x, 1 / x == 1)", V(json!(true))),
        ("[0, 1].all(i, x, 1 / x == 1)", Failed(20)),
        ("rows.all(i, x, x)", Refused(6)),
        ("rows.all(x, x, true)", Refused(6)),
    ]);
}

#[test]
fn the_transforms_build_a_list_or_a_map() {
    check(&[
        (
            "['a', 'b'].transformList(i, x, x + string(i))",
            V(json!(["a0", "b1"])),
        ),
        (
            "rows.transformList(i, x, i > 0, x * 2.0)",
            V(json!([4.0, 6.0])),
        ),
        ("{'a': 1}.transformList(k, v, k)", V(json!(["a"]))),
        (
            "{'a': 1, 'b': 2}.transformMap(k, v, v * 10)",
            V(json!({"a": 10, "b": 20})),
        ),
        (
            "{'a': 1, 'b': 2}.transformMap(k, v, v > 1, v)",
            V(json!({"b": 2})),
        ),
        ("['x', 'y'].transformMap(i, v, v)[1]", V(json!("y"))),
        (
            "{'a': 'x', 'b': 'y'}.transformMapEntry(k, v, {v: k})",
            V(json!({"x": "a", "y": "b"})),
        ),
        (
            "md.data.sales.transformMapEntry(i, s, i < 2, {s.region: s.amount})",
            V(json!({"eu": 10.0, "us": 5.0})),
        ),
        (
            "md.data.sales.transformMapEntry(i, s, {s.region: s.amount})",
            Failed(15),
        ),
        ("rows.transformMapEntry(i, x, x)", Refused(6)),
        (
            "[1.5].transformMapEntry(i, x, {'n': x})",
            V(json!({"n": 1.5})),
        ),
        ("[1, 'a'].transformMapEntry(i, x, x)", Failed(10)),
        ("rows.transformList(x, x * 2.0)", Refused(6)),
    ]);
}
