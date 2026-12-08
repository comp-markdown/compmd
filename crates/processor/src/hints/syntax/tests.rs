use super::{completions, syntax_at};
use crate::hints::Subject;

/// The entry the hint at the caret `|` of the expression `marked` is on, if any.
fn entry_at(marked: &str) -> Option<String> {
    let at = marked.find('|').expect("a caret");
    let source: Vec<char> = marked.replacen('|', "", 1).chars().collect();
    let found = syntax_at(&source, at)?;
    match found.subject {
        Subject::Syntax { syntax } => Some(syntax.id),
        _ => None,
    }
}

#[test]
fn an_operator_is_found_under_the_caret() {
    for (marked, id) in [
        ("a |+ b", "+"),
        ("a |&& b", "&&"),
        ("a &|& b", "&&"),
        ("x |in [1]", "in"),
        ("|!done", "!"),
        ("a |== b", "=="),
        ("a |<= b", "<="),
    ] {
        assert_eq!(entry_at(marked).as_deref(), Some(id), "{marked}");
    }
}

#[test]
fn what_a_token_is_depends_on_the_token_before_it() {
    for (marked, id) in [
        ("a |- b", "-"),
        ("|-a", "negate"),
        ("f(|-1)", "negate"),
        ("c |? a : b", "?:"),
        ("c ? a |: b", "?:"),
        ("m|.?b", ".?"),
        ("m.|?b", ".?"),
        ("l|[?0]", "[?"),
        ("l[|?0]", "[?"),
        ("l|[0]", "[]"),
        ("l[0|]", "[]"),
        ("|[1, 2]", "list"),
        ("[1, 2|]", "list"),
        ("|{\"a\": 1}", "map"),
        ("{\"a\"|: 1}", "map"),
        ("c ? {\"a\"|: 1} : 2", "map"),
        ("c ? {\"a\": 1} |: 2", "?:"),
        ("1 |- 2", "-"),
        ("l[m[0]|]", "[]"),
        ("[[1], [2]|]", "list"),
        ("{m.?k|: 1}", "map"),
        ("a |: b", "map"),
    ] {
        assert_eq!(entry_at(marked).as_deref(), Some(id), "{marked}");
    }
}

#[test]
fn a_literal_by_its_form() {
    for (marked, id) in [
        ("|42", "int"),
        ("|0x2A", "int"),
        ("|42u", "uint"),
        ("|1.5", "double"),
        ("|\"text\"", "string"),
        ("'te|xt'", "string"),
        ("|'''text'''", "triple-quoted string"),
        ("r\"\\d|+\"", "raw string"),
        ("|true", "bool"),
        ("|null", "null"),
    ] {
        assert_eq!(entry_at(marked).as_deref(), Some(id), "{marked}");
    }
}

#[test]
fn none_on_a_name_a_parenthesis_or_what_the_lexer_cant_read() {
    for marked in [
        "|price",
        "f|(a)",
        "a|, b",
        "md|.doc",
        "\"unclosed |",
        "a |= b",
    ] {
        assert_eq!(entry_at(marked), None, "{marked}");
    }
}

#[test]
fn completions_offer_each_operator_and_literal_with_what_it_inserts() {
    let offered = completions();
    let find = |label: &str| offered.iter().find(|completion| completion.label == label);
    assert_eq!(
        find("?:").map(|completion| completion.text.as_str()),
        Some("? : ")
    );
    assert_eq!(
        find("null").map(|completion| completion.text.as_str()),
        Some("null")
    );
    assert!(find("negate").is_none(), "the prefix `-` is `-`'s");
    assert!(
        find("in")
            .and_then(|completion| completion.detail.as_ref())
            .is_some()
    );
}
