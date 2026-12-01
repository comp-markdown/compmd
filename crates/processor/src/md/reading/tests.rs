use super::{DateShape, NumberShape, literal};
use icu::calendar::{Date, Iso};
use icu::locale::Locale;

fn locale(tag: &str) -> Locale {
    Locale::try_from_str(tag).expect("a tag")
}

fn number(tag: &str, text: &str) -> Option<f64> {
    NumberShape::of(&locale(tag)).expect("a shape").read(text)
}

fn date(tag: &str, text: &str) -> Option<Date<Iso>> {
    let shape = DateShape::of(&locale(tag)).expect("a shape");
    DateShape::read(shape.as_ref(), text)
}

/// The date a read gives, to compare with it.
#[allow(
    clippy::unnecessary_wraps,
    reason = "it is what a read gives when it finds the date"
)]
fn iso(year: i32, month: u8, day: u8) -> Option<Date<Iso>> {
    Some(Date::try_new_iso(year, month, day).expect("a date"))
}

#[test]
fn reads_numbers_with_the_locales_separators() {
    assert_eq!(number("en-US", "1,234.5"), Some(1234.5));
    assert_eq!(number("en-US", " 1234.5 "), Some(1234.5));
    assert_eq!(number("de-DE", "1.234,5"), Some(1234.5));
    assert_eq!(number("de-DE", "612,5"), Some(612.5));
    assert_eq!(number("de-DE", "-612,5"), Some(-612.5));
    assert_eq!(number("en-US", "-7"), Some(-7.0));
}

#[test]
fn reads_the_groups_a_reader_types_for_a_no_break_space() {
    assert_eq!(number("fr-FR", "1\u{202f}234,5"), Some(1234.5));
    assert_eq!(number("fr-FR", "1 234,5"), Some(1234.5));
    assert_eq!(number("de-CH", "1\u{2019}234.5"), Some(1234.5));
    assert_eq!(number("de-CH", "1'234.5"), Some(1234.5));
}

#[test]
fn reads_groups_of_the_sizes_the_locale_writes() {
    assert_eq!(number("en-IN", "12,34,567.5"), Some(1_234_567.5));
    assert_eq!(number("en-IN", "1,234,567.5"), None);
    assert_eq!(number("en-US", "1,23,456"), None);
}

#[test]
fn reads_nothing_else() {
    assert_eq!(number("en-US", "7,5"), None, "a group in the wrong place");
    assert_eq!(number("en-US", "1e5"), None);
    assert_eq!(number("en-US", "$5"), None);
    assert_eq!(number("en-US", "5."), None);
    assert_eq!(number("en-US", ""), None);
    assert_eq!(number("de-DE", "1,234.5"), None);
}

#[test]
fn reads_dates_in_the_locales_short_style_and_in_iso() {
    assert_eq!(date("en-US", "10/21/2026"), iso(2026, 10, 21));
    assert_eq!(date("en-US", "10/21/26"), iso(2026, 10, 21));
    assert_eq!(date("en-US", "1/5/2026"), iso(2026, 1, 5));
    assert_eq!(date("de-DE", "21.10.2026"), iso(2026, 10, 21));
    assert_eq!(date("en-GB", "21/10/2026"), iso(2026, 10, 21));
    assert_eq!(date("ja-JP", "2026/10/21"), iso(2026, 10, 21));
    assert_eq!(date("de-DE", "2026-10-21"), iso(2026, 10, 21));
}

#[test]
fn reads_a_date_with_the_year_first_where_the_locale_writes_it_so() {
    assert_eq!(date("ko-KR", "2026/10/21"), iso(2026, 10, 21));
    assert_eq!(date("ko-KR", "10/21/2026"), None);
}

#[test]
fn matches_a_space_between_fields_with_any_run_of_spaces_or_none() {
    assert_eq!(literal(".  10", ". "), Some("10"));
    assert_eq!(literal(".10", ". "), Some("10"));
    assert_eq!(literal("\u{200f}/10", "/"), Some("10"));
    assert_eq!(literal("-10", "/"), None);
}

#[test]
fn reads_no_other_date() {
    assert_eq!(date("en-US", "21/10/2026"), None, "no 21st month");
    assert_eq!(date("en-US", "2/30/2026"), None, "no 30 February");
    assert_eq!(date("en-US", "10/21/226"), None, "a year of three digits");
    assert_eq!(date("en-US", "October 21, 2026"), None);
    assert_eq!(date("de-DE", "10/21/2026"), None);
    assert_eq!(date("en-US", "10/21/2026 later"), None);
}
