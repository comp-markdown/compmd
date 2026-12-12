//! A document's frontmatter (spec §2.1, §2.2), read before the document is parsed: YAML 1.2 core without tags,
//! anchors, aliases or repeated keys, or TOML (F033), a major version this processor implements (F001), and
//! CompMD's keys under `md` (W110, W111).

use super::params::string_parts;
use super::toml;
use super::yaml::{self, Mark, YamlRefusal};
use crate::diagnostic::{Code, Diagnostic, Location};
use crate::line_index::LineIndex;
use crate::nearest::nearest;
use crate::spec_version::SpecVersion;
use serde_json::{Map, Value};

/// The version of the spec this processor implements.
const MAJOR: u64 = SpecVersion::IMPLEMENTED.major;
const MINOR: u64 = SpecVersion::IMPLEMENTED.minor;

/// The keys under `md` (spec §2.1), each with what it holds.
pub(crate) const MD_KEYS: [(&str, &str); 10] = [
    (
        "version",
        "the CompMD version: `1`, or a string with a minor version such as `\"1.1\"`",
    ),
    (
        "import",
        "component and font imports, each a `from` and the `names` and `fonts` it takes",
    ),
    (
        "export",
        "component and font exports: the `names` and `fonts` other documents may import",
    ),
    (
        "fonts",
        "fonts of the document's own, each by name with its `files` and a `fallback`",
    ),
    (
        "data",
        "data imports, each a `from` and the name `as` gives it under `md.data`",
    ),
    (
        "inputs",
        "values the reader can change, read as `md.input.<name>`",
    ),
    (
        "lang",
        "the document's language, a BCP 47 tag; `en` by default",
    ),
    (
        "dir",
        "the text direction, `ltr`, `rtl` or `auto`; by default the direction of `lang`'s script",
    ),
    (
        "tz",
        "the time zone of `md.today()`, an IANA name such as `Europe/Berlin`",
    ),
    (
        "syntax",
        "opt-in syntax the document uses, such as `[wiki-links]`",
    ),
];

/// The names of [`MD_KEYS`].
fn md_key_names() -> impl Iterator<Item = &'static str> + Clone {
    MD_KEYS.iter().map(|(name, _)| *name)
}

/// The opt-in syntax this processor knows (spec §2.3).
pub(crate) const SYNTAX_NAMES: [&str; 1] = ["wiki-links"];

/// What a frontmatter is written in (spec §2.1).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Format {
    /// YAML, between `---` lines.
    Yaml,
    /// TOML, between `+++` lines.
    Toml,
}

impl Format {
    /// The fence's line, without trailing white space.
    fn fence(self) -> &'static str {
        match self {
            Self::Yaml => "---",
            Self::Toml => "+++",
        }
    }
}

/// A frontmatter as written: its format, and its text, which starts on line 2.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct FrontmatterBlock<'t> {
    pub(crate) format: Format,
    pub(crate) text: &'t str,
}

/// The frontmatter at the start of `text`: a `---` (or `+++`) line, its text, and a closing line of the same, as the
/// fork of markdown-rs finds it.
pub(crate) fn find_frontmatter(text: &str) -> Option<FrontmatterBlock<'_>> {
    let mut lines = lines(text);
    let (_, opener) = lines.next()?;
    let format = [Format::Yaml, Format::Toml]
        .into_iter()
        .find(|format| is_fence(opener, *format))?;
    let start = lines.clone().next().map_or(text.len(), |(start, _)| start);
    let mut end = start;
    for (line_start, line) in lines {
        if is_fence(line, format) {
            return Some(FrontmatterBlock {
                format,
                text: &text[start..end.max(start)],
            });
        }
        end = line_start + line.len();
    }
    None
}

fn is_fence(line: &str, format: Format) -> bool {
    line.strip_prefix(format.fence())
        .is_some_and(|rest| rest.bytes().all(|b| b == b' ' || b == b'\t'))
}

/// Each line of `text` with the byte index where it starts, without its line ending; none for the empty line after a
/// last line ending.
fn lines(text: &str) -> impl Iterator<Item = (usize, &str)> + Clone {
    let index = LineIndex::of(text);
    let starts: Vec<usize> = (1..=index.count())
        .filter_map(|line| index.line_start(line))
        .map(|start| start.byte)
        .filter(|start| *start < text.len())
        .collect();
    let ends: Vec<usize> = starts.iter().skip(1).copied().chain([text.len()]).collect();
    starts
        .into_iter()
        .zip(ends)
        .map(|(start, end)| (start, text[start..end].trim_end_matches(['\n', '\r'])))
}

