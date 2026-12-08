//! Invocations expanded: the nesting limit, and the nodes a host-language component and a code renderer render.

use crate::expand;
use crate::nesting::NESTING;
use crate::testing::{codes_at, expanded};
use serde_json::{Value, json};

/// The expanded tree's top-level nodes, and the codes and places of the diagnostics.
fn nodes_and_codes(text: &str) -> (Vec<Value>, Vec<String>) {
    let processor = expanded(text, &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    (nodes, codes_at(&processor))
}

/// A node's params as `key: value`, in order.
fn params(node: &Value) -> Value {
    let pairs = node["params"].as_array().cloned().unwrap_or_default();
    pairs
        .iter()
        .map(|param| {
            (
                param["key"].as_str().unwrap_or_default().to_string(),
                param["value"].clone(),
            )
        })
        .collect::<serde_json::Map<_, _>>()
        .into()
}

const METER: &str = "```js component=meter\nexport default function mount() {}\n```\n\n```compmd component=meter signature\nrenders: meter\nparams:\n  tone: calm | loud = calm\n  steps: number = 5\n  label: string?\n```\n\n";

#[test]
fn an_invocation_nested_deeper_than_the_limit_renders_its_fallback_with_nothing_inside_reported() {
    let opening = "::: box\n".repeat(NESTING);
    let closing = "::: /box\n".repeat(NESTING);
    let text = format!(
        "```compmd component=card\n---\nA card.\n```\n\n{opening}:: card[Too deep, with :card[a card inside]]\n{closing}"
    );
    let (_, codes) = nodes_and_codes(&text);
    assert_eq!(codes, [format!("F038 {}:1", NESTING + 6)]);
}

#[test]
fn a_compmd_components_body_has_its_params_or_its_fallback_when_a_required_one_fails() {
    let text = "---\nmd:\n  inputs:\n    region: string = eu\n---\n\n```compmd component=need {display=contents}\nparams:\n  n: number\n  place: input<string>\n---\nN {{n}} in {{place}}.\n```\n\n:: need[Two] {n=2 place=region}\n\n:: need[Needed] {n=(1 / 0) place=region}\n";
    let (nodes, codes) = nodes_and_codes(text);
    assert_eq!(codes, ["F024 17:23"], "at the division");
    let read: Vec<&Value> = nodes
        .iter()
        .map(|node| &node["children"][0]["value"])
        .collect();
    assert_eq!(
        read,
        [&json!("N 2 in eu."), &json!("Needed")],
        "no box around a `display=contents` body"
    );
}

#[test]
fn an_input_named_in_an_imported_definitions_body_is_f030_and_null() {
    let shelf = "---\nmd:\n  inputs:\n    region: string = north\n  export:\n    names: [shelf]\n---\n\n```compmd component=need\nparams:\n  place: input<string>?\n---\nIn {{place}}.\n```\n\n```compmd component=shelf {display=contents}\n---\n:: need[Needed] {place=region}\n```\n";
    let text = "---\nmd:\n  inputs:\n    region: string = eu\n  import:\n    - from: ./shelf.comp.md\n      names: [shelf]\n---\n\n:: shelf[Shelf]\n";
    let processor = crate::testing::expanded_beside(
        text,
        &[("shelf.comp.md", shelf)],
        &expand::Options::default(),
    );
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert_eq!(
        codes_at(&processor),
        ["F030 18:24"],
        "a definition's body sees no input"
    );
    assert!(tree.contains("\"In .\""), "{tree}");
}

#[test]
fn a_host_component_gets_the_defaults_of_the_params_its_use_doesnt_give() {
    let text = format!(
        "{METER}:: meter[A calm meter] {{code=\"3\"}}\n\n:: meter[A loud one] {{code=\"3\" tone=loud label=\"Loud\"}}\n"
    );
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(
        params(&nodes[0]),
        json!({ "code": "3", "tone": "calm", "steps": 5 })
    );
    assert_eq!(
        params(&nodes[1]),
        json!({ "code": "3", "tone": "loud", "label": "Loud", "steps": 5 })
    );
}

#[test]
fn a_code_renderers_block_renders_with_its_params_render_and_alt() {
    let text = format!("{METER}```meter {{render=both tone=loud alt=\"Three steps\"}}\n3\n```\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    let block = &nodes[0];
    assert_eq!(
        (&block["component"]["name"], &block["render"], &block["alt"]),
        (&json!("meter"), &json!("both"), &json!("Three steps"))
    );
    assert_eq!(
        params(&block["component"]),
        json!({ "controls": ["zoom", "expand"], "code": "3", "tone": "loud", "steps": 5 }),
        "a rendered block's own controls and its code, then the defaults"
    );
}

#[test]
fn a_code_renderers_block_that_cant_render_is_plain_code() {
    let text = "```js component=chart\nexport default function mount() {}\n```\n\n```compmd component=chart signature\nrenders: chart\nparams:\n  title: string\n```\n\n```chart\nA, B\n```\n";
    let (nodes, codes) = nodes_and_codes(text);
    assert_eq!(
        codes,
        ["F010 11:1", "W101 11:1"],
        "no `title`, and no `alt`"
    );
    assert_eq!(
        (
            &nodes[0]["type"],
            &nodes[0]["component"],
            &nodes[0]["value"]
        ),
        (&json!("code"), &Value::Null, &json!("A, B"))
    );
}

#[test]
fn a_host_components_template_slot_is_an_instance_for_each_element() {
    let text = "---\ntasks: [{title: Write}, {title: Build}]\n---\n\n```jsx component=board runtime=react@19\nexport default () => null;\n```\n\n```compmd component=board signature\nparams:\n  rows: array\n  as: name\nslots:\n  default: {each: rows, as: as}\n```\n\n::: board {rows=(md.doc.tasks) as=t}\n**{{t.title}}**\n::: /board\n";
    let (nodes, codes) = nodes_and_codes(text);
    assert_eq!(codes, Vec::<String>::new());
    let instances = nodes[0]["instances"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    let titles: Vec<&Value> = instances
        .iter()
        .map(|instance| &instance["children"][0]["children"][0]["children"][0]["value"])
        .collect();
    assert_eq!(titles, [&json!("Write"), &json!("Build")]);
    assert_eq!(nodes[0]["children"], json!([]));
}

#[test]
fn a_template_slot_whose_list_fails_has_no_instances() {
    let text = "```jsx component=board runtime=react@19\nexport default () => null;\n```\n\n```compmd component=board signature\nparams:\n  rows: array?\n  as: name?\nslots:\n  default: {each: rows, as: as}\n```\n\n::: board {rows=(dyn(1 / 0))}\nA row.\n::: /board\n";
    let (nodes, codes) = nodes_and_codes(text);
    assert_eq!(codes, ["F024 13:18"], "at the division");
    assert_eq!(nodes[0]["instances"], json!([]));
}

#[test]
fn a_host_container_without_a_default_slot_has_its_default_content_after_it() {
    let text = "```jsx component=panel runtime=react@19\nexport default () => null;\n```\n\n```compmd component=panel signature\nslots: [end]\n```\n\n::: panel\nOutside.\n\n:: #end\nInside.\n::: /panel\n";
    let (nodes, codes) = nodes_and_codes(text);
    assert_eq!(codes, ["F006 10:1"]);
    assert_eq!(nodes[0]["children"], json!([]));
    assert_eq!(nodes[0]["slots"][0]["name"], "end");
    assert_eq!(nodes[1]["children"][0]["value"], "Outside.");
}
