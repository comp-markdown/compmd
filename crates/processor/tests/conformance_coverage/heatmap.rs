//! The heatmap's cells, `conformance/traceability.json`: for each section of the spec and each area of the set (its
//! top folder), how many of the area's cases name the section. Every pair is a cell, a count of `0` too, in the spec's
//! order and the areas' order, since the chart lays out its rows and columns in the order the cells come.

use serde_json::{Value, json};

use crate::case_index::Case;
use crate::spec_text::sections_of;

/// The cells as JSON, one array of `{section, area, cases}`, a line each.
pub(crate) fn cells(spec: &str, cases: &[Case]) -> String {
    let mut areas: Vec<&str> = cases.iter().map(area_of).collect();
    areas.dedup();
    let cells: Vec<String> = sections_of(spec)
        .iter()
        .flat_map(|section| {
            let label = format!("§{}", section.number);
            areas
                .iter()
                .map(|area| {
                    let count = cases
                        .iter()
                        .filter(|case| {
                            area_of(case) == *area && case.sections.contains(&section.number)
                        })
                        .count();
                    cell(&label, area, count)
                })
                .collect::<Vec<_>>()
        })
        .map(|cell| cell.to_string())
        .collect();
    format!("[\n  {}\n]\n", cells.join(",\n  "))
}

fn cell(section: &str, area: &str, count: usize) -> Value {
    json!({ "section": section, "area": area, "cases": count })
}

/// A case's area, the folder of the set it is in: `containers` for `containers/basic`.
fn area_of(case: &Case) -> &str {
    case.id.split('/').next().unwrap_or(&case.id)
}
