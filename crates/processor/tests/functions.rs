//! Functions a document defines and imports (spec §7.9): how a header, a name and a namespace are checked, how a
//! call is checked and evaluated, and where each expression of a document calls them.

use compmd::context::RenderContext;
use compmd::expand::Options;
use compmd::{Ambient, ParseOptions, Processor};
use std::collections::HashMap;
use std::rc::Rc;

fn context() -> RenderContext {
    RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::new(),
    }
}

/// A function fence: `name`, its header and its body.
fn function(name: &str, header: &str, body: &str) -> String {
    format!("```compmd function={name}\n{header}\n---\n{body}\n```\n\n")
}

/// A document importing `functions` from `from`, with `rest` after its `from`, and `body` after its frontmatter.
fn importing(from: &str, rest: &str, body: &str) -> String {
    format!("---\nmd:\n  import:\n    - from: {from}\n{rest}---\n\n{body}")
}

/// What processing `text`, with `files` beside it, reports, as `(code, line, column, message)`, and its expanded
/// tree as JSON text.
fn processed(text: &str, files: &[(&str, &str)]) -> (Vec<(String, usize, usize, String)>, String) {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    let processor = Processor::new("doc.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(files, (), &Ambient::default())
        .validate(&[])
        .load(context(), (), ())
        .expand(&Options::default());
    let found = processor
        .diagnostics()
        .iter()
        .map(|d| {
            let start = d.range.start;
            (
                d.code.to_string(),
                start.line,
                start.column,
                d.message.clone(),
            )
        })
        .collect();
    let tree = serde_json::to_string(processor.expanded()).expect("the tree serializes");
    (found, tree)
}

/// The codes and messages of what processing `text` reports.
fn reported(text: &str, files: &[(&str, &str)]) -> Vec<(String, String)> {
    processed(text, files)
        .0
        .into_iter()
        .map(|(code, _, _, message)| (code, message))
        .collect()
}

fn shown(expression: &str) -> String {
    format!(":value[x]{{of=({expression})}}\n")
}

#[test]
fn a_call_is_checked_against_the_params_and_evaluated_within_the_expressions_bound() {
    let pick = function(
        "pick",
        "params:\n  xs: list<int>\n  i: int\nreturns: int",
        "xs[i]",
    );
    let count = function(
        "count",
        "params:\n  n: int\nreturns: int",
        "lists.range(n).map(i, i * 2).size()",
    );
    let half = function("half", "params:\n  n: number\nreturns: number", "n / 2");
    let cases = [
        ("string(pick([1, 2], 5))", "pick(): "),
        (
            "string(pick([1, 2]))",
            "pick() takes (xs: list(int), i: int), not 1 argument",
        ),
        (
            "string(pick([1, 2], \"a\"))",
            "pick()'s `i` takes int, not string",
        ),
        ("string(count(90000))", "too much work"),
        ("string(picks([1], 0))", "did you mean 'pick'?"),
    ];
    for (expression, message) in cases {
        let text = format!("{pick}{count}{half}{}", shown(expression));
        let found = reported(&text, &[]);
        assert!(
            found
                .iter()
                .any(|(code, m)| code == "F024" && m.contains(message)),
            "{expression}: {found:?}"
        );
    }
    let text = format!("{half}{}", shown("string(half(3))"));
    let (found, tree) = processed(&text, &[]);
    assert_eq!(found, []);
    assert!(tree.contains("\"1.5\""), "{tree}");
}

#[test]
fn a_body_sees_its_params_alone() {
    let cases = [
        (
            "returns: string",
            "md.doc.title",
            "a function's body reads only its params, not md",
        ),
        (
            "params:\n  t: timestamp\nreturns: int",
            "t.getHours()",
            "a function's body has no md.tz",
        ),
        (
            "returns: date",
            "md.today()",
            "a function's body can't call md.today()",
        ),
        (
            "params:\n  t: timestamp\nreturns: int",
            "t.getHours(\"+02:00\")",
            "",
        ),
    ];
    for (header, body, message) in cases {
        let found = reported(&function("f", header, body), &[]);
        if message.is_empty() {
            assert_eq!(found, [], "{body}");
        } else {
            assert!(
                found
                    .iter()
                    .any(|(code, m)| code == "F024" && m.contains(message)),
                "{body}: {found:?}"
            );
        }
    }
}

#[test]
fn a_header_has_params_returns_and_doc_as_yaml() {
    let cases = [
        (
            "```compmd function=f\n- a\n---\n1\n```\n",
            "F009",
            "a YAML mapping",
        ),
        (
            "```compmd function=f\nparams: [\n---\n1\n```\n",
            "F009",
            "is YAML",
        ),
        (
            "```compmd function=f\nreturns: [int]\n---\n1\n```\n",
            "F009",
            "`returns` is a type",
        ),
        (
            "```compmd function=f\nreturns: int\ndoc: [a]\n---\n1\n```\n",
            "W127",
            "isn't a string",
        ),
        (
            "```compmd function=f\nreturns: int\n```\n",
            "F009",
            "then `---` and its body",
        ),
        (
            "```compmd function=f\nreturns: int\n---\n1 +\n```\n",
            "F024",
            "",
        ),
        (
            "```compmd function=f\nreturns: numbr\n---\n1\n```\n",
            "F037",
            "`numbr` isn't a type",
        ),
        (
            "```compmd function=md\nreturns: int\n---\n1\n```\n",
            "F013",
            "`md` is CompMD's own",
        ),
    ];
    for (text, expected, message) in cases {
        let found = reported(text, &[]);
        assert!(
            found
                .iter()
                .any(|(code, m)| code == expected && m.contains(message)),
            "{text}: {found:?}"
        );
    }
    let plain = "```js function=f\nreturns: int\n---\n1\n```\n\n```compmd function=\nreturns: int\n---\n1\n```\n";
    assert_eq!(reported(plain, &[]), [], "neither is a function");
}

#[test]
fn an_import_gives_its_functions_a_namespace() {
    let exported = "---\nmd:\n  export:\n    functions: \"*\"\n---\n\n".to_string()
        + &function("twice", "params:\n  n: int\nreturns: int", "n * 2");
    let all = "      functions: \"*\"\n";
    let cases: [(&str, &str, &str, &str); 6] = [
        (
            "./kit-2.comp.md",
            all,
            "F009",
            "isn't a CEL identifier: name one with `as`",
        ),
        (
            "./kit.comp.md",
            "      functions: \"*\"\n      as: \"2x\"\n",
            "F009",
            "`as` names a namespace",
        ),
        (
            "./kit.comp.md",
            "      functions: \"*\"\n      as: md\n",
            "F013",
            "name another namespace",
        ),
        ("./int.comp.md", all, "F013", "reserved word"),
        (
            "./chart.jsx",
            "      names: \"*\"\n      functions: [twice]\n",
            "F021",
            "a component file",
        ),
        ("./missing.comp.md", all, "F026", "can't be loaded"),
    ];
    for (from, rest, expected, message) in cases {
        let text = importing(from, rest, "Text.\n");
        let files = [
            ("kit-2.comp.md", exported.as_str()),
            ("kit.comp.md", exported.as_str()),
            ("int.comp.md", exported.as_str()),
            ("chart.jsx", "export default function Chart() {}"),
        ];
        let found = reported(&text, &files);
        assert!(
            found
                .iter()
                .any(|(code, m)| code == expected && m.contains(message)),
            "{from}: {found:?}"
        );
    }
    let near = importing("./kit.comp.md", all, &shown("string(kit.twise(1))"));
    let found = reported(&near, &[("kit.comp.md", &exported)]);
    assert!(
        found
            .iter()
            .any(|(_, m)| m.contains("did you mean 'kit.twice'?")),
        "{found:?}"
    );
    let far = importing("./kit.comp.md", all, &shown("string(kit.halve(1))"));
    let found = reported(&far, &[("kit.comp.md", &exported)]);
    assert!(
        found
            .iter()
            .any(|(_, m)| m == "unknown function 'kit.halve'"),
        "{found:?}"
    );
}

#[test]
fn a_namespaced_call_is_the_function_where_a_variable_has_the_namespaces_name() {
    let exported = "---\nmd:\n  export:\n    functions: [twice]\n---\n\n".to_string()
        + &function("twice", "params:\n  n: int\nreturns: int", "n * 2");
    let body = "::: each {in=([1, 2]) as=kit}\n:value[x]{of=(string(kit.twice(kit)))}\n::: /each\n";
    let (found, tree) = processed(
        &importing("./kit.comp.md", "      functions: \"*\"\n", body),
        &[("kit.comp.md", &exported)],
    );
    let codes: Vec<&str> = found.iter().map(|(code, ..)| code.as_str()).collect();
    assert_eq!(codes, ["W132"]);
    assert!(tree.contains("\"2\"") && tree.contains("\"4\""), "{tree}");
    let math = importing(
        "./math.comp.md",
        "      functions: \"*\"\n",
        &shown("string(math.twice(2) + math.abs(-1))"),
    );
    let (found, tree) = processed(&math, &[("math.comp.md", &exported)]);
    assert_eq!(found, [], "an extension's function the import doesn't have");
    assert!(tree.contains("\"5\""), "{tree}");
}

#[test]
fn an_inputs_default_and_the_console_call_the_documents_functions() {
    let text = "---\nmd:\n  inputs:\n    label: string = (shout(\"hi\"))\n---\n\n".to_string()
        + &function(
            "shout",
            "params:\n  s: string\nreturns: string",
            "s.upperAscii()",
        )
        + "{{md.input.label}}\n";
    let (found, tree) = processed(&text, &[]);
    assert_eq!(found, []);
    assert!(tree.contains("\"HI\""), "{tree}");
    let processor = Processor::new("doc.comp.md", text.as_str())
        .parse(&ParseOptions::default())
        .resolve((), (), &Ambient::default())
        .validate(&[])
        .load(context(), (), ())
        .expand(&Options::default());
    assert_eq!(
        processor.evaluate("shout(\"ok\")").expect("evaluates"),
        serde_json::json!("OK")
    );
}
