//! Reading a number from text with `md.parseNumber` and showing one with `format` (spec §8.2), locale-free, and the
//! examples of the design they come from (`docs/typed-values-in-cel.md`).

use super::{Failed, Outcome, Refused, V, check, run_in};
use serde_json::json;

/// Checks that the expression built from a template gives `outcome`.
fn gives(source: &str, outcome: Outcome) {
    check(&[(source, outcome)]);
}

#[test]
fn parse_number_reads_a_decimal_number_and_nothing_else() {
    check(&[
        (r#"md.parseNumber(" 7.5 ").value()"#, V(json!(7.5))),
        (r#"md.parseNumber("-12").value()"#, V(json!(-12.0))),
        (r#"md.parseNumber("1.5e3").value()"#, V(json!(1500.0))),
        (r#"md.parseNumber("2E-1").value()"#, V(json!(0.2))),
        (r#"md.parseNumber("1e+2").value()"#, V(json!(100.0))),
    ]);
    for not_a_number in [
        "1,000", "7,5", "NaN", "Infinity", "", "+1", ".5", "5.", "1e", "1e999", "--1", "1.2.3", "٣",
    ] {
        gives(
            &format!(r#"md.parseNumber("{not_a_number}").hasValue()"#),
            V(json!(false)),
        );
    }
}

#[test]
fn parse_number_is_the_same_in_every_language() {
    assert_eq!(
        run_in(r#"md.parseNumber("7.5").value()"#, "de", "UTC"),
        V(json!(7.5))
    );
    assert_eq!(
        run_in(r#"md.parseNumber("7,5").hasValue()"#, "de", "UTC"),
        V(json!(false))
    );
}

#[test]
fn format_writes_each_verb_with_its_value() {
    check(&[
        (r#""%.1f %s".format([7.5, "mi"])"#, V(json!("7.5 mi"))),
        (r#""%d:%02d".format([1, 5])"#, V(json!("1:05"))),
        (r#""%5.1f".format([7.5])"#, V(json!("  7.5"))),
        (r#""%s".format([md.doc.title])"#, V(json!("Release"))),
        (r#""%d".format([size(rows)])"#, V(json!("3"))),
        (r#""%d".format([count])"#, Failed(6)),
        (r#""%q".format([1])"#, Failed(6)),
        ("\"%d\".format(1)", Refused(6)),
    ]);
    assert_eq!(
        run_in(r#""%.1f".format([7.5])"#, "de", "UTC"),
        V(json!("7.5")),
        "locale-free"
    );
}

#[test]
fn the_designs_examples_read_and_show_a_duration_and_a_distance() {
    let read_duration = |text: &str| {
        format!(
            r#""{text}".trim().lowerAscii().captures("^(\\d+)\\s*h\\s*(\\d+)\\s*m$").optMap(g, double(g[0]) * 60.0 + double(g[1]))
              .or("{text}".trim().captures("^(\\d+):(\\d{{2}})$").optMap(g, double(g[0]) * 60.0 + double(g[1])))
              .or("{text}".trim().lowerAscii().captures("^(\\d+)\\s*min$").optMap(g, double(g[0])))"#
        )
    };
    for (text, minutes) in [
        ("1h 30m", json!(90.0)),
        ("1:30", json!(90.0)),
        ("90 MIN", json!(90.0)),
    ] {
        gives(&format!("({}).value()", read_duration(text)), V(minutes));
    }
    gives(
        &format!("({}).hasValue()", read_duration("soon")),
        V(json!(false)),
    );
    let show_duration = |value: f64| {
        format!(
            r#"int({value}) >= 60 ? "%dh %dm".format([int({value}) / 60, int({value}) % 60]) : "%d min".format([int({value})])"#
        )
    };
    gives(&show_duration(90.0), V(json!("1h 30m")));
    gives(&show_duration(45.0), V(json!("45 min")));
    gives(
        r#""%d:%02d".format([int(65.0) / 60, int(65.0) % 60])"#,
        V(json!("1:05")),
    );
    let read_distance = |text: &str| {
        format!(
            r#""{text}".trim().lowerAscii().captures("^([0-9.]+)\\s*(mi|km)$").optFlatMap(g, md.parseNumber(g[0]).optMap(n, g[1] == "km" ? n / 1.609344 : n))"#
        )
    };
    gives(
        &format!("{}.value()", read_distance("7.5 mi")),
        V(json!(7.5)),
    );
    gives(
        &format!(r#""%.1f mi".format([{}.value()])"#, read_distance("12 KM")),
        V(json!("7.5 mi")),
    );
    gives(
        &format!("{}.hasValue()", read_distance("1.2.3 mi")),
        V(json!(false)),
    );
}
