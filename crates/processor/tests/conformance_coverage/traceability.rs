//! The traceability matrix: for each section, diagnostic code and example of the spec, the cases that cover it. Its
//! tables are CSV files beside the cases (`conformance/traceability-<table>.csv`), and the CompMD document
//! `conformance/traceability.comp.md` reads them: its summary is worked out from their rows, each is drawn with the
//! `data-table` pack, and the sections by area are a heatmap from `conformance/traceability.csv` (the heatmap module).

use std::fmt::Write as _;

use crate::case_index::Case;
use crate::coverage::{CODES_ELSEWHERE, SECTIONS_WITHOUT_CASES, reason};
use crate::csv_text::csv;
use crate::spec_text::{catalog_codes, examples_of, sections_of};

/// One table of the matrix: a row per section, code or example, its last two fields its status and its cases.
pub(crate) struct MatrixTable {
    /// Its data's name in the document, `md.data.<name>`, and in its file's, `traceability-<name>.csv`.
    name: &'static str,
    heading: &'static str,
    about: &'static str,
    /// Each field's name and its type in the document's `schema`.
    fields: &'static [(&'static str, &'static str)],
    rows: Vec<MatrixRow>,
}

struct MatrixRow {
    coverage: Coverage,
    fields: Vec<String>,
}

/// How a row's subject is covered: its `status` field.
#[derive(Clone, Copy, PartialEq)]
enum Coverage {
    Cases,
    LeftOut,
    Missing,
}

impl Coverage {
    const ALL: [Self; 3] = [Self::Cases, Self::LeftOut, Self::Missing];

    fn status(self) -> &'static str {
        match self {
            Self::Cases => "cases",
            Self::LeftOut => "left out",
            Self::Missing => "none",
        }
    }

    /// The words after its count in the summary.
    fn summary(self) -> &'static str {
        match self {
            Self::Cases => "with cases",
            Self::LeftOut => "left out on purpose",
            Self::Missing => "without",
        }
    }
}

impl MatrixTable {
    /// Its file's name in `conformance/`.
    pub(crate) fn file_name(&self) -> String {
        format!("traceability-{}.csv", self.name)
    }

    pub(crate) fn csv(&self) -> String {
        let header: Vec<&str> = self.fields.iter().map(|(name, _)| *name).collect();
        let rows: Vec<Vec<String>> = self.rows.iter().map(|row| row.fields.clone()).collect();
        csv(&header, &rows)
    }

    /// Its line of the summary: how many rows it has, and how many of each status, worked out from its data, the
    /// numbers of now as the fallbacks.
    fn summary(&self) -> String {
        let rows = format!("md.data.{}", self.name);
        let mut line = format!(
            "{}: :value[{}]{{of=(string(size({rows})))}}",
            self.heading,
            self.rows.len()
        );
        for coverage in Coverage::ALL {
            let count = self
                .rows
                .iter()
                .filter(|row| row.coverage == coverage)
                .count();
            let _ = write!(
                line,
                ", :value[{count}]{{of=(string(size({rows}.filter(r, r.status == \"{}\"))))}} {}",
                coverage.status(),
                coverage.summary()
            );
        }
        line.push('.');
        line
    }

    fn data_entry(&self) -> String {
        let schema: Vec<String> = self
            .fields
            .iter()
            .map(|(name, kind)| format!("{name}: {kind}"))
            .collect();
        format!(
            "    - from: ./{}\n      as: {}\n      schema: {{{}}}\n",
            self.file_name(),
            self.name,
            schema.join(", ")
        )
    }

    fn section(&self) -> String {
        format!(
            "## {}\n\n{}\n\n::: data-table {{rows=(md.data.{name})}}\nThe {name} and their cases are in [{file}]({file}).\n::: /data-table\n\n",
            self.heading,
            self.about,
            name = self.name,
            file = self.file_name()
        )
    }
}

/// The matrix's tables for `spec` and `cases`: the sections, the diagnostic codes and the examples.
pub(crate) fn tables(spec: &str, cases: &[Case]) -> [MatrixTable; 3] {
    [
        section_table(spec, cases),
        code_table(spec, cases),
        example_table(spec, cases),
    ]
}

