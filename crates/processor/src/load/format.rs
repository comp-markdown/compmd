//! The formats of data files (spec §8.6), chosen by extension or by `Content-Type`: YAML and JSON as their natural
//! value, CSV and TSV as a list of records keyed by the header row, and a CompMD document as its author's
//! frontmatter keys.

use super::{Failure, Violation};
use crate::diagnostic::Location;
use crate::line_index::LineIndex;
use crate::parse::{ParseOptions, parse, yaml};
use csv::ReaderBuilder;
use serde_json::{Map, Value};
use std::collections::HashSet;

/// A data format.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Format {
    Json,
    Yaml,
    /// CSV with this delimiter.
    Delimited(u8),
    /// A CompMD document, whose frontmatter is the data.
    Compmd,
}

/// A source's data, with where each of its records is when the format tells, and the records already dropped.
#[derive(Debug, Default)]
pub(super) struct SourceRecords {
    pub(super) value: Value,
    /// The file, and where each record of a list starts in it.
    pub(super) records: Option<(String, Vec<Location>)>,
    /// Records that couldn't be read (F027).
    pub(super) dropped: Vec<Violation>,
    /// Whether its values are text to be read by the schema, as CSV cells are.
    pub(super) text: bool,
}

impl SourceRecords {
    /// Data given as a value, with no file behind it.
    pub(super) fn value(value: Value) -> Self {
        Self {
            value,
            ..Self::default()
        }
    }
}

impl Format {
    /// The format of a file by its extension; `delimiter` is a CSV import's own.
    pub(super) fn of_path(path: &str, delimiter: Option<u8>) -> Option<Self> {
        if path.ends_with(".comp.md") {
            return Some(Self::Compmd);
        }
        match path.rsplit_once('.')?.1 {
            "json" => Some(Self::Json),
            "yaml" | "yml" => Some(Self::Yaml),
            "csv" => Some(Self::Delimited(delimiter.unwrap_or(b','))),
            "tsv" => Some(Self::Delimited(delimiter.unwrap_or(b'\t'))),
            _ => None,
        }
    }

    /// The format of a fetched body by its `Content-Type`.
    pub(super) fn of_content_type(content_type: &str) -> Option<Self> {
        let media = content_type.split(';').next()?.trim().to_ascii_lowercase();
        match media.as_str() {
            "application/json" => Some(Self::Json),
            "application/yaml" | "application/x-yaml" | "text/yaml" => Some(Self::Yaml),
            "text/csv" => Some(Self::Delimited(b',')),
            "text/tab-separated-values" => Some(Self::Delimited(b'\t')),
            "text/markdown" => Some(Self::Compmd),
            _ if media.ends_with("+json") => Some(Self::Json),
            _ => None,
        }
    }

    /// Reads `text`, the file `name`.
    pub(super) fn parse(self, name: &str, text: &str) -> Result<SourceRecords, Failure> {
        match self {
            Self::Json => serde_json::from_str(text)
                .map(SourceRecords::value)
                .map_err(|error| {
                    let at = Location::new(error.line(), error.column());
                    Failure::inside(format!("`{name}` isn't JSON: {error}"), name, at)
                }),
            Self::Yaml => {
                let document = yaml::parse(text).map_err(|yaml::YamlRefusal(mark, why)| {
                    let at = Location::new(mark.line, mark.column + 1);
                    Failure::inside(format!("`{name}` isn't YAML 1.2 core: {why}"), name, at)
                })?;
                let count = document.value.as_array().map_or(0, Vec::len);
                // A record is at its line, as a CSV record is: the parser marks a block mapping at its first `:`.
                let records = (0..count)
                    .map(|index| {
                        let line = document
                            .values
                            .get(&format!("/{index}"))
                            .map_or(1, |mark| mark.line);
                        Location::new(line, 1)
                    })
                    .collect();
                Ok(SourceRecords {
                    value: document.value,
                    records: Some((name.to_string(), records)),
                    ..SourceRecords::default()
                })
            }
            Self::Delimited(delimiter) => table(name, text, delimiter),
            Self::Compmd => {
                let parsed = parse(text, &ParseOptions::default());
                Ok(SourceRecords::value(Value::Object(parsed.settings.doc)))
            }
        }
    }
}

