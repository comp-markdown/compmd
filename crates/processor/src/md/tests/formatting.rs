//! The formatting functions: numbers, currencies, plurals and lists written for a locale.

use super::*;

#[test]
fn numbers_and_currencies() {
    assert_eq!(
        run("md.number(1.5, 21)", &json!(null)),
        says("md.number() takes 0 to 20 digits, not 21")
    );
    assert_eq!(
        run("md.number(1.5, -1)", &json!(null)),
        says("md.number() takes 0 to 20 digits, not -1")
    );
    assert_eq!(
        run("md.number(x, 0)", &json!("a")),
        says("md.number() doesn't take (string, int)")
    );
    assert_eq!(
        run("md.number(1.0 / 0.0, 0)", &json!(null)),
        says("inf is not a finite number")
    );
    assert_eq!(
        run("md.number(1234567, 0)", &json!(null)),
        Ok(json!("1,234,567"))
    );
    assert_eq!(
        run("md.currency(12, 'JPY')", &json!(null)),
        Ok(json!("¥12"))
    );
    assert_eq!(
        run("md.currency(-1.5, 'USD')", &json!(null)),
        Ok(json!("-$1.50"))
    );
    assert_eq!(
        run("md.currency(1, 'dollars')", &json!(null)),
        says("'dollars' is not a currency code such as \"USD\"")
    );
}

#[test]
fn plurals_need_an_other_form() {
    assert_eq!(
        run("md.plural(1, {'one': 'a'})", &json!(null)),
        Ok(json!("a"))
    );
    assert_eq!(
        run("md.plural(2, {'one': 'a'})", &json!(null)),
        says("md.plural() needs an \"other\" form")
    );
    assert_eq!(
        run("md.plural(2, x)", &json!("forms")),
        says("md.plural() doesn't take (int, string)")
    );
    assert_eq!(
        run(
            "md.plural(2, {'one': 'a', 'fwe': 'b', 'other': 'c'})",
            &json!(null)
        ),
        says("md.plural() takes forms named by plural categories, not \"fwe\"")
    );
    assert_eq!(
        run("md.plural(2, {1: 'a'})", &json!(null)),
        says("md.plural() takes forms named by plural categories, not 1")
    );
    assert_eq!(
        run("md.plural(2, x)", &json!({ "other": 5 })),
        Ok(json!(5.0))
    );
    assert_eq!(
        run("md.plural(2, 'a')", &json!(null)),
        says("refused: md.plural() doesn't take (int, string)")
    );
    let forms = "{'zero': 'z', 'one': 'o', 'two': 't', 'few': 'f', 'many': 'm', 'other': 'x'}";
    let in_arabic = |n: u32| run_at(NOW, "ar", &format!("md.plural({n}, {forms})"), &json!(null));
    assert_eq!(
        [0, 1, 2, 3, 11, 100].map(in_arabic),
        ["z", "o", "t", "f", "m", "x"].map(|form| Ok(json!(form)))
    );
}

#[test]
fn plural_forms_from_a_map_check_as_a_string() {
    let scope = Scope::default().with("forms", Type::of_json(&json!({ "one": "a", "other": "b" })));
    let program = Program::parse("md.plural(2, forms)").expect("parses");
    assert_eq!(program.check(&scope, &Signatures), Ok(Type::String));
}

#[test]
fn lists_are_written_as_interpolation_writes_values() {
    assert_eq!(
        run("md.list([1.5, null, true])", &json!(null)),
        Ok(json!("1.5, , and true"))
    );
    assert_eq!(
        run(
            "md.list(x)",
            &json!([{ "name": "Ana Lima" }, { "name": "Kenji Sato" }])
        ),
        Ok(json!("Ana Lima and Kenji Sato"))
    );
    assert_eq!(
        run("md.list(x)", &json!([{ "name": 12 }])),
        says("a map is written only when it has a string 'name'")
    );
    assert_eq!(
        run("md.list(x, 'and')", &json!(["a", "b"])),
        Ok(json!("a and b"))
    );
    assert_eq!(
        run("md.list(x)", &json!([[1]])),
        says("a list isn't written; use each, or md.list()")
    );
    assert_eq!(
        run("md.list(x, 'xor')", &json!([])),
        says("md.list() takes \"and\" or \"or\", not \"xor\"")
    );
    assert_eq!(
        run("md.list(x)", &json!("a")),
        says("md.list() doesn't take (string)")
    );
}
