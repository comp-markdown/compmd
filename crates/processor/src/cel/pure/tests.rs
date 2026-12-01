//! A pure expression reads only its own variables: the design's value types compile and give their results, and
//! what reads a render is refused when compiled, or fails when evaluated where the checker can't tell.

use super::Pure;
use super::functions::{PURE, RENDER};
use crate::cel::{Error, Scope, Type, Value, Values};
use crate::md::MdFunction;
use serde_json::{Value as Json, json};

/// A duration's `read`, from `docs/typed-values-in-cel.md`: its minutes.
const DURATION_READ: &str = r#"text.trim().lowerAscii().captures("^(\\d+)\\s*h\\s*(\\d+)\\s*m$").optMap(g, double(g[0]) * 60.0 + double(g[1]))
  .or(text.trim().captures("^(\\d+):(\\d{2})$").optMap(g, double(g[0]) * 60.0 + double(g[1])))
  .or(text.trim().lowerAscii().captures("^(\\d+)\\s*min$").optMap(g, double(g[0])))"#;

/// A duration's `show`.
const DURATION_SHOW: &str = r#"int(value) >= 60 ? "%dh %dm".format([int(value) / 60, int(value) % 60]) : "%d min".format([int(value)])"#;

/// A distance's `read`: its miles.
const DISTANCE_READ: &str = r#"text.trim().lowerAscii().captures("^([0-9.]+)\\s*(mi|km)$")
  .optFlatMap(g, md.parseNumber(g[0]).optMap(n, g[1] == "km" ? n / 1.609344 : n))"#;

fn text() -> Scope {
    Scope::default().with("text", Type::String)
}

fn value() -> Scope {
    Scope::default().with("value", Type::Double)
}

fn compiled(source: &str, scope: &Scope) -> Pure {
    Pure::compile(source, scope).unwrap_or_else(|error| panic!("{source}: {error}"))
}

/// What `pure` gives for `values`, as JSON with `int` and `double` apart; an optional none is `null`.
fn evaluated(pure: &Pure, values: &Values) -> Json {
    pure.evaluate(values)
        .unwrap_or_else(|error| panic!("{error}"))
        .typed_json()
}

fn of_text(pure: &Pure, text: &str) -> Json {
    evaluated(pure, &Values::default().with("text", Value::string(text)))
}

fn of_value(pure: &Pure, value: f64) -> Json {
    evaluated(pure, &Values::default().with("value", Value::Double(value)))
}

fn refused(source: &str, scope: &Scope) -> Error {
    Pure::compile(source, scope).expect_err(source)
}

#[test]
fn a_duration_is_read_and_shown() {
    let read = compiled(DURATION_READ, &text());
    assert_eq!(read.result_type(), &Type::optional(Type::Double));
    for (typed, minutes) in [
        ("1h 30m", json!(90.0)),
        ("1:30", json!(90.0)),
        (" 90 MIN ", json!(90.0)),
        ("soon", Json::Null),
    ] {
        assert_eq!(of_text(&read, typed), minutes, "{typed}");
    }
    let show = compiled(DURATION_SHOW, &value());
    assert_eq!(show.result_type(), &Type::String);
    assert_eq!(of_value(&show, 65.0), "1h 5m");
    assert_eq!(of_value(&show, 45.0), "45 min");
    let check = compiled("value >= 0.0", &value());
    assert_eq!(of_value(&check, -1.0), false);
}