/// CSV (RFC 4180) as a list of records keyed by the header row, every value a string. No header, or one with an
/// empty or repeated name, is F026; a record with more or fewer cells than the header is dropped (F027).
fn table(name: &str, text: &str, delimiter: u8) -> Result<SourceRecords, Failure> {
    let at = |line: usize| Some((name.to_string(), Location::new(line, 1)));
    let mut reader = ReaderBuilder::new()
        .delimiter(delimiter)
        .flexible(true)
        .from_reader(text.as_bytes());
    // Text in memory reads without errors: the reader fails only on invalid UTF-8, which a `&str` can't hold.
    let header = reader.headers().cloned().unwrap_or_default();
    let mut seen = HashSet::new();
    let bad = header
        .iter()
        .find(|cell| cell.is_empty() || !seen.insert(*cell));
    if header.is_empty() || bad.is_some() {
        let why = match bad {
            Some("") | None => "an empty name".to_string(),
            Some(name) => format!("`{name}` twice"),
        };
        return Err(Failure::inside(
            format!("the header of `{name}` has {why}"),
            name,
            Location::new(1, 1),
        ));
    }
    let mut parsed = SourceRecords {
        text: true,
        ..SourceRecords::default()
    };
    let mut records = Vec::new();
    let mut lines = Vec::new();
    let index = LineIndex::of(text);
    for record in reader.records().flatten() {
        let line = record
            .position()
            .and_then(|position| usize::try_from(position.byte()).ok())
            .map_or(1, |byte| line_at(text, &index, byte));
        if record.len() != header.len() {
            parsed.dropped.push(Violation {
                message: format!(
                    "this record has {} cells and the header {}; it is dropped",
                    record.len(),
                    header.len()
                ),
                at: at(line),
            });
            continue;
        }
        let fields: Map<String, Value> = header
            .iter()
            .zip(&record)
            .map(|(key, cell)| (key.to_string(), Value::String(cell.to_string())))
            .collect();
        records.push(Value::Object(fields));
        lines.extend(at(line).map(|(_, at)| at));
    }
    parsed.value = Value::Array(records);
    parsed.records = Some((name.to_string(), lines));
    Ok(parsed)
}

