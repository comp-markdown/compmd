//! The sections no case names on purpose, from `conformance/excluded-sections.toml` (spec §13.2), and what makes an
//! entry wrong.

use std::collections::BTreeSet;
use std::fs;

use serde::Deserialize;

use crate::common::conformance;
use crate::spec_text::{heading_only, sections_of};

/// Why a section has no case: the only two reasons the file allows.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub(crate) enum ExclusionReason {
    /// The section states no rule: its title ends in "(informative)".
    Informative,
    /// The section is a heading with no text of its own, all its content in its subsections.
    HeadingOnlySubsectionHasContent,
}

impl ExclusionReason {
    /// The reason as the file writes it.
    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Informative => "INFORMATIVE",
            Self::HeadingOnlySubsectionHasContent => "HEADING_ONLY_SUBSECTION_HAS_CONTENT",
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ExcludedSection {
    pub(crate) number: String,
    pub(crate) reason: ExclusionReason,
    pub(crate) explanation: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ExcludedSectionsFile {
    #[serde(default)]
    section: Vec<ExcludedSection>,
}

/// The entries of `text`, written as `conformance/excluded-sections.toml` is.
///
/// # Errors
///
/// When `text` isn't TOML of that shape: an unknown key, a missing field, or a reason the file doesn't allow.
pub(crate) fn parse(text: &str) -> Result<Vec<ExcludedSection>, toml::de::Error> {
    toml::from_str::<ExcludedSectionsFile>(text).map(|file| file.section)
}

/// The entries of `conformance/excluded-sections.toml`.
pub(crate) fn excluded_sections() -> Vec<ExcludedSection> {
    let path = conformance().join("excluded-sections.toml");
    let text = fs::read_to_string(&path).expect("conformance/excluded-sections.toml");
    parse(&text).unwrap_or_else(|error| panic!("conformance/excluded-sections.toml: {error}"))
}

/// The entry for section `number`, if it is excluded.
pub(crate) fn exclusion<'a>(
    excluded: &'a [ExcludedSection],
    number: &str,
) -> Option<&'a ExcludedSection> {
    excluded.iter().find(|entry| entry.number == number)
}

/// What is wrong with the entries, each line a gap: an empty explanation, a section listed twice, one the spec doesn't
/// have, one that doesn't fit its reason, and one that cases name, whose entry is stale. `named` holds the sections
/// the cases name.
pub(crate) fn wrong_entries(
    spec: &str,
    excluded: &[ExcludedSection],
    named: &BTreeSet<&str>,
) -> Vec<String> {
    let sections = sections_of(spec);
    let mut listed = BTreeSet::new();
    excluded
        .iter()
        .filter_map(|entry| {
            let number = &entry.number;
            let section = sections.iter().find(|section| &section.number == number);
            let problem = if !listed.insert(number.as_str()) {
                "is listed twice".to_owned()
            } else if entry.explanation.trim().is_empty() {
                "needs an explanation".to_owned()
            } else if let Some(section) = section {
                let fits = match entry.reason {
                    ExclusionReason::Informative => section.title.ends_with("(informative)"),
                    ExclusionReason::HeadingOnlySubsectionHasContent => heading_only(spec, number),
                };
                if !fits {
                    format!("isn't {}", entry.reason.name())
                } else if named.contains(number.as_str()) {
                    "has cases: drop it".to_owned()
                } else {
                    return None;
                }
            } else {
                "isn't in the spec".to_owned()
            };
            Some(format!("excluded section {number} {problem}"))
        })
        .collect()
}

#[test]
fn a_reason_the_file_doesnt_allow_is_refused() {
    let text =
        "[[section]]\nnumber = \"1.1\"\nreason = \"DEFINITIONS\"\nexplanation = \"The terms.\"\n";
    let error = parse(text).expect_err("refused");
    assert!(
        error.to_string().contains("unknown variant `DEFINITIONS`"),
        "{error}"
    );
}

#[test]
fn an_entry_without_an_explanation_is_refused() {
    let text = "[[section]]\nnumber = \"4\"\nreason = \"HEADING_ONLY_SUBSECTION_HAS_CONTENT\"\n";
    let error = parse(text).expect_err("refused");
    assert!(
        error.to_string().contains("missing field `explanation`"),
        "{error}"
    );
}

#[test]
fn each_wrong_entry_is_a_gap() {
    let spec = "## 3. Lines\n\nA rule.\n\n### 3.3 Canonical form (informative)\n\nText.\n\n## 4. Containers\n\n### 4.1 Containers\n\nA rule.\n";
    let entry = |number: &str, reason, explanation: &str| ExcludedSection {
        number: number.to_owned(),
        reason,
        explanation: explanation.to_owned(),
    };
    let excluded = [
        entry("3", ExclusionReason::Informative, "Not informative."),
        entry("3.3", ExclusionReason::Informative, " "),
        entry(
            "4",
            ExclusionReason::HeadingOnlySubsectionHasContent,
            "In 4.1.",
        ),
        entry(
            "4",
            ExclusionReason::HeadingOnlySubsectionHasContent,
            "Again.",
        ),
        entry(
            "4.1",
            ExclusionReason::HeadingOnlySubsectionHasContent,
            "Has text.",
        ),
        entry("9", ExclusionReason::Informative, "Gone."),
    ];
    let named = BTreeSet::from(["4"]);
    assert_eq!(
        wrong_entries(spec, &excluded, &named),
        [
            "excluded section 3 isn't INFORMATIVE",
            "excluded section 3.3 needs an explanation",
            "excluded section 4 has cases: drop it",
            "excluded section 4 is listed twice",
            "excluded section 4.1 isn't HEADING_ONLY_SUBSECTION_HAS_CONTENT",
            "excluded section 9 isn't in the spec",
        ]
    );
}

#[test]
fn the_files_entries_are_read() {
    let excluded = excluded_sections();
    let heading = exclusion(&excluded, "4").expect("section 4");
    assert_eq!(
        heading.reason,
        ExclusionReason::HeadingOnlySubsectionHasContent
    );
}
