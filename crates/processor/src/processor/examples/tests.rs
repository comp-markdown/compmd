use super::{Place, Stage};
use crate::diagnostic::{Code, Diagnostic, Location, Stage as DiagnosticStage};
use crate::parse::TextEdit;
use crate::processor::{Expanded, Processor};
use crate::testing::{codes_at, context, expanded, validated};
use crate::{Language, expand};
use serde_json::Value;

mod places;
mod signatures;
mod stages;

/// The tree of the example shown at the document's top-level node `index`.
fn example_at(processor: &Processor<Expanded>, index: usize) -> Value {
    serde_json::to_value(processor.expanded()).expect("a tree")["children"][index]["document"]
        .clone()
}

const INDENTED: &str = "- In a list item:\n\n  ```compmd {render=output}\n  ::: box {pading=m}\n  Tide at {{md.doc.missing}}.\n  ::: /box\n  ```\n";

#[test]
fn an_examples_tree_has_its_number_and_origins_in_the_document() {
    let text = "Intro.\n\n````compmd {render=both}\n```jsx component=panel runtime=react@19\nexport default () => null;\n```\n\n```compmd component=panel signature\nslots: [default, end]\n```\n\n::: panel\nLeft.\n\n:: #end\nRight.\n::: /panel\n````\n";
    let options = expand::Options {
        origins: true,
        ..expand::Options::default()
    };
    let processor = expanded(text, &options);
    let example = example_at(&processor, 1);
    assert_eq!(example["example"], 1);
    let panel = example["children"]
        .as_array()
        .and_then(|nodes| {
            nodes
                .iter()
                .find(|node| node["type"] == "componentContainer")
        })
        .unwrap_or_else(|| panic!("a panel: {example:#}"));
    assert_eq!(panel["origin"]["start"]["line"], 12, "{panel:#}");
    assert_eq!(panel["slots"][0]["origin"]["start"]["line"], 15);
}

#[test]
fn an_example_inside_an_example_shows_its_source() {
    let text =
        "````compmd {render=both}\nOutside.\n\n```compmd {render=output}\nInside.\n```\n````\n";
    assert_eq!(codes_at(&validated(text)), ["W123 4:1"]);
}

#[test]
fn an_examples_host_components_and_sources_are_the_documents_too() {
    let text = "````compmd {render=output}\n---\nmd:\n  data:\n    - from: host:tides\n      as: tides\n---\n```jsx component=chart runtime=react@19\nexport default () => null;\n```\n\n:: chart[Tides]\n````\n";
    let sources = validated(text).sources(&context());
    assert_eq!(sources.host, ["tides"]);
    let processor = expanded(text, &expand::Options::default());
    let [chart] = processor.host_components().try_into().expect("one");
    assert_eq!(
        (chart.name.as_str(), chart.language, chart.example),
        ("chart", Some(Language::Jsx), Some(1))
    );
}
