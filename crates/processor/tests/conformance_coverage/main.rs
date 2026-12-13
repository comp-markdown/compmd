//! What the conformance set covers (spec §13.2): every diagnostic code of the catalog (§10.2) has a case that expects
//! it, every section has a case naming it in `case.json`'s `sections`, and every example of the spec (each `md` and
//! `yaml` block) is held, verbatim, by a case's files. The test reports what isn't covered, and fails while anything is;
//! the traceability matrix shows, for each of them, the cases that cover it.

#[path = "../common.rs"]
mod common;

mod case_index;
mod coverage;
mod spec_text;
mod traceability;

use std::fs;

use common::conformance;
use coverage::{CODES_ELSEWHERE, SECTIONS_WITHOUT_CASES, gaps};

/// The spec's text.
fn spec() -> String {
    fs::read_to_string(conformance().join("../spec/compmd-spec-v1.md")).expect("the spec")
}

#[test]
fn every_code_section_and_example_has_a_case() {
    let gaps = gaps(&spec(), &case_index::cases());
    for (code, why) in CODES_ELSEWHERE {
        println!("{code}: no case here, {why}");
    }
    for (section, why) in SECTIONS_WITHOUT_CASES {
        println!("section {section}: no case, {why}");
    }
    assert!(
        gaps.is_empty(),
        "{} not covered:\n{}",
        gaps.len(),
        gaps.join("\n")
    );
}

/// Writes the traceability matrix to the workspace's `target/conformance-traceability.md`. Run by
/// `cargo make traceability`.
#[test]
#[ignore = "writes a file: cargo make traceability runs it"]
fn write_traceability_matrix() {
    let path = conformance().join("../target/conformance-traceability.md");
    fs::write(&path, traceability::matrix(&spec(), &case_index::cases())).expect("written");
    println!("{}", path.canonicalize().unwrap_or(path).display());
}
