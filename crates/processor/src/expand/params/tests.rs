use super::*;
use crate::expand::Options;
use crate::testing::library::from_the_library;
use crate::testing::{codes_at, expanded_beside};
use serde_json::json;

fn out(key: &str, breakpoint: Option<&str>, value: &str) -> Out {
    Out {
        key: key.into(),
        breakpoint: breakpoint.map(Into::into),
        value: Value::string(value),
        input: None,
        destination: None,
    }
}

fn written(params: &[expanded::Param]) -> Vec<String> {
    params
        .iter()
        .map(|param| match &param.breakpoint {
            Some(breakpoint) => format!("{breakpoint}:{}={}", param.key, param.value),
            None => format!("{}={}", param.key, param.value),
        })
        .collect()
}

#[test]
fn the_callers_params_cover_the_fences_from_their_breakpoint_up() {
    let fence = || {
        vec![
            out("class", None, "card"),
            out("padding", None, "s"),
            out("border", None, "subtle"),
            out("padding", Some("md"), "m"),
        ]
    };
    let wide = boxed(
        fence(),
        vec![out("padding", None, "l"), out("class", None, "wide card")],
    );
    assert_eq!(
        written(&wide),
        ["border=\"subtle\"", "padding=\"l\"", "class=\"card wide\""]
    );
    let from_md = boxed(fence(), vec![out("padding", Some("md"), "l")]);
    assert_eq!(
        written(&from_md),
        [
            "padding=\"s\"",
            "border=\"subtle\"",
            "md:padding=\"l\"",
            "class=\"card\""
        ]
    );
}

#[test]
fn a_shorthand_covered_in_part_is_split() {
    let split = boxed(
        vec![out("padding", None, "s l")],
        vec![out("padding-inline-start", None, "m")],
    );
    assert_eq!(
        written(&split),
        [
            "padding-block=\"s\"",
            "padding-inline-end=\"l\"",
            "padding-inline-start=\"m\""
        ]
    );
    let covered = boxed(
        vec![out("padding-inline", None, "l")],
        vec![out("padding", None, "s")],
    );
    assert_eq!(written(&covered), ["padding=\"s\""]);
    let odd = boxed(
        vec![out("padding", None, "s m l")],
        vec![out("padding-block", None, "m")],
    );
    assert_eq!(written(&odd), ["padding=\"s m l\"", "padding-block=\"m\""]);
    assert!(longhands(&out("border-radius", None, "s")).is_none());
}

#[test]
fn a_callers_border_side_splits_the_fences_border_into_its_sides_each_whole() {
    let sides = boxed(
        vec![out("border", None, "1px solid teal")],
        vec![out("border-inline-start", None, "strong")],
    );
    assert_eq!(
        written(&sides),
        [
            "border-block-start=\"1px solid teal\"",
            "border-block-end=\"1px solid teal\"",
            "border-inline-end=\"1px solid teal\"",
            "border-inline-start=\"strong\""
        ]
    );
    let covered = boxed(
        vec![out("border-inline-start", None, "strong")],
        vec![out("border", None, "none")],
    );
    assert_eq!(written(&covered), ["border=\"none\""]);
}

#[test]
fn whole_numbers_are_written_without_a_fraction() {
    let number = Out {
        key: "n".into(),
        breakpoint: None,
        value: Value::Double(5.0),
        input: Some("limit".into()),
        destination: None,
    };
    let param = number.into_param();
    assert_eq!(serde_json::to_value(&param).unwrap()["value"], json!(5));
}

/// A host component `chart` with a `file` param that isn't read, a `url` param and a number.
const CHART: &str = "```jsx component=chart runtime=react@19\nexport default () => null;\n```\n\n```compmd component=chart signature\nparams:\n  src: {type: file, accept: [text/csv], read: false}\n  link: url\n  size: number?\n```\n\n";

#[test]
fn file_and_url_params_are_resolved_with_their_marks_and_a_failed_one_is_left_out() {
    let text = format!("{CHART}:: chart[Tides] {{src=./tides.csv link=./about.html size=(1/0)}}\n");
    let processor = expanded_beside(&text, &[("tides.csv", "a\n1\n")], &Options::default());
    assert_eq!(codes_at(&processor), ["F024 12:59"]);
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let params = &tree["children"][0]["params"];
    assert_eq!(
        params,
        &json!([
            { "key": "src", "breakpoint": null, "value": "./tides.csv", "destination": "file", "accept": ["text/csv"], "read": false },
            { "key": "link", "breakpoint": null, "value": "./about.html", "destination": "url" },
        ])
    );
}

#[test]
fn a_param_that_fails_at_one_breakpoint_has_no_value_there() {
    let text = "```compmd component=tile\nparams:\n  n: number\n---\n::: box {padding=(['s', 'm'][int(n)])}\nTile.\n::: /box\n```\n\n:: tile[x] {n=0 md:n=5}\n";
    let processor = expanded_beside(text, &[], &Options::default());
    assert_eq!(
        codes_at(&processor),
        ["F024 5:29"],
        "at md, out of the list"
    );
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(
        tree["children"][0]["children"][0]["params"],
        json!([{ "key": "padding", "breakpoint": null, "value": "s" }])
    );
}

#[test]
fn a_hosts_object_known_only_once_loaded_given_whole_or_in_a_list_is_f024() {
    // Sources the host names no type for: their objects are known only once loaded.
    let frontmatter = "---\nmd:\n  data:\n    - from: host:loose\n      as: book\n    - from: host:pile\n      as: pile\n---\n\n";
    let card = "```compmd component=card\nparams:\n  item: string?\n---\nA card.\n```\n\n";
    let uses = ":: card[Whole] {item=(md.data.book)}\n\n:: card[In a list] {item=(md.data.pile)}\n";
    let processor = from_the_library(&format!("{frontmatter}{card}{uses}"));
    assert_eq!(
        codes_at(&processor),
        ["F024 17:22", "F024 19:26"],
        "at each value"
    );
}
