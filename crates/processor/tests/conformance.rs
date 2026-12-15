//! The conformance set (spec §13.2): every parse-only case's tree and diagnostics, every tree checked against the
//! tree schema (spec §12.4), every processor case through stages 1 to 4b: its diagnostics and its expanded tree; and
//! every pure expression's case, compiled and evaluated.

mod common;

use common::{Setup, case_reader, case_types, cases, conformance, read_json, without_positions};
use compmd::cel::{ObjectReader, ObjectRef, Pure, Scope, Type, Values};
use compmd::diagnostic::Diagnostic;
use compmd::host::ObjectTypes;
use compmd::tree::{DeclaredType, TypeName};
use compmd::{ParseOptions, Processor};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::rc::Rc;

/// The features this processor claims besides being one (spec §13.1): all but the host languages.
const FEATURES: [&str; 3] = ["processor", "remote-data", "origins"];

/// The host languages, whose components a renderer runs: the crate expands their invocations to nodes.
const HOST_LANGUAGES: [&str; 5] = ["jsx", "tsx", "svelte", "js", "ts"];

/// The tree schema with `root` as its root: `parseRoot` or `expandedRoot`.
fn tree_schema(root: &str) -> jsonschema::Validator {
    let mut schema =
        read_json(&conformance().join("compmd-tree.schema.json")).expect("the tree schema");
    let object = schema.as_object_mut().expect("the schema is an object");
    object.remove("anyOf");
    object.insert("$ref".into(), json!(format!("#/$defs/{root}")));
    jsonschema::validator_for(&schema).expect("a valid schema")
}

/// The schema's parse tree, `#/$defs/parseRoot`, as the schema to validate against.
fn parse_tree_schema() -> jsonschema::Validator {
    tree_schema("parseRoot")
}

/// A diagnostic as the conformance set writes it: `{code, file, line, column, related}`.
fn conformance_form(diagnostic: &Diagnostic) -> Value {
    let mut form = json!({
        "code": diagnostic.code.as_str(),
        "line": diagnostic.range.start.line,
        "column": diagnostic.range.start.column,
    });
    if let Some(file) = &diagnostic.file {
        form["file"] = json!(file);
    }
    if !diagnostic.related.is_empty() {
        let related: Vec<Value> = diagnostic
            .related
            .iter()
            .map(|related| json!({ "line": related.range.start.line, "column": related.range.start.column }))
            .collect();
        form["related"] = json!(related);
    }
    form
}

fn sorted(mut diagnostics: Vec<Value>) -> Vec<Value> {
    diagnostics.sort_by_key(|d| {
        (
            d["line"].as_u64(),
            d["column"].as_u64(),
            d["code"].as_str().map(str::to_string),
        )
    });
    diagnostics
}

/// The first place two JSON values differ: its path and both sides.
fn first_difference(path: &str, expected: &Value, actual: &Value) -> Option<String> {
    match (expected, actual) {
        (Value::Object(e), Value::Object(a)) => e.keys().chain(a.keys()).find_map(|key| {
            let at = format!("{path}/{key}");
            match (e.get(key), a.get(key)) {
                (Some(ev), Some(av)) => first_difference(&at, ev, av),
                (ev, av) => Some(format!("{at}: expected {ev:?}, got {av:?}")),
            }
        }),
        (Value::Array(e), Value::Array(a)) if e.len() == a.len() => e
            .iter()
            .zip(a)
            .enumerate()
            .find_map(|(i, (ev, av))| first_difference(&format!("{path}/{i}"), ev, av)),
        (Value::Number(e), Value::Number(a)) if e.as_f64() == a.as_f64() => None,
        _ if expected == actual => None,
        _ => Some(format!("{path}: expected {expected}, got {actual}")),
    }
}

/// A case parsed: its tree and diagnostics, and where the tree differs from `parse.json`.
struct ParsedCase {
    tree: Value,
    diagnostics: Vec<Diagnostic>,
    difference: Option<String>,
}

fn parse_case(dir: &Path, case: &Value) -> ParsedCase {
    let input = fs::read_to_string(dir.join("input.comp.md")).expect("input.comp.md");
    let context = read_json(&dir.join("context.json")).unwrap_or(Value::Null);
    let options = {
        let mut parse_options = ParseOptions::default();
        parse_options.metadata = context.get("metadata").cloned();
        parse_options
    };
    let parsed = Processor::new("input.comp.md", input).parse(&options);
    let tree = serde_json::to_value(parsed.tree()).expect("the tree serializes");
    let difference = read_json(&dir.join("parse.json")).and_then(|expected| {
        if case["positions"] == json!(true) {
            first_difference("", &expected, &tree)
        } else {
            first_difference("", &without_positions(&expected), &without_positions(&tree))
        }
    });
    ParsedCase {
        tree,
        diagnostics: parsed.diagnostics().to_vec(),
        difference,
    }
}

