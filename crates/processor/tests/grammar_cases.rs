//! The expression syntax's catalog (`compmd::syntax`) as cases of the grammars' shared test set
//! (`compmd-grammars/tests/cases/cel-catalog.json`): each literal form written in an expression param must be one token
//! of its kind in every grammar, and each example must parse. A literal or an example added to the catalog fails here
//! until the case file is written again, and then in the grammars until they read it.

use compmd::syntax::{Syntax, SyntaxKind, all};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};

fn case_file() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../grammars/compmd-grammars/tests/cases/cel-catalog.json")
}

/// The shared token (`syntax/tokens.json`) a literal is, or none for a list or a map, which are made of others.
fn token_of(literal: &Syntax) -> Option<&'static str> {
    match literal.id.as_str() {
        "int" | "uint" | "double" => Some("cel-number"),
        "string" | "triple-quoted string" | "raw string" => Some("cel-string"),
        "bool" => Some("cel-bool"),
        "null" => Some("cel-null"),
        "list" | "map" => None,
        other => panic!(
            "the literal `{other}` has no token here: name the one of syntax/tokens.json it is"
        ),
    }
}

/// A case: `expression` in an expression param, with the spans it checks.
fn case(name: &str, expression: &str, tokens: &[(&str, &str)]) -> Value {
    json!({
        "name": name,
        "section": "8.2",
        "document": format!(":: chart {{rows=({expression})}}\n"),
        "tokens": tokens,
    })
}

/// Every literal form, as its token where it has one (a negative number is the prefix `-` and a number), then every
/// example.
fn cases() -> Vec<Value> {
    let catalog = all();
    let literals = catalog
        .iter()
        .filter(|entry| entry.kind == SyntaxKind::Literal)
        .flat_map(|literal| {
            let token = token_of(literal);
            literal.written.iter().map(move |form| {
                let spans: Vec<(&str, &str)> = token
                    .filter(|_| !form.starts_with('-'))
                    .map(|token| (form.as_str(), token))
                    .into_iter()
                    .collect();
                case(&format!("{} `{form}`", literal.id), form, &spans)
            })
        });
    let examples = catalog.iter().flat_map(|entry| {
        entry.examples.iter().map(|example| {
            case(
                &format!("{}: `{}`", entry.id, example.expression),
                &example.expression,
                &[],
            )
        })
    });
    literals.chain(examples).collect()
}

fn written() -> String {
    serde_json::to_string_pretty(&cases()).expect("JSON") + "\n"
}

#[test]
fn the_grammars_case_file_is_the_catalogs() {
    assert!(
        fs::read_to_string(case_file()).unwrap_or_default() == written(),
        "compmd-grammars' tests/cases/cel-catalog.json isn't the syntax catalog's: write it again with \
         `cargo test -p compmd --test grammar_cases -- --ignored`, then commit it in compmd-grammars"
    );
}

#[test]
#[ignore = "writes the grammars' case file"]
fn write_the_grammars_case_file() {
    fs::write(case_file(), written()).expect("written");
}
