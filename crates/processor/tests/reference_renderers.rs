//! Spec §14 against the CommonMark and GFM reference renderers (docs/degradation-conformance.md): every CompMD
//! document of the conformance set renders with cmark and with cmark-gfm, each exiting with 0, writing nothing on its
//! error stream, and writing HTML that holds text for a document that holds any, but for the documents CommonMark
//! itself renders empty, which `tools/reference-renderers/empty-renderings.json` lists with their reasons.
//! `cargo make reference-renderers` builds them, at the releases `tools/reference-renderers/renderers.json` pins; the
//! check fails without them.

mod common;

use common::conformance;
use serde_json::Value;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

/// A reference renderer: its program, built where `cargo make reference-renderers` installs it, and its arguments.
struct Renderer {
    name: String,
    program: PathBuf,
    args: Vec<String>,
}

fn repository() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn renderers() -> Vec<Renderer> {
    let file = repository().join("tools/reference-renderers/renderers.json");
    let pinned: Value =
        serde_json::from_str(&fs::read_to_string(&file).expect("renderers.json")).expect("JSON");
    let text = |value: &Value| value.as_str().expect("a string").to_owned();
    pinned
        .as_array()
        .expect("a list")
        .iter()
        .map(|renderer| {
            let name = text(&renderer["name"]);
            let folder = format!("{name}-{}", text(&renderer["version"]));
            Renderer {
                program: repository()
                    .join("target/reference-renderers")
                    .join(folder)
                    .join("bin")
                    .join(&name),
                args: renderer["args"]
                    .as_array()
                    .expect("a list")
                    .iter()
                    .map(text)
                    .collect(),
                name,
            }
        })
        .collect()
}

/// A document CommonMark renders empty though it holds text, as `empty-renderings.json` lists it: its path from the
/// repository's root, and why it renders empty.
struct EmptyRendering {
    document: String,
    reason: String,
}

fn empty_renderings() -> Vec<EmptyRendering> {
    let file = repository().join("tools/reference-renderers/empty-renderings.json");
    let listed: Value =
        serde_json::from_str(&fs::read_to_string(&file).expect("empty-renderings.json"))
            .expect("JSON");
    let text = |value: &Value| value.as_str().unwrap_or_default().to_owned();
    listed
        .as_array()
        .expect("a list")
        .iter()
        .map(|entry| EmptyRendering {
            document: text(&entry["document"]),
            reason: text(&entry["reason"]),
        })
        .collect()
}

/// What is wrong with an entry of `empty-renderings.json` on its own: nothing, or what it lacks.
fn entry_problem(entry: &EmptyRendering, root: &Path) -> Option<String> {
    if entry.reason.trim().is_empty() {
        Some(format!(
            "{}: listed as rendering empty without a reason",
            entry.document
        ))
    } else if !root.join(&entry.document).is_file() {
        Some(format!(
            "{}: listed as rendering empty, but there is no such document",
            entry.document
        ))
    } else {
        None
    }
}

/// Every `.comp.md` file under `dir`, in order: the cases' inputs, the documents they import, and the set's own pages.
fn documents(dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)
        .expect("a readable folder")
        .flatten()
        .map(|entry| entry.path())
        .collect();
    entries.sort();
    for path in entries {
        if path.is_dir() {
            documents(&path, out);
        } else if path.to_string_lossy().ends_with(".comp.md") {
            out.push(path);
        }
    }
}

/// Whether `html` shows any text: what is left once its tags are taken out, white space aside.
fn shows_text(html: &str) -> bool {
    let mut inside_tag = false;
    html.chars().any(|c| match c {
        '<' => {
            inside_tag = true;
            false
        }
        '>' => {
            inside_tag = false;
            false
        }
        _ => !inside_tag && !c.is_whitespace(),
    })
}

/// What is wrong with `renderer`'s rendering of `document`: nothing, or what it did. A document `listed` as rendering
/// empty must show no text; any other that holds text must show some.
fn rendering_problem(renderer: &Renderer, document: &Path, listed: bool) -> Option<String> {
    let output = match Command::new(&renderer.program)
        .args(&renderer.args)
        .arg(document)
        .output()
    {
        Ok(output) => output,
        Err(error) => return Some(format!("{} didn't run: {error}", renderer.name)),
    };
    let stderr = String::from_utf8_lossy(&output.stderr);
    let html = String::from_utf8_lossy(&output.stdout);
    let has_text = fs::read_to_string(document).is_ok_and(|text| !text.trim().is_empty());
    if !output.status.success() {
        Some(format!(
            "{} exited with {}: {stderr}",
            renderer.name, output.status
        ))
    } else if !stderr.is_empty() {
        Some(format!(
            "{} wrote on its error stream: {stderr}",
            renderer.name
        ))
    } else if listed && shows_text(&html) {
        Some(format!(
            "{} shows text, but empty-renderings.json lists it as rendering empty",
            renderer.name
        ))
    } else if !listed && has_text && !shows_text(&html) {
        Some(format!("{} showed no text", renderer.name))
    } else {
        None
    }
}

#[test]
fn every_document_of_the_set_renders_with_the_reference_renderers() {
    let renderers = renderers();
    let missing: Vec<String> = renderers
        .iter()
        .filter(|renderer| !renderer.program.is_file())
        .map(|renderer| renderer.program.display().to_string())
        .collect();
    assert!(
        missing.is_empty(),
        "not built: {}. Run `cargo make reference-renderers` (it needs CMake and a C compiler).",
        missing.join(", ")
    );
    let root = repository();
    let entries = empty_renderings();
    let mut failures: Vec<String> = entries
        .iter()
        .filter_map(|entry| entry_problem(entry, &root))
        .collect();
    let listed: BTreeSet<PathBuf> = entries
        .iter()
        .filter_map(|entry| fs::canonicalize(root.join(&entry.document)).ok())
        .collect();
    let mut docs = Vec::new();
    documents(&conformance(), &mut docs);
    assert!(docs.len() >= 300, "only {} documents found", docs.len());
    failures.extend(docs.iter().flat_map(|document| {
        let is_listed = fs::canonicalize(document).is_ok_and(|path| listed.contains(&path));
        renderers.iter().filter_map(move |renderer| {
            Some(format!(
                "{}: {}",
                document.display(),
                rendering_problem(renderer, document, is_listed)?
            ))
        })
    }));
    assert!(
        failures.is_empty(),
        "{} failures:\n{}",
        failures.len(),
        failures.join("\n")
    );
}

#[test]
fn text_is_what_html_shows_once_its_tags_are_out() {
    assert!(shows_text("<p>Harbour <em>notes</em></p>"));
    assert!(!shows_text("<hr />\n<p>  </p>\n"));
    assert!(!shows_text(""));
}

#[test]
fn an_entry_of_the_empty_renderings_needs_a_reason_and_a_document() {
    let root = repository();
    let entry = |document: &str, reason: &str| EmptyRendering {
        document: document.to_owned(),
        reason: reason.to_owned(),
    };
    let document = "conformance/interpolation/in-link-reference-definition/input.comp.md";
    assert_eq!(
        entry_problem(&entry(document, "A definition alone."), &root),
        None
    );
    assert_eq!(
        entry_problem(&entry(document, " "), &root),
        Some(format!(
            "{document}: listed as rendering empty without a reason"
        ))
    );
    assert_eq!(
        entry_problem(
            &entry("conformance/none.comp.md", "A definition alone."),
            &root
        ),
        Some(
            "conformance/none.comp.md: listed as rendering empty, but there is no such document"
                .to_owned()
        )
    );
}
