//! Equality and order: numbers by value across types, lists and maps by their elements, keys by value.

use super::*;

#[test]
fn numbers_are_equal_by_value_across_types() {
    assert!(Value::Int(2).equals(&Value::Double(2.0)));
    assert!(Value::Double(2.0).equals(&Value::Uint(2)));
    assert!(Value::Uint(2).equals(&Value::Int(2)));
    assert!(Value::Int(2).equals(&Value::Uint(2)));
    assert!(!Value::Int(-1).equals(&Value::Uint(u64::MAX)));
    assert!(!Value::Double(f64::NAN).equals(&Value::Double(f64::NAN)));
    assert!(!Value::Int(1).equals(&Value::string("1")));
    assert!(Value::Null.equals(&Value::Null));
    assert!(!Value::Int(i64::MAX).equals(&Value::Double(9_223_372_036_854_775_807.0)));
    let less = Ok(Some(Ordering::Less));
    assert_eq!(Value::Int(1).order(&Value::Double(1.5)), less);
    assert_eq!(Value::Double(-1.5).order(&Value::Int(-1)), less);
    assert_eq!(Value::Uint(3).order(&Value::Double(1e300)), less);
    assert_eq!(Value::Double(-1e300).order(&Value::Uint(3)), less);
    assert_eq!(Value::Int(1).order(&Value::Double(f64::NAN)), Ok(None));
    assert!(Value::Int(1).order(&Value::string("a")).is_err());
}

#[test]
fn booleans_and_strings_have_an_order() {
    let less = Ok(Some(Ordering::Less));
    assert_eq!(Value::Bool(false).order(&Value::Bool(true)), less);
    assert_eq!(Value::string("a").order(&Value::string("b")), less);
}

#[test]
fn lists_and_maps_compare_by_their_elements() {
    let list = |items: &[i64]| Value::list(items.iter().map(|i| Value::Int(*i)).collect());
    assert!(list(&[1, 2]).equals(&list(&[1, 2])));
    assert!(!list(&[1, 2]).equals(&list(&[2, 1])));
    assert!(!list(&[1]).equals(&list(&[1, 1])));
    let map = |key: Key, value: i64| {
        Value::Map(Rc::new([(key, Value::Int(value))].into_iter().collect()))
    };
    assert!(map(Key::Int(1), 1).equals(&map(Key::Uint(1), 1)));
    assert!(!map(Key::Int(1), 1).equals(&map(Key::Int(1), 2)));
    assert!(!map(Key::Int(1), 1).equals(&map(Key::Bool(true), 1)));
    assert_eq!(map(Key::Int(1), 1).kind(), "map");
}

#[test]
fn number_keys_match_by_value() {
    let find = |value: Value| Key::to_find(&value);
    assert_eq!(find(Value::Double(1.0)), Some(Key::Int(1)));
    assert_eq!(find(Value::Double(1.5)), None);
    assert_eq!(
        find(Value::Double(1e19)),
        Some(Key::Uint(10_000_000_000_000_000_000))
    );
    assert_eq!(find(Value::Double(1e20)), None);
    assert_eq!(find(Value::Uint(1)), Some(Key::Int(1)));
    assert_eq!(find(Value::Null), None);
    assert_ne!(Key::Bool(true), Key::Int(1));
    assert_ne!(Key::String(Rc::from("1")), Key::Int(1));
    let mut seen = std::collections::HashSet::new();
    seen.insert(Key::Int(1));
    assert!(seen.contains(&Key::Uint(1)));
    assert_eq!(Key::Uint(3).to_value().kind(), "uint");
    assert_eq!(Key::Bool(true).to_value().kind(), "bool");
    assert_eq!(Key::String(Rc::from("a")).to_value().kind(), "string");
}

#[test]
fn an_optional_is_its_value_or_none() {
    let some = Value::optional(Some(Value::string("a")));
    let none = Value::optional(None);
    assert_eq!(some.written(), Ok(Some("a".into())));
    assert_eq!(none.written(), Ok(None), "as null, nothing");
    assert_eq!(
        (some.to_json(), none.to_json()),
        (serde_json::json!("a"), Json::Null)
    );
    assert_eq!(
        (some.text(), none.text()),
        ("optional.of(a)".into(), "optional.none()".into())
    );
    assert_eq!(some.kind(), "optional");
    assert!(some.equals(&Value::optional(Some(Value::string("a")))));
    assert!(none.equals(&Value::optional(None)));
    assert!(!some.equals(&none) && !some.equals(&Value::string("a")));
}
