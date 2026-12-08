//! Values written: as JSON, as interpolation writes them, and doubles as JavaScript writes them.

use super::*;
use serde_json::json;

#[test]
fn json_numbers_are_doubles_and_come_back_as_javascript_writes_them() {
    let value = Value::from_json(&json!({ "n": 1, "list": [1.5, "a", null, true] }));
    assert_eq!(
        value.typed_json(),
        json!({ "n": 1.0, "list": [1.5, "a", null, true] })
    );
    assert_eq!(
        value.to_json(),
        json!({ "n": 1, "list": [1.5, "a", null, true] })
    );
    assert_eq!(Value::Double(7.0).to_json(), json!(7));
    assert_eq!(Value::Double(1e300).to_json(), json!(1e300));
    assert_eq!(Value::Int(7).typed_json(), json!(7));
    assert_ne!(Value::Double(7.0).typed_json(), json!(7));
    assert_eq!(Value::Uint(7).to_json(), json!(7));
    assert_eq!(Value::Double(f64::NAN).to_json(), Json::Null);
    assert_eq!(Value::Timestamp(0).to_json(), json!("1970-01-01T00:00:00Z"));
    assert_eq!(Value::Duration(1_500_000_000).to_json(), json!("1.5s"));
    let keys: IndexMap<Key, Value> = [
        (Key::Int(1), Value::Null),
        (Key::Uint(2), Value::Null),
        (Key::Bool(true), Value::Null),
    ]
    .into_iter()
    .collect();
    assert_eq!(
        Value::Map(Rc::new(keys)).to_json(),
        json!({ "1": null, "2": null, "true": null })
    );
}

#[test]
fn values_are_written_as_interpolation_writes_them() {
    let name = Value::from_json(&json!({ "name": "Ursula K. Le Guin" }));
    assert_eq!(name.written(), Ok(Some("Ursula K. Le Guin".into())));
    assert_eq!(Value::Null.written(), Ok(None));
    assert_eq!(Value::Double(12.5).written(), Ok(Some("12.5".into())));
    assert_eq!(Value::Bool(true).written(), Ok(Some("true".into())));
    assert_eq!(Value::string("a").written(), Ok(Some("a".into())));
    assert!(Value::list(vec![]).written().is_err());
    assert!(Value::from_json(&json!({ "name": 1 })).written().is_err());
    assert_eq!(Value::list(vec![Value::Int(1)]).text(), "[1]");
    assert_eq!(Value::Uint(4).text(), "4");
}

#[test]
fn doubles_are_written_as_javascript_writes_them() {
    let cases = [
        (3.0, "3"),
        (12.5, "12.5"),
        (0.1, "0.1"),
        (-0.0, "0"),
        (1e6, "1000000"),
        (123_456_789.0, "123456789"),
        (1e20, "100000000000000000000"),
        (1e21, "1e+21"),
        (1.5e21, "1.5e+21"),
        (1e-6, "0.000001"),
        (1.5e-6, "0.0000015"),
        (1e-7, "1e-7"),
        (1.5e-7, "1.5e-7"),
        (-2.5, "-2.5"),
        (0.1 + 0.2, "0.30000000000000004"),
        (f64::MAX, "1.7976931348623157e+308"),
        (5e-324, "5e-324"),
        (f64::NAN, "NaN"),
        (f64::INFINITY, "Infinity"),
        (f64::NEG_INFINITY, "-Infinity"),
    ];
    for (d, text) in cases {
        assert_eq!(double_text(d), text, "{d:e}");
    }
}

/// `double_text`'s laws, for any finite double, as JavaScript's `String(n)` has them.
mod double_text_laws {
    use super::*;
    use proptest::prelude::*;

    proptest! {
        #[test]
        fn it_reads_back_as_the_same_number(d in proptest::num::f64::NORMAL | proptest::num::f64::SUBNORMAL | proptest::num::f64::ZERO) {
            let text = double_text(d);
            let read: f64 = text.parse().expect("a number");
            // `-0` is written `0`, as JavaScript writes it.
            prop_assert_eq!(read.to_bits(), if d == 0.0 { 0.0_f64.to_bits() } else { d.to_bits() }, "{}", text);
        }

        #[test]
        fn it_has_an_exponent_only_outside_1e_minus_6_to_1e21(d in proptest::num::f64::NORMAL) {
            let text = double_text(d);
            let plain = (1e-6..1e21).contains(&d.abs());
            prop_assert_eq!(text.contains('e'), !plain, "{}", text);
        }

        #[test]
        fn it_is_shortest_no_digit_can_go(d in proptest::num::f64::POSITIVE | proptest::num::f64::NEGATIVE) {
            // Rust's shortest round-trip digits are its digits too: the same count, whichever form it writes.
            let digits = |text: &str| text.split('e').next().unwrap_or_default().chars().filter(char::is_ascii_digit).collect::<String>().trim_matches('0').len();
            let shortest = format!("{:e}", d.abs());
            prop_assert_eq!(digits(&double_text(d)), digits(&shortest));
        }
    }
}
