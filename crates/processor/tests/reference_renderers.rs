//! Spec §14 against the CommonMark and GFM reference renderers (docs/degradation-conformance.md): every CompMD
//! document of the conformance set renders with cmark and with cmark-gfm, each exiting with 0, writing nothing on its
//! error stream, and writing HTML that holds text for a document that holds any. `cargo make reference-renderers`
//! builds them, at the releases `tools/reference-renderers/renderers.json` pins; the check fails without them.

mod common;

use common::conformance;
use serde_json::Value;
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

/// What is wrong with `renderer`'s rendering of `document`: nothing, or what it did.
fn rendering_problem(renderer: &Renderer, document: &Path) -> Option<String> {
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
    } else if has_text && !shows_text(&html) {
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
    let mut docs = Vec::new();
    documents(&conformance(), &mut docs);
    assert!(docs.len() >= 300, "only {} documents found", docs.len());
    let failures: Vec<String> = docs
        .iter()
        .flat_map(|document| {
            renderers.iter().filter_map(move |renderer| {
                Some(format!(
                    "{}: {}",
                    document.display(),
                    rendering_problem(renderer, document)?
                ))
            })
        })
        .collect();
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