/// Runs one parse-only case; the reasons it fails, if any.
fn run(dir: &Path, schema: &jsonschema::Validator, case: &Value) -> Vec<String> {
    let parsed = parse_case(dir, case);
    let mut failures: Vec<String> = schema
        .iter_errors(&parsed.tree)
        .map(|error| format!("schema: {error} at {}", error.instance_path()))
        .collect();
    failures.extend(
        parsed
            .difference
            .map(|difference| format!("tree {difference}")),
    );
    let expected = read_json(&dir.join("diagnostics.json"))
        .and_then(|d| d.as_array().cloned())
        .unwrap_or_default();
    let expected = sorted(expected);
    let actual = sorted(parsed.diagnostics.iter().map(conformance_form).collect());
    if expected != actual {
        failures.push(format!(
            "diagnostics: expected {}, got {}",
            json!(expected),
            json!(actual)
        ));
    }
    failures
}

/// What running a case gave.
struct CaseOutput {
    diagnostics: Vec<Diagnostic>,
    tree: Value,
}

/// Runs a case through stages 1 to 4b: its folder's files, and the rest from its `context.json`.
fn run_stages(dir: &Path, case: &Value) -> CaseOutput {
    let setup = Setup::of(dir, case);
    let processor = setup.process("input.comp.md", &setup.files["input.comp.md"]);
    CaseOutput {
        diagnostics: processor.diagnostics().to_vec(),
        tree: serde_json::to_value(processor.expanded()).expect("the tree serializes"),
    }
}

/// Runs a processor case; the reasons it fails, if any.
fn run_processor(dir: &Path, case: &Value, schema: &jsonschema::Validator) -> Vec<String> {
    let run = run_stages(dir, case);
    let mut failures: Vec<String> = schema
        .iter_errors(&run.tree)
        .map(|error| format!("schema: {error} at {}", error.instance_path()))
        .collect();
    if let Some(expected) = read_json(&dir.join("expanded.json")) {
        let difference = if case["positions"] == json!(true) {
            first_difference("", &expected, &run.tree)
        } else {
            first_difference(
                "",
                &without_positions(&expected),
                &without_positions(&run.tree),
            )
        };
        failures.extend(difference.map(|difference| format!("expanded tree {difference}")));
    }
    let expected = read_json(&dir.join("diagnostics.json"))
        .and_then(|d| d.as_array().cloned())
        .unwrap_or_default();
    let expected = sorted(expected);
    let actual = sorted(run.diagnostics.iter().map(conformance_form).collect());
    if expected != actual {
        let messages: Vec<String> = run
            .diagnostics
            .iter()
            .map(|d| {
                format!(
                    "{} {}:{} {}",
                    d.code, d.range.start.line, d.range.start.column, d.message
                )
            })
            .collect();
        failures.push(format!(
            "diagnostics: expected {}, got {}\n    {}",
            json!(expected),
            json!(actual),
            messages.join("\n    ")
        ));
    }
    failures
}

/// Whether a case is a processor's that needs no feature beyond `features`.
fn needs_only(case: &Value, features: &[&str]) -> bool {
    let requires = case["requires"].as_array().cloned().unwrap_or_default();
    requires.contains(&json!("processor"))
        && requires
            .iter()
            .all(|feature| features.iter().any(|claimed| feature == claimed))
}

/// Every processor case that needs no host language.
#[test]
fn processor_cases_pass() {
    let ran = run_cases(|case, _| needs_only(case, &FEATURES));
    assert!(ran >= 68, "only {ran} processor cases found");
}

/// The cases that need a host language, as far as stage 4b: their invocations are nodes, which a renderer runs.
/// Those that expect W118 are left out, since only running the component finds it.
#[test]
fn host_language_cases_expand() {
    let features: Vec<&str> = FEATURES.iter().chain(&HOST_LANGUAGES).copied().collect();
    let ran = run_cases(|case, dir| {
        let w118 = read_json(&dir.join("diagnostics.json"))
            .is_some_and(|expected| expected.to_string().contains("W118"));
        !needs_only(case, &FEATURES) && needs_only(case, &features) && !w118
    });
    assert!(ran >= 3, "only {ran} host-language cases found");
}

