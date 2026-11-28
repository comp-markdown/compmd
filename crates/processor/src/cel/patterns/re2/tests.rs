//! RE2's syntax in the engine's: what is written otherwise, and what is refused.

use super::engine_syntax;

fn written(pattern: &str) -> String {
    engine_syntax(pattern).unwrap_or_else(|reason| panic!("{pattern}: {reason}"))
}

fn refused(pattern: &str) -> String {
    engine_syntax(pattern).expect_err(pattern)
}

#[test]
fn what_both_read_alike_is_kept() {
    for pattern in [
        r"^v(\d)?$",
        "a|b*?",
        r"(?i)x(?s:.)(?-m)y",
        r"(?P<year>a)(?<month>b)",
        "[[:alpha:]][^]a][]b]",
        r"\pL\p{Lu}\p{Greek}\PN\p{Any}\p{Old_Italic}",
        r"\x41\x{263a}\101\0\a\f\t\n\r\v\A\z",
        r"\.\-\_\%",
        "a{2}b{2,}c{2,5}",
        "[a-z]",
    ] {
        let kept = written(pattern);
        assert_eq!(
            kept.replace(r"[0-9]", r"\d"),
            pattern,
            "{pattern} is kept, but for its classes"
        );
    }
}

#[test]
fn perl_classes_and_word_boundaries_are_ascii() {
    assert_eq!(written(r"\d\D"), "[0-9][^0-9]");
    assert_eq!(written(r"\s\S"), r"[\t\n\f\r ][^\t\n\f\r ]");
    assert_eq!(written(r"\w\W"), "[0-9A-Za-z_][^0-9A-Za-z_]");
    assert_eq!(written(r"[\d.][\W]"), "[0-9.][[^0-9A-Za-z_]]");
    assert_eq!(written(r"\bx\B"), r"(?-u:\b)x(?-u:\B)");
    // RE2 has no `\b{start}`: its braces are characters.
    assert_eq!(written(r"\b{start}"), r"(?-u:\b)\{start\}");
}

#[test]
fn what_re2_reads_as_characters_is_escaped() {
    assert_eq!(written(r"\Qa.b\E+"), r"a\.b+");
    assert_eq!(written(r"\Q(*"), r"\(\*", "to the end without \\E");
    assert_eq!(written("a{,3}"), r"a\{,3\}");
    assert_eq!(written("{x}a{"), r"\{x\}a\{");
    assert_eq!(written("a{2"), r"a\{2");
    assert_eq!(written(r"\p{^Greek}\P{^L}"), r"\P{Greek}\p{L}");
    assert_eq!(written("[a&&b~~c]"), r"[a\&\&b\~\~c]");
    assert_eq!(written("[a[b]"), r"[a\[b]");
    assert_eq!(written("[--a]"), r"[\--a]", "a range from '-'");
    assert_eq!(written("[a-]"), r"[a\-]");
    assert_eq!(written("[!--]"), r"[!-\-]", "a range to '-'");
    assert_eq!(written("[[:x]"), r"[\[:x]", "no class name");
    assert_eq!(written(r"[\d-z]"), r"[0-9\-z]");
}

#[test]
fn what_only_the_engine_reads_is_refused() {
    for (pattern, reason) in [
        (r"\u0041", r"'\u0041' isn't RE2's"),
        (r"\U00000041", r"'\U00000041' isn't RE2's"),
        (r"\u{41}", r"'\u{41}' isn't RE2's"),
        (r"\<a\>", r"'\<' isn't RE2's"),
        ("(?x)a b", "the flag 'x' isn't RE2's"),
        ("(?u:a)", "the flag 'u' isn't RE2's"),
        ("(?R)a", "the flag 'R' isn't RE2's"),
        (r"\p{sc=Greek}", r"'\p{sc=Greek}' isn't RE2's"),
        (
            r"\p{greek}",
            r"'\p{greek}' is neither a general category, written as its abbreviation, nor a script",
        ),
        (
            r"\p{Alphabetic}",
            r"'\p{Alphabetic}' is neither a general category, written as its abbreviation, nor a script",
        ),
        (
            r"[\p{Uppercase_Letter}]",
            r"'\p{Uppercase_Letter}' is neither a general category, written as its abbreviation, nor a script",
        ),
        ("a**", "'a**' repeats a repetition"),
        ("a{2}{3}", "'a{2}{3}' repeats a repetition"),
        ("a{1001}", "'{1001}' repeats more than 1000 times"),
        ("a{2,1001}", "'{2,1001}' repeats more than 1000 times"),
        (r"(a)\1", r"'\1' is a backreference, which RE2 doesn't have"),
        (r"[\u0041]", r"'\u0041' isn't RE2's"),
        (
            r"[\1-\7]",
            r"'\1' is a backreference, which RE2 doesn't have",
        ),
    ] {
        assert_eq!(refused(pattern), reason, "{pattern}");
    }
}

#[test]
fn what_isnt_a_pattern_is_refused() {
    assert_eq!(refused("(a"), "unclosed group");
    assert_eq!(refused("[a"), "unclosed character class");
    assert_eq!(refused(r"\C"), "unrecognized escape sequence");
    assert_eq!(
        refused("\\"),
        "incomplete escape sequence, reached end of pattern prematurely"
    );
}
