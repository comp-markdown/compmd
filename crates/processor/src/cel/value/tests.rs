//! Values made from param text, dates and timestamps; compared and written in files of their own.

use super::*;

mod comparing;
mod writing;

#[test]
fn a_bare_number_is_a_finite_double_and_anything_else_its_text() {
    let number = DeclaredType::Name(TypeName::Number);
    assert!(
        matches!(Value::bare("2.5", Some(&number)), Value::Double(n) if n.to_bits() == 2.5_f64.to_bits())
    );
    for not_finite in ["inf", "nan", "1e999", "three"] {
        assert!(
            matches!(Value::bare(not_finite, Some(&number)), Value::String(text) if &*text == not_finite),
            "{not_finite}"
        );
    }
}

#[test]
fn a_bare_boolean_is_true_or_false_and_anything_else_its_text() {
    let boolean = DeclaredType::Name(TypeName::Boolean);
    assert!(matches!(
        Value::bare("true", Some(&boolean)),
        Value::Bool(true)
    ));
    assert!(matches!(
        Value::bare("false", Some(&boolean)),
        Value::Bool(false)
    ));
    assert!(matches!(Value::bare("yes", Some(&boolean)), Value::String(text) if &*text == "yes"));
}

#[test]
fn a_date_is_its_iso_text_and_a_timestamp_stays_in_cels_years() {
    let date = Value::date("2026-10-21").expect("a date");
    assert_eq!(date.written(), Ok(Some("2026-10-21".into())));
    assert!(Value::date("2026-02-30").is_none());
    assert!(matches!(Value::timestamp(0), Some(Value::Timestamp(0))));
    assert!(Value::timestamp(i128::MAX).is_none());
}