/// The matrix's document, which reads `tables` and the heatmap's cells from their files beside it.
pub(crate) fn matrix(tables: &[MatrixTable]) -> String {
    let mut out = String::from(
        "---\nmd:\n  version: 1\n  import:\n    - from: \"@comp-markdown/chart@0\"\n      names: [chart]\n    - from: \"@comp-markdown/data-table@0\"\n      names: [data-table]\n  data:\n    - from: ./traceability.csv\n      as: cells\n      schema: {section: string, area: string, cases: number}\n",
    );
    for table in tables {
        out.push_str(&table.data_entry());
    }
    out.push_str("---\n\n# Conformance traceability\n\n");
    let _ = writeln!(
        out,
        "Which cases of the [conformance set](README.md) cover each section, diagnostic code and example of \
         [the spec](../spec/compmd-spec-v1.md): a case names its sections in `case.json`'s `sections`, expects its \
         codes in its diagnostics, and holds an example's text in its files (spec §13.2). Its data, `traceability.csv` \
         and the `traceability-*.csv` files beside it, and this page are written by `cargo make traceability`; the \
         coverage test fails while any is out of date, and on any subject without cases.\n"
    );
    for table in tables {
        let _ = writeln!(out, "{}\n", table.summary());
    }
    out.push_str(
        "## Sections by area\n\nEach cell is the number of cases of an area (a folder of the set) that name the \
         section, not counting its subsections.\n\n:: chart[The cases of each area that name each section, in \
         traceability.csv] {type=heatmap rows=(md.data.cells) x=area y=section value=cases xlabel=Area \
         ylabel=Section height=90rem}\n\n",
    );
    for table in tables {
        out.push_str(&table.section());
    }
    out.truncate(out.trim_end().len());
    out.push('\n');
    out
}

/// A subject's status and cases: the cases that cover it, else why it has none.
fn covered_by(covering: &[&Case], left_out: Option<&str>) -> (Coverage, String) {
    if !covering.is_empty() {
        (Coverage::Cases, ids(covering))
    } else if let Some(why) = left_out {
        (Coverage::LeftOut, why.to_owned())
    } else {
        (Coverage::Missing, String::new())
    }
}

fn section_table(spec: &str, cases: &[Case]) -> MatrixTable {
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
            let (coverage, cell) = if own.is_empty() && below > 0 {
                (
                    Coverage::Cases,
                    format!(
                        "through its subsections, {below} {}",
                        if below == 1 { "case" } else { "cases" }
                    ),
                )
            } else {
                covered_by(&own, reason(&SECTIONS_WITHOUT_CASES, &section.number))
            };
            MatrixRow {
                coverage,
                fields: vec![
                    section.number,
                    section.title,
                    coverage.status().to_owned(),
                    cell,
                ],
            }
        })
        .collect();
    MatrixTable {
        name: "sections",
        heading: "Sections",
        about: "Each section's cases: those that name it in `case.json`'s `sections`.",
        fields: &[
            ("section", "string"),
            ("title", "string"),
            ("status", "string"),
            ("cases", "string"),
        ],
        rows,
    }
}

fn code_table(spec: &str, cases: &[Case]) -> MatrixTable {
    let rows = catalog_codes(spec)
        .into_iter()
        .map(|code| {
            let expecting: Vec<&Case> = cases
                .iter()
                .filter(|case| case.codes.contains(&code))
                .collect();
            let (coverage, cell) = covered_by(&expecting, reason(&CODES_ELSEWHERE, &code));
            MatrixRow {
                coverage,
                fields: vec![code, coverage.status().to_owned(), cell],
            }
        })
        .collect();
    MatrixTable {
        name: "codes",
        heading: "Diagnostic codes",
        about: "Each code of the catalog (spec §10.2) and the cases that expect it.",
        fields: &[
            ("code", "string"),
            ("status", "string"),
            ("cases", "string"),
        ],
        rows,
    }
}

fn example_table(spec: &str, cases: &[Case]) -> MatrixTable {
    let rows = examples_of(spec)
        .into_iter()
        .map(|example| {
            let holding: Vec<&Case> = cases.iter().filter(|case| case.holds(&example)).collect();
            let (coverage, cell) = covered_by(&holding, None);
            let first = example.text.lines().next().unwrap_or_default().to_owned();
            MatrixRow {
                coverage,
                fields: vec![
                    example.section,
                    example.line.to_string(),
                    first,
                    coverage.status().to_owned(),
                    cell,
                ],
            }
        })
        .collect();
    MatrixTable {
        name: "examples",
        heading: "Examples",
        about: "Each `md` and `yaml` block of the spec, by its section, its line and its first line, and the cases \
                that hold it.",
        fields: &[
            ("section", "string"),
            ("line", "number"),
            ("example", "string"),
            ("status", "string"),
            ("cases", "string"),
        ],
        rows,
    }
}

/// The cases' ids, one after another.
fn ids(cases: &[&Case]) -> String {
    let ids: Vec<&str> = cases.iter().map(|case| case.id.as_str()).collect();
    ids.join(", ")
}