/// Reads the frontmatter, YAML or TOML, with where each key and value is; `None` when CompMD processing doesn't
/// apply (F001, F033).
pub(crate) fn read_frontmatter(
    found: FrontmatterBlock<'_>,
    diagnostics: &mut Vec<Diagnostic>,
) -> Option<yaml::Document> {
    let written = match found.format {
        Format::Yaml => "YAML 1.2 core",
        Format::Toml => "TOML",
    };
    match parse_frontmatter(found) {
        Ok(document) => checked(document, diagnostics),
        Err(YamlRefusal(mark, why)) => {
            diagnostics.push(Diagnostic::new(
                Code::F033,
                Location::new(1 + mark.line, mark.column + 1),
                format!(
                    "the frontmatter isn't {written}: {why}; the document is read as plain Markdown"
                ),
            ));
            None
        }
    }
}

/// The frontmatter `found`, parsed in its format, with where each key and value is.
pub(crate) fn parse_frontmatter(
    found: FrontmatterBlock<'_>,
) -> Result<yaml::Document, YamlRefusal> {
    match found.format {
        Format::Yaml => yaml::parse_yaml(found.text),
        Format::Toml => toml::parse_toml(found.text),
    }
}

/// A host's metadata as a frontmatter (spec §2.1): the same keys, with no place in the text, so that what is said of
/// them is at line 1.
pub(crate) fn metadata(value: &Value, diagnostics: &mut Vec<Diagnostic>) -> Option<yaml::Document> {
    checked(
        yaml::Document {
            value: value.clone(),
            ..yaml::Document::default()
        },
        diagnostics,
    )
}

/// `document`, a frontmatter or a host's metadata, when CompMD processing applies to it (F001), with the warnings
/// on its `md` keys (W110, W111). A key or value with no place is at line 1.
fn checked(document: yaml::Document, diagnostics: &mut Vec<Diagnostic>) -> Option<yaml::Document> {
    let place = |marks: &std::collections::HashMap<String, Mark>, pointer: &str| {
        marks.get(pointer).map_or(Location::new(1, 1), |mark| {
            Location::new(1 + mark.line, mark.column + 1)
        })
    };
    let settings = document
        .value
        .get("md")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let version = settings.get("version");
    let Some((MAJOR, minor)) = version.map_or(Some((MAJOR, MINOR)), parse_version) else {
        let written = version.map_or_else(String::new, Value::to_string);
        diagnostics.push(Diagnostic::new(
            Code::F001,
            Location::new(1, 1),
            format!("unsupported version {written}: this processor implements CompMD {MAJOR}; the document is read as plain Markdown"),
        ));
        return None;
    };
    if minor > MINOR {
        diagnostics.push(Diagnostic::new(
            Code::W110,
            place(&document.values, "/md/version"),
            format!("the document declares version {MAJOR}.{minor}; this processor implements {MAJOR}.{MINOR}"),
        ));
    }
    for key in settings
        .keys()
        .filter(|key| !md_key_names().any(|known| known == key.as_str()))
    {
        let hint = nearest(key, md_key_names())
            .map_or_else(String::new, |known| format!("; did you mean `{known}`?"));
        diagnostics.push(Diagnostic::new(
            Code::W111,
            place(&document.keys, &format!("/md/{key}")),
            format!("unknown key `md.{key}`, ignored{hint}"),
        ));
    }
    if let Some(Value::Array(names)) = settings.get("syntax") {
        for (i, name) in names.iter().enumerate() {
            if !name
                .as_str()
                .is_some_and(|name| SYNTAX_NAMES.contains(&name))
            {
                diagnostics.push(Diagnostic::new(
                    Code::W111,
                    place(&document.values, &format!("/md/syntax/{i}")),
                    format!("unknown syntax {name} in `md.syntax`, ignored; known: `wiki-links`"),
                ));
            }
        }
    }
    Some(document)
}

/// The frontmatter as the tree writes it (spec §12.2): a mapping, each data import's `from` as parts.
pub(crate) fn tree_value(document: &yaml::Document) -> Value {
    let mut value = match &document.value {
        Value::Object(entries) => Value::Object(entries.clone()),
        _ => Value::Object(Map::new()),
    };
    if let Some(Value::Array(entries)) = value.pointer_mut("/md/data") {
        for entry in entries {
            if let Some(from) = entry.get("from").and_then(Value::as_str) {
                let parts = serde_json::to_value(string_parts(from)).expect("parts serialize");
                entry["from"] = parts;
            }
        }
    }
    value
}

/// `md.version`: `1`, `1.2` or `"1.2"`, as its major and minor version.
fn parse_version(value: &Value) -> Option<(u64, u64)> {
    let text = match value {
        Value::Number(number) => number.to_string(),
        Value::String(text) => text.clone(),
        _ => return None,
    };
    let (major, minor) = text.split_once('.').unwrap_or((&text, "0"));
    Some((major.parse().ok()?, minor.parse().ok()?))
}

