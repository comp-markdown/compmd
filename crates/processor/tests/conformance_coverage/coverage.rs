//! What the set leaves uncovered (spec §13.2), and the codes and sections it leaves out on purpose.

use std::collections::BTreeSet;

use crate::case_index::Case;
use crate::spec_text::{catalog_codes, examples_of, sections_of};

/// The codes no case of this set expects, each with why: the renderer reports them.
pub(crate) const CODES_ELSEWHERE: [(&str, &str); 1] = [(
    "W133",
    "the renderer's, tested by @compmd/render's own tests",
)];

/// The sections no case names, each with why: none of them states what a processor does with a document. Every other
/// section needs a case of its own; its subsections' cases don't cover it.
pub(crate) const SECTIONS_WITHOUT_CASES: [(&str, &str); 11] = [
    ("1", "the conventions and the terms"),
    ("1.1", "the terms"),
    ("3.3", "informative"),
    ("4", "a heading only: its text is in its subsections"),
    ("8", "a heading only: its text is in its subsections"),
    ("9.5", "informative"),
    ("10.2", "the catalog, each code covered by its own case"),
    (
        "12.4",
        "every expected tree, checked against the schema by the runner",
    ),
    ("13", "a heading only: its text is in its subsections"),
    ("13.2", "the case format every case follows"),
    (
        "14",
        "what a plain Markdown renderer shows, not a processor",
    ),
];

/// Why `key` is left out, when one of `reasons` names it.
pub(crate) fn reason<'a>(reasons: &[(&str, &'a str)], key: &str) -> Option<&'a str> {
    reasons
        .iter()
        .find(|(known, _)| *known == key)
        .map(|(_, why)| *why)
}

/// What the set doesn't cover, each line a gap; a case naming a section the spec doesn't have; and a code or section
/// left out on purpose that cases cover after all, whose entry is stale.
pub(crate) fn gaps(spec: &str, cases: &[Case]) -> Vec<String> {
    let mut gaps: Vec<String> = cases
        .iter()
        .filter(|case| case.sections.is_empty())
        .map(|case| format!("case {} names no section", case.id))
        .collect();
    let numbers: BTreeSet<String> = sections_of(spec)
        .into_iter()
        .map(|section| section.number)
        .collect();
    gaps.extend(cases.iter().flat_map(|case| {
        case.sections
            .iter()
            .filter(|named| !numbers.contains(*named))
            .map(|named| {
                format!(
                    "case {} names section {named}, which the spec doesn't have",
                    case.id
                )
            })
    }));
    let codes: BTreeSet<&str> = cases
        .iter()
        .flat_map(|case| case.codes.iter().map(String::as_str))
        .collect();
    gaps.extend(
        catalog_codes(spec)
            .into_iter()
            .filter(|code| {
                !codes.contains(code.as_str()) && reason(&CODES_ELSEWHERE, code).is_none()
            })
            .map(|code| format!("code {code} has no case")),
    );
    gaps.extend(
        CODES_ELSEWHERE
            .iter()
            .filter(|(code, _)| codes.contains(code))
            .map(|(code, _)| format!("code {code} has cases: drop it from CODES_ELSEWHERE")),
    );
    // A section is covered by the cases that name it, not by its subsections' cases.
    let sections: BTreeSet<&str> = cases
        .iter()
        .flat_map(|case| case.sections.iter().map(String::as_str))
        .collect();
    gaps.extend(
        sections_of(spec)
            .into_iter()
            .filter(|section| {
                !sections.contains(section.number.as_str())
                    && reason(&SECTIONS_WITHOUT_CASES, &section.number).is_none()
            })
            .map(|section| format!("section {} has no case", section.number)),
    );
    gaps.extend(
        SECTIONS_WITHOUT_CASES
            .iter()
            .filter(|(section, _)| sections.contains(*section))
            .map(|(section, _)| {
                format!("section {section} has cases: drop it from SECTIONS_WITHOUT_CASES")
            }),
    );
    gaps.extend(
        examples_of(spec)
            .into_iter()
            .filter(|example| !cases.iter().any(|case| case.holds(example)))
            .map(|example| {
                let first = example.text.lines().next().unwrap_or_default();
                format!(
                    "example of section {} at line {} has no case holding its text: {first}",
                    example.section, example.line
                )
            }),
    );
    gaps
}

#[test]
fn a_case_naming_a_section_the_spec_lacks_is_a_gap() {
    let mut case = crate::case_index::cases().remove(0);
    case.sections = vec!["2.1".to_owned(), "17".to_owned()];
    let id = case.id.clone();
    let gaps = gaps(&crate::spec(), &[case]);
    let named: Vec<&String> = gaps
        .iter()
        .filter(|gap| gap.starts_with(&format!("case {id} ")))
        .collect();
    assert_eq!(
        named,
        [&format!(
            "case {id} names section 17, which the spec doesn't have"
        )]
    );
}

#[test]
fn a_section_whose_subsections_alone_have_cases_is_a_gap() {
    let mut case = crate::case_index::cases().remove(0);
    case.sections = vec!["2.1".to_owned()];
    let spec = "## 2. Documents\n\nA rule of its own.\n\n### 2.1 Frontmatter\n";
    assert_eq!(gaps(spec, &[case]), ["section 2 has no case"]);
}
