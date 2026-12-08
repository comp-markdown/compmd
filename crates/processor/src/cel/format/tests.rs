//! `format`'s verbs, widths and padding, what it refuses, and the size it gives the budget.

use super::{format, format_size};
use crate::cel::Value;

/// `format` reads nothing of the render.
struct NoRender;

impl crate::cel::Functions for NoRender {
    fn names(&self) -> &[&'static str] {
        &[]
    }
    fn call(&self, _: &str, _: &[Value]) -> Result<Value, String> {
        unreachable!("format calls no md. function")
    }
    fn offset(&self, _: Option<&str>, _: i64) -> Result<i32, String> {
        unreachable!("format reads no time zone")
    }
}

#[test]
fn a_render_that_says_no_size_has_its_results_spent_for_once_built() {
    use crate::cel::Functions;
    assert_eq!(NoRender.result_size("list", &[Value::string("a")]), None);
}

fn args(template: &str, values: Vec<Value>) -> Vec<Value> {
    vec![Value::string(template), Value::list(values)]
}

fn formatted(template: &str, values: Vec<Value>) -> Result<String, String> {
    let args = args(template, values);
    let written = format(&NoRender, &args)?;
    let Value::String(text) = written else {
        panic!("a string");
    };
    assert!(
        format_size(&args) >= text.chars().count(),
        "{template}: the size is at least what is written"
    );
    Ok(text.to_string())
}

fn written(template: &str, values: Vec<Value>) -> String {
    formatted(template, values).unwrap_or_else(|reason| panic!("{template}: {reason}"))
}

#[test]
fn each_verb_writes_its_value() {
    assert_eq!(
        written(
            "%s %d %f %.2f %%",
            vec![
                Value::string("mi"),
                Value::Int(-3),
                Value::Double(7.5),
                Value::Int(2),
            ]
        ),
        "mi -3 7.500000 2.00 %"
    );
    assert_eq!(
        written("%s|%s", vec![Value::Double(3.0), Value::Bool(true)]),
        "3|true"
    );
    assert_eq!(
        written("[%s]", vec![Value::Null]),
        "[]",
        "null writes nothing"
    );
    assert_eq!(
        written("%.0f %.1f", vec![Value::Double(2.5), Value::Double(0.25)]),
        "2 0.2",
        "half to even"
    );
    assert_eq!(written("no verbs", vec![]), "no verbs");
}

#[test]
fn a_width_pads_before_with_spaces_or_zeros() {
    assert_eq!(
        written("%d:%02d", vec![Value::Int(1), Value::Int(5)]),
        "1:05"
    );
    assert_eq!(written("%5.1f", vec![Value::Double(7.5)]), "  7.5");
    assert_eq!(written("%05.1f", vec![Value::Double(-7.5)]), "-07.5");
    assert_eq!(
        written("%4s|%1s", vec![Value::string("ab"), Value::string("abc")]),
        "  ab|abc"
    );
    assert_eq!(written("%03d", vec![Value::Int(-1234)]), "-1234");
}

#[test]
fn many_decimals_are_exact_then_zeros() {
    let text = written("%.1200f", vec![Value::Double(0.1)]);
    assert_eq!(text.len(), 1202);
    assert!(text.starts_with("0.1000000000000000055511151231257827"));
    assert!(text.ends_with("000"));
}

#[test]
fn a_call_without_a_list_has_no_values() {
    let written = format(&NoRender, &[Value::string("100%%")]).map(|value| value.to_json());
    assert_eq!(written, Ok(serde_json::json!("100%")));
    assert_eq!(
        format(&NoRender, &[Value::string("%d")]).map(|value| value.to_json()),
        Err("format() takes a value for each verb, and was given 0".to_owned())
    );
}

#[test]
fn what_it_refuses() {
    for (template, values, reason) in [
        (
            "%x",
            vec![Value::Int(1)],
            "format() has the verbs %s, %d, %f and %%, not %x",
        ),
        (
            "%",
            vec![],
            "format()'s template ends in a verb without its letter",
        ),
        (
            "%05s",
            vec![Value::string("a")],
            "format()'s %s is padded with spaces, not zeros",
        ),
        (
            "%.2d",
            vec![Value::Int(1)],
            "format()'s %d takes no precision",
        ),
        (
            "%d %d",
            vec![Value::Int(1)],
            "format() takes a value for each verb, and was given 1",
        ),
        (
            "%d",
            vec![Value::Int(1), Value::Int(2)],
            "format() takes a value for each verb: 1 verbs, 2 values",
        ),
        (
            "%d",
            vec![Value::Double(1.0)],
            "format()'s %d takes an int, not double; wrap the number in int(…) to drop its fraction",
        ),
        (
            "%f",
            vec![Value::string("1")],
            "format()'s %f takes a number, not string",
        ),
        (
            "%s",
            vec![Value::list(vec![])],
            "format()'s %s: a list isn't written; use each, or md.list()",
        ),
    ] {
        assert_eq!(formatted(template, values).expect_err(template), reason);
    }
}

#[test]
fn the_size_is_worked_out_without_writing() {
    assert_eq!(format_size(&args("%100000d", vec![Value::Int(1)])), 100_000);
    assert_eq!(format_size(&args("%.3f", vec![Value::Double(-0.5)])), 6);
    assert_eq!(format_size(&args("%f", vec![Value::Double(12345.0)])), 12);
    assert_eq!(
        format_size(&args("%99999999999999999999999d", vec![Value::Int(1)])),
        usize::MAX
    );
    assert_eq!(format_size(&args("%x", vec![Value::Int(1)])), 0, "refused");
}
