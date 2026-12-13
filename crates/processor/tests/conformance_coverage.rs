//! What the conformance set covers (spec §13.2): every diagnostic code of the catalog (§10.2) has a case that expects
//! it, every section has a case naming it in `case.json`'s `sections`, and every example of the spec (each `md` and
//! `yaml` block) is held, verbatim, by a case's files. The test reports what isn't covered, and fails while anything is.

mod common;

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

use common::{conformance, files_of, read_json};
use serde_json::Value;

/// The codes no case of this set expects, each with why: the renderer reports them.
const CODES_ELSEWHERE: [(&str, &str); 1] = [(
    "W133",
    "the renderer's, tested by @compmd/render's own tests",
)];

/// The sections no case covers, each with why: none of them states what a processor does with a document.
const SECTIONS_WITHOUT_CASES: [(&str, &str); 11] = [
    ("1", "the conventions and the terms"),
    ("1.1", "the terms"),
    ("3.3", "informative"),
    ("9.5", "informative"),
    (
        "10.2",
        "the catalog, each code covered by its own case above",
    ),
    (
        "12.4",
        "every expected tree, checked against the schema by the runner",
    ),
    ("13", "the conformance set itself"),
    ("13.1", "the classes and features that cases require"),
    ("13.2", "the case format every case follows"),
    (
        "14",
        "what a plain Markdown renderer shows, not a processor",
    ),
    ("17", "the open issues"),
];

/// The spec's text.
fn spec() -> String {
    fs::read_to_string(conformance().join("../spec/compmd-spec-v1.md")).expect("the spec")
}

/// The spec's numbered sections, `4` and `4.1`, from their headings.
fn sections_of(spec: &str) -> Vec<String> {
    spec.lines()
        .filter_map(|line| {
            let heading = line.trim_start_matches('#');
            let level = line.len() - heading.len();
            if !(2..=4).contains(&level) {
                return None;
            }
            let number = heading.split_whitespace().next()?;
            let number = number.trim_end_matches('.');
            number
                .chars()
                .next()
                .filter(char::is_ascii_digit)
                .map(|_| number.to_owned())
        })
        .collect()
}

/// The codes of the catalog (§10.2): each table row that starts with one.
fn catalog_codes(spec: &str) -> Vec<String> {
    spec.lines()
        .filter_map(|line| {
            let code = line.strip_prefix("| ")?.split_whitespace().next()?;
            let is_code = code.len() == 4
                && (code.starts_with('F') || code.starts_with('W'))
                && code[1..].chars().all(|c| c.is_ascii_digit());
            is_code.then(|| code.to_owned())
        })
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}

/// An example of the spec: a fenced `md` or `yaml` block, with its section and line.
struct Example {
    section: String,
    line: usize,
    text: String,
}

/// The spec's examples: its fenced blocks whose language is `md` or `yaml`, each block's text without its fences.
fn examples_of(spec: &str) -> Vec<Example> {
    let lines: Vec<&str> = spec.lines().collect();
    let mut examples = Vec::new();
    let mut section = String::new();
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i];
        if let Some(number) = sections_of(line).pop() {
            section = number;
        }
        let fence: String = line.chars().take_while(|&c| c == '`').collect();
        if fence.len() < 3 {
            i += 1;
            continue;
        }
        let language = line[fence.len()..].split_whitespace().next().unwrap_or("");
        let end = (i + 1..lines.len())
            .find(|&j| lines[j].starts_with(&fence) && lines[j].trim_end() == fence)
            .unwrap_or(lines.len());
        if language == "md" || language == "yaml" {
            examples.push(Example {
                section: section.clone(),
                line: i + 1,
                text: lines[i + 1..end].join("\n"),
            });
        }
        i = end + 1;
    }
    examples
}

/// Every case folder, a document's or a pure expression's: each folder under the set with a `case.json`.
fn case_folders(dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)
        .expect("a readable folder")
        .flatten()
        .map(|entry| entry.path())
        .collect();
    entries.sort();
    if dir.join("case.json").is_file() {
        out.push(dir.to_path_buf());
    }
    for entry in entries.into_iter().filter(|path| path.is_dir()) {
        case_folders(&entry, out);
    }
}

