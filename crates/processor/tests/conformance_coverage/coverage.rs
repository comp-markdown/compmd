//! What the set leaves uncovered (spec §13.2), and the codes it leaves out on purpose.

use std::collections::BTreeSet;

use crate::case_index::Case;
use crate::excluded_sections::{ExcludedSection, exclusion, wrong_entries};
use crate::spec_text::{catalog_codes, examples_of, sections_of};

/// The codes no case of this set expects, each with why: the renderer reports them.
pub(crate) const CODES_ELSEWHERE: [(&str, &str); 1] = [(
    "W133",
    "the renderer's, tested by @compmd/render's own tests",
)];

/// Why `key` is left out, when one of `reasons` names it.
pub(crate) fn reason<'a>(reasons: &[(&str, &'a str)], key: &str) -> Option<&'a str> {
    reasons
        .iter()
        .find(|(known, _)| *known == key)
        .map(|(_, why)| *why)
}

/// What the set doesn't cover, each line a gap; a case naming a section the spec doesn't have; a code left out on
/// purpose that cases cover after all; and a wrong entry of `excluded`, the sections left out on purpose.
pub(crate) fn gaps(spec: &str, cases: &[Case], excluded: &[ExcludedSection]) -> Vec<String> {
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
                    && exclusion(excluded, &section.number).is_none()
            })
            .map(|section| format!("section {} has no case", section.number)),
    );
    gaps.extend(wrong_entries(spec, excluded, &sections));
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
    let gaps = gaps(&crate::spec(), &[case], &[]);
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
    assert_eq!(gaps(spec, &[case], &[]), ["section 2 has no case"]);
}
