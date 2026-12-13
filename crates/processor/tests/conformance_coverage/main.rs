//! What the conformance set covers (spec §13.2): every diagnostic code of the catalog (§10.2) has a case that expects
//! it, every section has a case naming it in `case.json`'s `sections`, and every example of the spec (each `md` and
//! `yaml` block) is held, verbatim, by a case's files. The test reports what isn't covered, and fails while anything is;
//! the traceability matrix shows, for each of them, the cases that cover it.

#[path = "../common.rs"]
mod common;

mod case_index;
mod coverage;
mod csv_text;
mod excluded_sections;
mod heatmap;
mod spec_text;
mod traceability;

use std::fs;

use common::conformance;
use coverage::{CODES_ELSEWHERE, gaps};
use excluded_sections::excluded_sections;

/// The spec's text.
fn spec() -> String {
    fs::read_to_string(conformance().join("../spec/compmd-spec-v1.md")).expect("the spec")
}

/// The traceability matrix's files, by their names in `conformance/`, as the spec and the cases make them now.
fn traceability_files() -> Vec<(String, String)> {
    let (spec, cases) = (spec(), case_index::cases());
    let tables = traceability::tables(&spec, &cases, &excluded_sections());
    let mut files = vec![
        (
            "traceability.comp.md".to_owned(),
            traceability::matrix(&tables),
        ),
        ("traceability.csv".to_owned(), heatmap::cells(&spec, &cases)),
    ];
    files.extend(tables.iter().map(|table| (table.file_name(), table.csv())));
    files
}

#[test]
fn the_traceability_matrix_is_up_to_date() {
    for (name, text) in traceability_files() {
        let written = fs::read_to_string(conformance().join(&name)).unwrap_or_default();
        assert!(
            written == text,
            "conformance/{name} is out of date: run cargo make traceability"
        );
    }
}

#[test]
fn every_code_section_and_example_has_a_case() {
    let excluded = excluded_sections();
    let gaps = gaps(&spec(), &case_index::cases(), &excluded);
    for (code, why) in CODES_ELSEWHERE {
        println!("{code}: no case here, {why}");
    }
    for entry in &excluded {
        println!(
            "section {}: no case, {}: {}",
            entry.number,
            entry.reason.name(),
            entry.explanation
        );
    }
    assert!(
        gaps.is_empty(),
        "{} not covered:\n{}",
        gaps.len(),
        gaps.join("\n")
    );
}

/// Writes the traceability matrix, `conformance/traceability.comp.md`, and its data, `conformance/traceability.csv`
/// and `conformance/traceability-<table>.csv`. Run by `cargo make traceability`.
#[test]
#[ignore = "writes files: cargo make traceability runs it"]
fn write_traceability_matrix() {
    for (name, text) in traceability_files() {
        fs::write(conformance().join(&name), text).expect("written");
        println!("conformance/{name}: written");
    }
}