/// The codes a case expects: its `diagnostics.json`'s, and a pure expression's `refused` and evaluations' errors.
fn expected_codes(dir: &Path, case: &Value) -> Vec<String> {
    let mut found = Vec::new();
    let mut add = |value: &Value| {
        if let Some(code) = value["code"].as_str() {
            found.push(code.to_owned());
        }
    };
    for diagnostic in read_json(&dir.join("diagnostics.json"))
        .and_then(|diagnostics| diagnostics.as_array().cloned())
        .unwrap_or_default()
    {
        add(&diagnostic);
    }
    add(&case["refused"]);
    for evaluation in case["evaluations"].as_array().into_iter().flatten() {
        add(&evaluation["error"]);
    }
    found
}

/// Whether `text` holds `example` as written, or indented as a whole, as a fragment of a frontmatter is under `md:`.
fn holds(text: &str, example: &str) -> bool {
    (0..=8).step_by(2).any(|width| {
        let by = " ".repeat(width);
        let indented: Vec<String> = example
            .lines()
            .map(|line| {
                if line.is_empty() {
                    String::new()
                } else {
                    format!("{by}{line}")
                }
            })
            .collect();
        text.contains(&indented.join("\n"))
    })
}

/// A section and the sections that hold it: `8.6` is in `8`.
fn with_parents(section: &str) -> Vec<String> {
    let mut all = vec![section.to_owned()];
    if let Some((parent, _)) = section.split_once('.') {
        all.push(parent.to_owned());
    }
    all
}

/// What the set doesn't cover, each line a gap.
fn gaps() -> Vec<String> {
    let spec = spec();
    let mut folders = Vec::new();
    case_folders(&conformance(), &mut folders);
    let mut codes = BTreeSet::new();
    let mut sections = BTreeSet::new();
    let mut texts = Vec::new();
    let mut gaps = Vec::new();
    for dir in &folders {
        let case = read_json(&dir.join("case.json")).expect("case.json");
        codes.extend(expected_codes(dir, &case));
        let named: Vec<String> = case["sections"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|section| section.as_str().map(str::to_owned))
            .collect();
        let id = dir.strip_prefix(conformance()).unwrap_or(dir).display();
        if named.is_empty() {
            gaps.push(format!("case {id} names no section"));
        }
        sections.extend(named.iter().flat_map(|section| with_parents(section)));
        texts.extend(files_of(dir).into_values());
    }
    let elsewhere = |code: &str| CODES_ELSEWHERE.iter().any(|(known, _)| *known == code);
    gaps.extend(
        catalog_codes(&spec)
            .into_iter()
            .filter(|code| !codes.contains(code) && !elsewhere(code))
            .map(|code| format!("code {code} has no case")),
    );
    let without_cases = |section: &str| {
        SECTIONS_WITHOUT_CASES
            .iter()
            .any(|(known, _)| *known == section)
    };
    gaps.extend(
        sections_of(&spec)
            .into_iter()
            .filter(|section| !sections.contains(section) && !without_cases(section))
            .map(|section| format!("section {section} has no case")),
    );
    gaps.extend(
        examples_of(&spec)
            .into_iter()
            .filter(|example| !texts.iter().any(|text| holds(text, &example.text)))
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
fn every_code_section_and_example_has_a_case() {
    let gaps = gaps();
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

#[test]
fn the_spec_is_read_for_its_sections_codes_and_examples() {
    let spec = "## 4. Containers\n\n### 4.1 Containers\n\n```md\n::: card\n::: /card\n```\n\n| F003 | x |\n| Code | y |\n\n```json\n{}\n```\n";
    assert_eq!(sections_of(spec), ["4", "4.1"]);
    assert_eq!(catalog_codes(spec), ["F003"]);
    let examples = examples_of(spec);
    assert_eq!(examples.len(), 1);
    assert_eq!((examples[0].section.as_str(), examples[0].line), ("4.1", 5));
    assert_eq!(examples[0].text, "::: card\n::: /card");
    assert_eq!(with_parents("8.6"), ["8.6", "8"]);
    assert!(holds(
        "---\nmd:\n  import:\n\n    - from: a\n---\n",
        "import:\n\n  - from: a"
    ));
    assert!(!holds("import:\n- from: a", "import:\n  - from: a"));
}