#[test]
fn a_distance_is_read_and_shown() {
    let read = compiled(DISTANCE_READ, &text());
    assert_eq!(of_text(&read, "7.5 mi"), json!(7.5));
    assert_eq!(of_text(&read, "12 km"), json!(12.0 / 1.609_344));
    assert_eq!(of_text(&read, "1.2.3 km"), Json::Null);
    let show = compiled(r#""%.1f mi".format([value])"#, &value());
    assert_eq!(of_value(&show, 7.46), "7.5 mi");
}

#[test]
fn optional_none_takes_its_type_from_the_other_branch_or_element() {
    let typed = |source: &str| compiled(source, &text()).result_type().clone();
    let optional_double = Type::optional(Type::Double);
    for source in [
        "text == \"\" ? optional.none() : optional.of(1.5)",
        "text == \"\" ? optional.of(1.5) : optional.none()",
        "text == \"a\" ? optional.of(1.5) : text == \"b\" ? optional.none() : optional.of(2.5)",
        "text == \"a\" ? optional.none() : text == \"b\" ? optional.none() : optional.of(2.5)",
    ] {
        assert_eq!(typed(source), optional_double, "{source}");
    }
    assert_eq!(
        typed("[optional.of(1.5), optional.none()]"),
        Type::list(optional_double.clone())
    );
    assert_eq!(
        typed("optional.none().orValue(2.5)"),
        Type::Double,
        "orValue gives the default's type"
    );
    // The mistake it catches: meant to give an optional double, it gives an optional string on one branch.
    let mistaken = typed("text == \"\" ? optional.none() : optional.of(text)");
    assert_eq!(mistaken, Type::optional(Type::String));
    assert!(!mistaken.fits(&optional_double));
    // On its own, an optional of no type yet fits any optional.
    assert!(typed("optional.none()").fits(&optional_double));
    assert_eq!(typed("optional.none()").to_string(), "optional(dyn)");
    // So the mistake is reported where its value is used as a number, as conformance's `pure/optional-none-joined`.
    let error = refused(
        "(text == '' ? optional.none() : optional.of(text)).value() * 2.0",
        &text(),
    );
    assert_eq!(
        (error.at(), error.message()),
        (1, "'*' can't be applied to string and double")
    );
}

#[test]
fn md_is_refused_wherever_it_is_read() {
    for (source, at) in [
        ("md.doc.title", 0),
        ("size(md.lang)", 5),
        ("text + md.tz", 7),
    ] {
        let error = refused(source, &text());
        assert_eq!(
            (error.at(), error.message()),
            (at, "a pure expression reads only its own variables, not md"),
            "{source}"
        );
    }
    let local = compiled("[1.0].map(md, md + 1.0)", &Scope::default());
    assert_eq!(local.result_type(), &Type::list(Type::Double));
    let error = Pure::compile("1", &Scope::default().with("md", Type::Dyn)).expect_err("md");
    assert_eq!(
        (error.at(), error.message()),
        (
            0,
            "a pure expression has no variable md, which is a render's"
        )
    );
}

#[test]
fn an_md_function_that_reads_the_render_or_the_locale_is_refused() {
    for (source, name, way_out) in [
        ("md.today()", "today", ""),
        (
            "md.number(value, 0)",
            "number",
            ": give it a locale, such as \"de-DE\", as its last argument",
        ),
        ("md.startOf(\"2026-10-21\", \"month\")", "startOf", ""),
    ] {
        let error = refused(source, &value());
        assert_eq!(
            error.message(),
            format!(
                "a pure expression can't call md.{name}(), which reads the render or its locale{way_out}"
            ),
            "{source}"
        );
    }
    let sum = compiled("md.sum([value, 2.0])", &value());
    assert_eq!(of_value(&sum, 1.0), json!(3.0));
    let unknown = refused("md.sumOf([value])", &value());
    assert_eq!(
        unknown.message(),
        "unknown function 'md.sumOf'; did you mean 'md.sum'?"
    );
}

#[test]
fn the_locales_functions_given_a_locale_are_pure() {
    let shown = compiled("md.number(value, 1, \"de-DE\")", &value());
    assert_eq!(of_value(&shown, 1234.5), json!("1.234,5"));
    let read = compiled(
        "md.parseNumber(text, \"de-DE\")",
        &Scope::default().with("text", Type::String),
    );
    assert_eq!(read.result_type(), &Type::optional(Type::Double));
    let date = compiled(
        "md.parseDate(text, \"en-US\")",
        &Scope::default().with("text", Type::String),
    );
    assert_eq!(date.result_type(), &Type::optional(Type::Date));
    for source in [
        "md.currency(value, \"EUR\", \"fr-FR\")",
        "md.date(\"2026-10-21\", \"short\", \"en-GB\")",
        "md.plural(value, \"day\", \"days\", \"en\")",
        "md.plural(value, {\"one\": \"a\", \"other\": \"b\"}, \"ru\")",
        "md.list([\"a\", \"b\"], \"or\", \"es\")",
    ] {
        compiled(source, &value());
    }
}

#[test]
fn a_locale_that_isnt_a_bcp_47_tag_is_refused_when_it_is_a_literal() {
    let error = refused("md.number(value, 1, \"xx_yy\")", &value());
    assert_eq!(
        (error.at(), error.message()),
        (
            20,
            "'xx_yy' is not a BCP 47 language tag, such as \"de-DE\""
        )
    );
    let given = compiled(
        "md.number(value, 1, tag)",
        &value().with("tag", Type::String),
    );
    let failed = given
        .evaluate(
            &Values::default()
                .with("value", Value::Double(1.0))
                .with("tag", Value::string("de DE")),
        )
        .expect_err("not a tag");
    assert_eq!(
        failed.message(),
        "'de DE' is not a BCP 47 language tag, such as \"de-DE\""
    );
}

#[test]
fn every_md_function_is_pure_or_reads_the_render() {
    let mut listed: Vec<MdFunction> = PURE.iter().chain(&RENDER).copied().collect();
    listed.sort_by_key(|function| MdFunction::ALL.iter().position(|f| f == function));
    assert_eq!(listed, MdFunction::ALL);
}

#[test]
fn a_timestamp_s_getter_names_its_time_zone() {
    let scope = Scope::default()
        .with("t", Type::Timestamp)
        .with("d", Type::Duration);
    let error = refused("t.getHours() + 1", &scope);
    assert_eq!(
        (error.at(), error.message()),
        (
            2,
            "a pure expression has no md.tz: name the time zone, an offset such as getHours(\"+00:00\")"
        )
    );
    let values = Values::default()
        .with("t", Value::Timestamp(23 * 3_600 * 1_000_000_000))
        .with("d", Value::Duration(5_400 * 1_000_000_000));
    let hours = compiled(r#"t.getHours("+02:00") + d.getHours()"#, &scope);
    assert_eq!(evaluated(&hours, &values), json!(2));
}

#[test]
fn what_the_checker_can_t_tell_fails_when_evaluated() {
    let scope = Scope::default().with("t", Type::Dyn);
    let values = Values::default().with("t", Value::Timestamp(0));
    for (source, message) in [
        (
            "t.getHours()",
            "a pure expression has no md.tz: name the time zone, an offset such as \"+00:00\"",
        ),
        (
            r#"t.getHours("Europe/Atlantis")"#,
            "the time zone 'Europe/Atlantis' is unknown: name one as the tzdb does, such as \"Europe/Istanbul\", or by its offset, such as \"+02:00\"",
        ),
    ] {
        let error = compiled(source, &scope)
            .evaluate(&values)
            .expect_err(source);
        assert_eq!(error.message(), message, "{source}");
    }
}

#[test]
fn a_time_zone_is_named_from_the_processors_own_tzdb() {
    let hours = compiled(r#"timestamp(text).getHours("Europe/Istanbul")"#, &text());
    let at = |text: &str| evaluated(&hours, &Values::default().with("text", Value::string(text)));
    assert_eq!(at("2026-10-21T10:00:00Z"), json!(13));
    // New York's clocks go forward at 07:00Z on 8 March 2026: each side of it, its offset is the zone's then.
    let new_york = compiled(r#"timestamp(text).getHours("America/New_York")"#, &text());
    let at = |text: &str| {
        evaluated(
            &new_york,
            &Values::default().with("text", Value::string(text)),
        )
    };
    assert_eq!(
        (at("2026-03-08T06:30:00Z"), at("2026-03-08T07:30:00Z")),
        (json!(1), json!(3))
    );
}

#[test]
fn an_evaluation_is_bounded() {
    let scope = Scope::default().with("digits", Type::list(Type::Double));
    let digits = Value::list((0..10).map(|n| Value::Double(f64::from(n))).collect());
    let runaway = compiled(
        "size(digits.map(a, digits.map(b, digits.map(c, digits.map(d, digits.map(e, a))))))",
        &scope,
    );
    let error = runaway
        .evaluate(&Values::default().with("digits", digits))
        .expect_err("too much work");
    assert!(matches!(error, Error::Budget { .. }), "{error}");
    assert_eq!(error.reported_at(), 0);
}
