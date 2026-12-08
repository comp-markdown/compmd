//! The list functions, `md.sum` and `md.groupBy`, and those CEL's list extension replaced.

use super::*;

#[test]
fn list_functions_need_lists_of_the_right_values() {
    assert_eq!(
        run("md.sum(x)", &json!([1, "a"])),
        says("md.sum() needs numbers, not string")
    );
    assert_eq!(run("md.sum([1, 2u, 3.5])", &json!(null)), Ok(json!(6.5)));
    assert_eq!(
        run("md.sum(['a'])", &json!(null)),
        says("refused: md.sum() doesn't take (list(string))")
    );
    assert_eq!(run("md.sum(x)", &json!([1, 2.5])), Ok(json!(3.5)));
    assert_eq!(
        run("md.groupBy(x, 1)", &json!([])),
        says("refused: md.groupBy() doesn't take (dyn, int)")
    );
    assert_eq!(
        run("md.groupBy(x, y)", &json!([])),
        says("refused: unknown name 'y'")
    );
    assert_eq!(
        run("md.groupBy(x, 'a')", &json!([1])),
        says("expected records with the field 'a', not a double")
    );
}

#[test]
fn the_functions_cel_replaced_are_unknown_and_name_cel_s_form() {
    assert_eq!(
        run("md.sortBy(x, 'n')", &json!([])),
        says("refused: unknown function 'md.sortBy': write CEL's list.sortBy(x, x.field) instead")
    );
    assert_eq!(
        run("md.unique(x)", &json!([])),
        says("refused: unknown function 'md.unique': write CEL's list.distinct() instead")
    );
}

#[test]
fn list_functions_that_cel_checks_only_when_evaluated() {
    let scope = Scope::default().with("x", Type::Dyn).with("f", Type::Dyn);
    let program = Program::parse("md.groupBy(x, f)").expect("parses");
    assert!(program.check(&scope, &Signatures).is_ok());
    let values = Values::default()
        .with("x", Value::from_json(&json!([])))
        .with("f", Value::from_json(&json!(1)));
    let error = program
        .evaluate(&values, &Md::new(NOW, "en", "UTC", &()))
        .expect_err("a field name");
    assert_eq!(
        error,
        crate::cel::Error::Evaluation {
            at: 3,
            message: "md.groupBy() doesn't take (list, double)".into()
        }
    );
}

#[test]
fn group_by_needs_values_that_can_be_keys() {
    assert_eq!(
        run("md.groupBy(x, 'n')", &json!([{ "n": 1.5 }])),
        says("can't group by 'n': 1.5 isn't a map key")
    );
    assert_eq!(
        run("md.groupBy(x, 'n')", &json!([{ "m": 1 }])),
        says("an element has no field 'n'")
    );
    assert_eq!(
        run(
            "md.groupBy(x, 'ok')",
            &json!([{ "ok": true }, { "ok": false }, { "ok": true }])
        ),
        Ok(json!({ "true": [{ "ok": true }, { "ok": true }], "false": [{ "ok": false }] }))
    );
}
