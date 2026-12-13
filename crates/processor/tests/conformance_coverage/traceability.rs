//! The traceability matrix: for each section, diagnostic code and example of the spec, the cases that cover it, as a
//! Markdown document. `cargo make traceability` writes it to `target/conformance-traceability.md`.

use std::fmt::Write as _;

use crate::case_index::Case;
use crate::coverage::{CODES_ELSEWHERE, SECTIONS_WITHOUT_CASES, reason};
use crate::spec_text::{catalog_codes, examples_of, sections_of};

/// Where the document sits, under the workspace's `target/`: its links go up one folder to the repository's files.
const UP: &str = "..";

/// The matrix for `spec` and `cases`, a Markdown document.
pub(crate) fn matrix(spec: &str, cases: &[Case]) -> String {
    let mut out = String::from("# Conformance traceability\n\n");
    let _ = writeln!(
        out,
        "Which cases of the [conformance set]({UP}/conformance/README.md) cover each section, diagnostic code and \
         example of [the spec]({UP}/spec/compmd-spec-v1.md): a case names its sections in `case.json`'s `sections`, \
         expects its codes in its diagnostics, and holds an example's text in its files (spec §13.2). Written by \
         `cargo make traceability`; the coverage test fails on any **none** below.\n"
    );
    let sections = section_rows(spec, cases);
    let codes = code_rows(spec, cases);
    let examples = example_rows(spec, cases);
    let _ = writeln!(
        out,
        "{} cases. Sections: {}. Codes: {}. Examples: {}.\n",
        cases.len(),
        sections.summary,
        codes.summary,
        examples.summary
    );
    for table in [sections, codes, examples] {
        out.push_str(&table.text);
    }
    out
}

/// A table of the matrix and the line that sums it up.
struct MatrixTable {
    summary: String,
    text: String,
}

/// How a row's subject is covered, for the summary.
enum Coverage {
    Cases,
    LeftOut,
    Missing,
}

fn table(heading: &str, header: &str, rows: Vec<(Coverage, String)>) -> MatrixTable {
    let count =
        |kind: fn(&Coverage) -> bool| rows.iter().filter(|(coverage, _)| kind(coverage)).count();
    let covered = count(|coverage| matches!(coverage, Coverage::Cases));
    let left_out = count(|coverage| matches!(coverage, Coverage::LeftOut));
    let missing = count(|coverage| matches!(coverage, Coverage::Missing));
    let mut summary = format!("{covered} of {} with cases", rows.len());
    if left_out > 0 {
        let _ = write!(summary, ", {left_out} left out on purpose");
    }
    if missing > 0 {
        let _ = write!(summary, ", **{missing} without**");
    }
    let columns = header.matches('|').count() - 1;
    let mut text = format!("## {heading}\n\n{header}\n|{}\n", " --- |".repeat(columns));
    for (_, row) in rows {
        let _ = writeln!(text, "{row}");
    }
    text.push('\n');
    MatrixTable { summary, text }
}

fn section_rows(spec: &str, cases: &[Case]) -> MatrixTable {
    let rows = sections_of(spec)
        .into_iter()
        .map(|section| {
            let own: Vec<&Case> = cases
                .iter()
                .filter(|case| case.sections.contains(&section.number))
                .collect();
            let prefix = format!("{}.", section.number);
            let below = cases
                .iter()
                .filter(|case| case.sections.iter().any(|named| named.starts_with(&prefix)))
                .count();
            let (coverage, cell) = if !own.is_empty() {
                (Coverage::Cases, links(&own))
            } else if below > 0 {
                (
                    Coverage::Cases,
                    format!("through its subsections, {below} cases"),
                )
            } else if let Some(why) = reason(&SECTIONS_WITHOUT_CASES, &section.number) {
                (Coverage::LeftOut, format!("left out: {why}"))
            } else {
                (Coverage::Missing, "**none**".to_owned())
            };
            let row = format!(
                "| {} | {} | {cell} |",
                section.number,
                cell_text(&section.title)
            );
            (coverage, row)
        })
        .collect();
    table("Sections", "| Section | Title | Cases |", rows)
}

fn code_rows(spec: &str, cases: &[Case]) -> MatrixTable {
    let rows = catalog_codes(spec)
        .into_iter()
        .map(|code| {
            let expecting: Vec<&Case> = cases
                .iter()
                .filter(|case| case.codes.contains(&code))
                .collect();
            let (coverage, cell) = if !expecting.is_empty() {
                (Coverage::Cases, links(&expecting))
            } else if let Some(why) = reason(&CODES_ELSEWHERE, &code) {
                (Coverage::LeftOut, format!("left out: {why}"))
            } else {
                (Coverage::Missing, "**none**".to_owned())
            };
            (coverage, format!("| {code} | {cell} |"))
        })
        .collect();
    table("Diagnostic codes", "| Code | Cases |", rows)
}

fn example_rows(spec: &str, cases: &[Case]) -> MatrixTable {
    let rows = examples_of(spec)
        .into_iter()
        .map(|example| {
            let holding: Vec<&Case> = cases.iter().filter(|case| case.holds(&example)).collect();
            let (coverage, cell) = if holding.is_empty() {
                (Coverage::Missing, "**none**".to_owned())
            } else {
                (Coverage::Cases, links(&holding))
            };
            let first = example.text.lines().next().unwrap_or_default();
            let row = format!(
                "| {} | {} | {} | {cell} |",
                example.section,
                example.line,
                code_span(first)
            );
            (coverage, row)
        })
        .collect();
    table("Examples", "| Section | Line | First line | Cases |", rows)
}

/// The cases as links to their folders, one after another.
fn links(cases: &[&Case]) -> String {
    let links: Vec<String> = cases
        .iter()
        .map(|case| format!("[{}]({UP}/conformance/{}/)", case.id, case.id))
        .collect();
    links.join(", ")
}

/// Text in a table cell: a `|` would end it.
fn cell_text(text: &str) -> String {
    text.replace('|', "\\|")
}

/// Text as a code span in a table cell, its fence longer than any run of backticks in it.
fn code_span(text: &str) -> String {
    let longest = text.split(|c| c != '`').map(str::len).max().unwrap_or(0);
    let fence = "`".repeat(longest + 1);
    format!("{fence} {} {fence}", cell_text(text))
}

#[test]
fn a_code_span_outlasts_the_backticks_in_it_and_keeps_its_cell() {
    assert_eq!(code_span("::: card"), "` ::: card `");
    assert_eq!(code_span("```compmd a|b"), "```` ```compmd a\\|b ````");
}