/// Whether settings (a frontmatter, or a host's metadata) opt in to wiki links (spec §2.3).
pub(crate) fn wiki_links(settings: &Value) -> bool {
    settings
        .pointer("/md/syntax")
        .and_then(Value::as_array)
        .is_some_and(|names| names.iter().any(|name| name == "wiki-links"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn read_all(yaml: &str) -> (Option<Value>, Vec<(Code, Location)>) {
        read_as(Format::Yaml, yaml)
    }

    fn read_as(format: Format, text: &str) -> (Option<Value>, Vec<(Code, Location)>) {
        let mut diagnostics = Vec::new();
        let parsed = read_frontmatter(FrontmatterBlock { format, text }, &mut diagnostics)
            .map(|document| tree_value(&document));
        let found = diagnostics
            .iter()
            .map(|d| (d.code, d.range.start))
            .collect();
        (parsed, found)
    }

    #[test]
    fn finds_frontmatter_between_fences() {
        let yaml = |text| {
            Some(FrontmatterBlock {
                format: Format::Yaml,
                text,
            })
        };
        assert_eq!(
            find_frontmatter("---\na: 1\nb: 2\n---\ntext"),
            yaml("a: 1\nb: 2")
        );
        assert_eq!(find_frontmatter("--- \t\r\na: 1\r\n---  "), yaml("a: 1"));
        assert_eq!(find_frontmatter("---\n---\n"), yaml(""));
        assert_eq!(find_frontmatter("---\na: 1"), None);
        assert_eq!(find_frontmatter("----\n---"), None);
        assert_eq!(find_frontmatter(" ---\n---"), None);
        assert_eq!(find_frontmatter(""), None);
    }

    #[test]
    fn finds_toml_between_plus_fences() {
        let toml = |text| {
            Some(FrontmatterBlock {
                format: Format::Toml,
                text,
            })
        };
        assert_eq!(find_frontmatter("+++\na = 1\n+++\ntext"), toml("a = 1"));
        assert_eq!(find_frontmatter("+++\na = 1\n---\n+++"), toml("a = 1\n---"));
        assert_eq!(find_frontmatter("+++\na = 1"), None);
        assert_eq!(find_frontmatter("---\na: 1\n+++"), None);
    }

    #[test]
    fn toml_reads_as_yaml_does() {
        assert_eq!(
            read_as(
                Format::Toml,
                "[md]\nversion = 1\nsyntax = [\"wiki-links\", \"tables\"]"
            ),
            (
                Some(json!({ "md": { "version": 1, "syntax": ["wiki-links", "tables"] } })),
                vec![(Code::W111, Location::new(4, 25))]
            )
        );
        assert_eq!(
            read_as(Format::Toml, "a = 1\na = 2"),
            (None, vec![(Code::F033, Location::new(3, 1))])
        );
    }

    #[test]
    fn version_1_and_later_minors() {
        assert_eq!(
            read_all("md:\n  version: 1"),
            (Some(json!({ "md": { "version": 1 } })), Vec::new())
        );
        assert_eq!(read_all("title: x").1, []);
        assert_eq!(
            read_all("md:\n  version: \"1.2\"").1,
            [(Code::W110, Location::new(3, 12))]
        );
    }

    #[test]
    fn other_majors_make_the_document_plain() {
        for version in ["2", "\"x\"", "[1]", "\"1.x\""] {
            assert_eq!(
                read_all(&format!("md:\n  version: {version}")),
                (None, vec![(Code::F001, Location::new(1, 1))]),
                "{version}"
            );
        }
    }

    #[test]
    fn refused_yaml_makes_the_document_plain() {
        assert_eq!(
            read_all("a: !!str 1"),
            (None, vec![(Code::F033, Location::new(2, 4))])
        );
    }

    #[test]
    fn unknown_keys_and_syntax_are_w111() {
        assert_eq!(
            read_all("md:\n  input: {}\n  syntax: [wiki-links, tables]").1,
            [
                (Code::W111, Location::new(3, 3)),
                (Code::W111, Location::new(4, 24))
            ]
        );
    }

    #[test]
    fn data_imports_split_from_into_parts() {
        let (parsed, _) =
            read_all("md:\n  data:\n    - from: ./a-{{md.input.year}}.csv\n    - name: x");
        assert_eq!(
            parsed.unwrap()["md"]["data"],
            json!([
                { "from": [
                    { "type": "text", "value": "./a-" },
                    { "type": "interpolation", "path": "md.input.year", "block": false },
                    { "type": "text", "value": ".csv" },
                ] },
                { "name": "x" },
            ])
        );
    }

    #[test]
    fn frontmatter_that_is_not_a_mapping_has_no_keys() {
        assert_eq!(read_all("just text").0, Some(json!({})));
    }

    #[test]
    fn wiki_links_are_opted_in_by_md_syntax() {
        assert!(wiki_links(&json!({ "md": { "syntax": ["wiki-links"] } })));
        assert!(!wiki_links(&json!({ "md": { "syntax": "wiki-links" } })));
        assert!(!wiki_links(&json!({})));
    }
}
