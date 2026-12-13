//! The heatmap's cells, `conformance/traceability.csv`: for each section of the spec and each area of the set (its
//! top folder), how many of the area's cases name the section. Every pair is a row, a count of `0` too, in the spec's
//! order and the areas' order, since the chart lays out its rows and columns in the order the cells come.

use std::fmt::Write as _;

use crate::case_index::Case;
use crate::spec_text::sections_of;

/// The cells as CSV, with the header `section,area,cases`. Sections (`§4.1`) and areas (folder names) hold no comma
/// or quote, so no field is quoted.
pub(crate) fn cells(spec: &str, cases: &[Case]) -> String {
    let mut areas: Vec<&str> = cases.iter().map(area_of).collect();
    areas.dedup();
    let mut csv = String::from("section,area,cases\n");
    for section in sections_of(spec) {
        for area in &areas {
            let count = cases
                .iter()
                .filter(|case| area_of(case) == *area && case.sections.contains(&section.number))
                .count();
            let _ = writeln!(csv, "§{},{area},{count}", section.number);
        }
    }
    csv
}

/// A case's area, the folder of the set it is in: `containers` for `containers/basic`.
fn area_of(case: &Case) -> &str {
    case.id.split('/').next().unwrap_or(&case.id)
}