/// The line, from 1, of the record the `csv` crate places at `byte`, with `lines` the file's line index, made once for
/// all its records. The crate's own line count falls behind after a blank line or a CRLF, and it places a record at the
/// line ending before it, so the line is that of the record's first byte after line endings.
fn line_at(text: &str, lines: &LineIndex, byte: usize) -> usize {
    let rest = text.get(byte..).unwrap_or_default();
    let start = byte + (rest.len() - rest.trim_start_matches(['\r', '\n']).len());
    lines.line_of_byte(start)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn formats_come_from_extensions_and_content_types() {
        assert_eq!(Format::of_path("a.comp.md", None), Some(Format::Compmd));
        assert_eq!(
            Format::of_path("a.tsv", None),
            Some(Format::Delimited(b'\t'))
        );
        assert_eq!(
            Format::of_path("a.csv", Some(b';')),
            Some(Format::Delimited(b';'))
        );
        assert_eq!(Format::of_path("a.yml", None), Some(Format::Yaml));
        assert_eq!(Format::of_path("a.txt", None), None);
        assert_eq!(Format::of_path("noext", None), None);
        assert_eq!(
            Format::of_content_type("application/json; charset=utf-8"),
            Some(Format::Json)
        );
        assert_eq!(
            Format::of_content_type("application/geo+json"),
            Some(Format::Json)
        );
        assert_eq!(Format::of_content_type("text/yaml"), Some(Format::Yaml));
        assert_eq!(
            Format::of_content_type("text/csv"),
            Some(Format::Delimited(b','))
        );
        assert_eq!(
            Format::of_content_type("text/tab-separated-values"),
            Some(Format::Delimited(b'\t'))
        );
        assert_eq!(
            Format::of_content_type("text/markdown"),
            Some(Format::Compmd)
        );
        assert_eq!(Format::of_content_type("text/html"), None);
    }

    #[test]
    fn broken_files_say_where() {
        let json = Format::Json
            .parse("a.json", "{\n  \"a\": }")
            .expect_err("an error");
        assert_eq!(json.inside.map(|(_, at)| at.line), Some(2));
        let yaml = Format::Yaml
            .parse("a.yaml", "a: &x 1\n")
            .expect_err("an error");
        assert_eq!(yaml.inside.map(|(_, at)| at), Some(Location::new(1, 4)));
    }

    #[test]
    fn yaml_records_keep_their_lines_and_documents_give_their_frontmatter() {
        let parsed = Format::Yaml
            .parse("t.yaml", "- a: 1\n- a: 2\n")
            .expect("YAML");
        assert_eq!(
            parsed.records.map(|(_, lines)| lines),
            Some(vec![Location::new(1, 1), Location::new(2, 1)])
        );
        let site = Format::Compmd
            .parse(
                "s.comp.md",
                "---\ntitle: Site\nmd:\n  version: 1\n---\nText.\n",
            )
            .expect("a document");
        assert_eq!(site.value, json!({ "title": "Site" }));
    }

    #[test]
    fn headers_need_names_once() {
        assert!(Format::Delimited(b',').parse("a.csv", "").is_err());
        assert!(Format::Delimited(b',').parse("a.csv", "a,\n1,2\n").is_err());
        let twice = Format::Delimited(b',')
            .parse("a.csv", "a,a\n")
            .expect_err("an error");
        assert!(twice.message.contains("`a` twice"));
        let short = Format::Delimited(b',')
            .parse("a.csv", "a,b\n1\n2,3\n")
            .expect("CSV");
        assert_eq!(short.value, json!([{ "a": "2", "b": "3" }]));
        assert_eq!(short.dropped.len(), 1);
    }

    #[test]
    fn csv_quotes_hold_delimiters_quotes_and_line_breaks() {
        let parsed = Format::Delimited(b',')
            .parse(
                "t.csv",
                "\u{feff}name,note\nAna,\"says \"\"hi\"\", twice\"\nKenji,\"two\nlines\"\nLi;x,last\n",
            )
            .expect("CSV");
        assert_eq!(
            parsed.value,
            json!([
                { "name": "Ana", "note": "says \"hi\", twice" },
                { "name": "Kenji", "note": "two\nlines" },
                { "name": "Li;x", "note": "last" },
            ])
        );
        let lines: Vec<usize> = parsed
            .records
            .map(|(_, lines)| lines.iter().map(|at| at.line).collect())
            .unwrap_or_default();
        assert_eq!(lines, [2, 3, 5]);
        let gaps = Format::Delimited(b',')
            .parse("t.csv", "a\r\n1\r\n\r\n2\n")
            .expect("CSV");
        assert_eq!(gaps.value, json!([{ "a": "1" }, { "a": "2" }]));
        let lines: Vec<usize> = gaps
            .records
            .map(|(_, lines)| lines.iter().map(|at| at.line).collect())
            .unwrap_or_default();
        assert_eq!(lines, [2, 4]);
        let text = "a\n\n\nb";
        assert_eq!(line_at(text, &LineIndex::of(text), 1), 4);
    }

    #[test]
    fn a_long_csvs_records_are_on_their_lines_and_read_in_one_pass() {
        let rows: Vec<String> = (0..100_000).map(|n| n.to_string()).collect();
        let text = format!("n\r\n{}\r\n", rows.join("\r\n"));
        let started = std::time::Instant::now();
        let parsed = Format::Delimited(b',')
            .parse("rows.csv", &text)
            .expect("CSV");
        assert!(
            started.elapsed().as_secs() < 5,
            "reading each record's line from the file's start is quadratic"
        );
        let lines: Vec<usize> = parsed
            .records
            .map(|(_, lines)| lines.iter().map(|at| at.line).collect())
            .unwrap_or_default();
        assert_eq!(
            (lines.len(), lines[0], lines[99_999]),
            (100_000, 2, 100_001)
        );
    }
}