/// Runs the cases `chosen` picks through stages 1 to 4b, and fails with what doesn't match; how many ran.
fn run_cases(chosen: impl Fn(&Value, &Path) -> bool) -> usize {
    let mut dirs = Vec::new();
    cases(&conformance(), &mut dirs);
    let schema = tree_schema("expandedRoot");
    let mut failures = Vec::new();
    let mut ran = 0;
    for dir in &dirs {
        let case = read_json(&dir.join("case.json")).expect("case.json");
        if !chosen(&case, dir) {
            continue;
        }
        ran += 1;
        let id = dir
            .strip_prefix(conformance())
            .unwrap_or(dir)
            .display()
            .to_string();
        failures.extend(
            run_processor(dir, &case, &schema)
                .into_iter()
                .map(|failure| format!("{id}: {failure}")),
        );
    }
    assert!(
        failures.is_empty(),
        "{} failures:\n{}",
        failures.len(),
        failures.join("\n")
    );
    ran
}

/// The variables of a pure expression's case, each a type of spec §7.3 by its name, or an object type of the case's
/// `types`.
fn scope_of(variables: &Value, types: Option<&Rc<ObjectTypes>>) -> Scope {
    let variables = variables.as_object().cloned().unwrap_or_default();
    variables
        .iter()
        .fold(Scope::default(), |scope, (name, type_name)| {
            let type_name = type_name.as_str().unwrap_or_default();
            let object = types.and_then(|types| ObjectRef::new(types, type_name));
            let ty = object.map_or_else(
                || {
                    let declared = TypeName::from_name(type_name)
                        .unwrap_or_else(|| panic!("{name}: {type_name} isn't a type"));
                    Type::declared(&DeclaredType::Name(declared))
                },
                Type::Object,
            );
            scope.with(name, ty)
        })
}

/// The values of one evaluation, from JSON: an object, `{"$object": …}`, read by `reader`.
fn values_of(values: &Value, reader: Option<&Rc<ObjectReader>>) -> Values {
    let values = values.as_object().cloned().unwrap_or_default();
    values
        .iter()
        .fold(Values::default(), |values, (name, value)| {
            let value = reader
                .and_then(|reader| reader.value(value))
                .unwrap_or_else(|| compmd::cel::Value::from_json(value));
            values.with(name, value)
        })
}

/// Runs a pure expression's case: refused when compiled as `refused` says, or compiled and each evaluation giving
/// its `result` or its `error`. The reasons it fails, if any.
fn run_pure(case: &Value) -> Vec<String> {
    let source = case["expression"].as_str().expect("an expression");
    let reported = |error: compmd::cel::Error| conformance_form(&error.diagnostic(source));
    let compiled = Pure::compile(
        source,
        &scope_of(&case["variables"], case_types(case).as_ref()),
    );
    let reader = case_reader(case);
    let pure = match (compiled, case.get("refused")) {
        (Err(error), Some(refused)) => {
            let found = reported(error);
            return first_difference("refused", refused, &found)
                .into_iter()
                .collect();
        }
        (Err(error), None) => return vec![format!("refused: {}", reported(error))],
        (Ok(_), Some(refused)) => return vec![format!("compiled, not refused as {refused}")],
        (Ok(pure), None) => pure,
    };
    let evaluations = case["evaluations"].as_array().cloned().unwrap_or_default();
    evaluations
        .iter()
        .enumerate()
        .filter_map(|(i, evaluation)| {
            let found = match pure.evaluate(&values_of(&evaluation["values"], reader.as_ref())) {
                Ok(value) => json!({ "values": evaluation["values"], "result": value.to_json() }),
                Err(error) => json!({ "values": evaluation["values"], "error": reported(error) }),
            };
            first_difference(&format!("evaluations/{i}"), evaluation, &found)
        })
        .collect()
}

/// Every pure expression's case (spec §13.2), under `pure/`.
#[test]
fn pure_cases_pass() {
    let mut folders: Vec<_> = fs::read_dir(conformance().join("pure"))
        .expect("the pure cases")
        .flatten()
        .map(|entry| entry.path())
        .collect();
    folders.sort();
    let failures: Vec<String> = folders
        .iter()
        .flat_map(|folder| {
            let case = read_json(&folder.join("case.json")).expect("case.json");
            let name = folder.file_name().unwrap_or_default().display().to_string();
            run_pure(&case)
                .into_iter()
                .map(move |failure| format!("pure/{name}: {failure}"))
        })
        .collect();
    assert!(
        folders.len() >= 6,
        "only {} pure cases found",
        folders.len()
    );
    assert!(
        failures.is_empty(),
        "{} failures:\n{}",
        failures.len(),
        failures.join("\n")
    );
}

