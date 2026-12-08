//! What each declared type accepts, and which inputs a param binds.

use super::super::*;

fn bare(text: &str) -> ParamValue {
    ParamValue::Bare(text.into())
}

fn accepts(name: TypeName, value: &ParamValue) -> bool {
    name.kind().accepts(value)
}

fn fits(declared: &DeclaredType, value: &ParamValue) -> bool {
    Kind::declared(declared).accepts(value)
}

#[test]
fn kinds_accept_what_their_type_reads() {
    assert!(accepts(TypeName::Number, &bare("3")));
    assert!(!accepts(TypeName::Number, &bare("three")));
    for not_finite in ["inf", "-infinity", "nan", "NaN", "1e999"] {
        assert!(
            !accepts(TypeName::Number, &bare(not_finite)),
            "{not_finite}"
        );
    }
    assert!(accepts(TypeName::Boolean, &ParamValue::Flag));
    assert!(accepts(TypeName::Boolean, &bare("false")));
    assert!(accepts(TypeName::Date, &bare("2026-10-21")));
    assert!(!accepts(TypeName::Date, &bare("2026-13-01")));
    assert!(accepts(TypeName::Array, &ParamValue::Json("[1]".into())));
    assert!(!accepts(TypeName::Object, &ParamValue::Json("[1]".into())));
    assert!(accepts(TypeName::Name, &bare("t")));
    assert!(!accepts(TypeName::Name, &bare("a-b")));
    assert!(accepts(TypeName::Space, &bare("m")));
    assert!(!accepts(TypeName::Array, &bare("x")));
    assert!(accepts(TypeName::Enum, &ParamValue::Flag));
    for (name, good, bad) in [
        (TypeName::Length, "2rem", "wide"),
        (TypeName::Color, "#fff", "loud"),
        (TypeName::Tracks, "1fr 2fr", "wide"),
        (TypeName::Areas, "'a b' 'c d'", "a b"),
        (TypeName::Surface, "subtle", "loud"),
        (TypeName::Border, "1px solid", "thick-dotted"),
        (TypeName::Radius, "full", "round"),
    ] {
        assert!(
            accepts(name, &bare(good)) && !accepts(name, &bare(bad)),
            "{name:?}"
        );
    }
    assert!(!accepts(TypeName::String, &ParamValue::Flag));
    assert!(accepts(
        TypeName::Number,
        &ParamValue::String(vec![StringPart::Interpolation(
            crate::tree::Interpolation::default()
        )])
    ));
}

#[test]
fn inputs_bind_by_type() {
    let name = DeclaredType::named;
    let members = |m: &[&str]| DeclaredType::Enum {
        members: m.iter().map(|s| (*s).to_string()).collect(),
    };
    assert!(binds(&name("enum"), &members(&["a", "b"])));
    assert!(binds(&members(&["a"]), &members(&["a"])));
    assert!(!binds(&members(&["a"]), &members(&["b"])));
    assert!(binds(&name("date"), &name("date")));
    assert!(!binds(&name("date"), &members(&["a"])));
    assert!(!binds(&members(&["a"]), &name("string")));
    assert!(binds(&name("odd"), &name("odd")));
    assert_eq!(name("odd").written(), "a odd");
    let input = DeclaredType::Input {
        input: Box::new(name("date")),
    };
    assert!(fits(&input, &ParamValue::Flag));
    assert!(!fits(&members(&["a"]), &ParamValue::Flag));
    assert!(fits(&name("unknown-type"), &ParamValue::Flag));
    assert_eq!(input.written(), "an input of a date");
}