#[test]
fn the_schema_and_the_comparison_catch_a_wrong_tree() {
    let wrong = json!({ "type": "root", "children": [
        { "type": "componentLeaf", "name": "a", "fallback": [], "params": [{ "key": "k", "breakpoint": null, "kind": "number", "value": "1" }] },
    ] });
    assert!(!parse_tree_schema().is_valid(&wrong));
    let right = json!({ "type": "root", "children": [] });
    assert_eq!(first_difference("", &right, &right), None);
    assert!(first_difference("", &right, &wrong).is_some());
    assert!(first_difference("", &json!({ "a": 1 }), &json!({})).is_some());
}

/// Every case's tree, also of the cases that need a processor: stage 1 makes it whatever the later stages do.
#[test]
fn every_parse_tree_matches() {
    let mut dirs = Vec::new();
    cases(&conformance(), &mut dirs);
    let failures: Vec<String> = dirs
        .iter()
        .filter_map(|dir| {
            let case = read_json(&dir.join("case.json")).expect("case.json");
            let difference = parse_case(dir, &case).difference?;
            Some(format!("{}: {difference}", dir.display()))
        })
        .collect();
    assert!(dirs.len() >= 174, "only {} cases found", dirs.len());
    assert!(
        failures.is_empty(),
        "{} failures:\n{}",
        failures.len(),
        failures.join("\n")
    );
}

/// Writes a new parse-only case's expected files from what this parser gives: `parse.json` without positions, and
/// `diagnostics.json` when it reports any. Only for a parse-only case with no expected file yet, as cases are added (a
/// spec example's, `examples/spec-*`, among them): a case that expects only diagnostics, such as a tree too deep to
/// write, keeps its `diagnostics.json` alone. Read what it wrote before committing it. Run on its own:
/// `cargo nextest run -p compmd --test conformance --run-ignored only`.
#[test]
#[ignore = "writes files: run on its own when adding parse-only cases"]
fn write_new_parse_cases() {
    let mut dirs = Vec::new();
    cases(&conformance(), &mut dirs);
    let expects_nothing = |dir: &std::path::PathBuf| {
        ["parse.json", "expanded.json", "diagnostics.json"]
            .iter()
            .all(|file| !dir.join(file).exists())
    };
    for dir in dirs.iter().filter(|dir| expects_nothing(dir)) {
        let case = read_json(&dir.join("case.json")).expect("case.json");
        if case["requires"] != json!(["parser"]) {
            continue;
        }
        let parsed = parse_case(dir, &case);
        let write = |name: &str, value: &Value| {
            let text = serde_json::to_string_pretty(value).expect("JSON");
            fs::write(dir.join(name), format!("{text}\n")).expect("written");
        };
        write("parse.json", &without_positions(&parsed.tree));
        let diagnostics: Vec<Value> = parsed.diagnostics.iter().map(conformance_form).collect();
        if !diagnostics.is_empty() {
            write("diagnostics.json", &json!(sorted(diagnostics)));
        }
        println!("{}: written", dir.display());
    }
}

#[test]
fn parse_only_cases_pass() {
    let mut dirs = Vec::new();
    cases(&conformance(), &mut dirs);
    let schema = parse_tree_schema();
    let mut failures = Vec::new();
    let mut ran = 0;
    let mut not_run: BTreeMap<String, usize> = BTreeMap::new();
    for dir in &dirs {
        let case = read_json(&dir.join("case.json")).expect("case.json");
        if case["requires"] != json!(["parser"]) {
            *not_run.entry(case["requires"].to_string()).or_default() += 1;
            continue;
        }
        ran += 1;
        let id = dir
            .strip_prefix(conformance())
            .unwrap_or(dir)
            .display()
            .to_string();
        failures.extend(
            run(dir, &schema, &case)
                .into_iter()
                .map(|failure| format!("{id}: {failure}")),
        );
    }
    println!("{ran} parse-only cases run; not run, by what they require: {not_run:?}");
    assert!(ran >= 101, "only {ran} parse-only cases found");
    assert!(
        failures.is_empty(),
        "{} failures:\n{}",
        failures.len(),
        failures.join("\n")
    );
}
