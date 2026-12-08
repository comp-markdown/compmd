use crate::host::LoadedRelease;
use crate::parse::ParseOptions;
use crate::processor::Processor;
use crate::resolve::Ambient;
use crate::testing::{codes_at, validated_beside};
use serde_json::json;
use std::collections::HashMap;

/// A shared document exporting `card`.
fn cards(text: &str) -> String {
    format!(
        "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=card\n---\n{text}\n```\n"
    )
}

#[test]
fn a_name_two_imports_give_is_f023_at_each_use() {
    let text = "---\nmd:\n  import:\n    - from: ./a.comp.md\n      names: \"*\"\n    - from: ./b.comp.md\n      names: \"*\"\n---\n\nA :card[ferry] and:\n\n:: card[Tides]\n";
    let (a, b) = (cards("A."), cards("B."));
    let processor = validated_beside(text, &[("a.comp.md", &a), ("b.comp.md", &b)]);
    assert_eq!(codes_at(&processor), ["F023 10:4", "F023 12:4"]);
}

#[test]
fn a_use_of_an_ambient_packs_component_is_w113_when_the_host_asks() {
    let index = "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=tag signature\nparams: {}\n```\n\n```compmd component=plot signature\nrenders: plot\n```\n";
    let packs: HashMap<String, Vec<LoadedRelease>> =
        serde_json::from_value(json!({ "@host/kit": [{
        "version": "1.0.0",
        "files": {
            "package.json": "{\"name\": \"@host/kit\", \"version\": \"1.0.0\"}",
            "index.comp.md": index,
        },
    }] }))
        .expect("packs");
    let ambient = Ambient {
        packs: vec!["@host/kit".parse().expect("a pack's name")],
        report: true,
    };
    let text =
        ":: tag[New]\n\n```plot {alt=\"A plot\"}\n1, 2\n```\n\n```txt\nNo one draws this.\n```\n";
    let processor = Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(HashMap::new(), packs.clone(), &ambient)
        .validate(&[]);
    assert_eq!(codes_at(&processor), ["W113 1:4", "W113 3:4"]);
    let expanded = processor
        .load(crate::testing::context(), (), ())
        .expand(&crate::expand::Options::default());
    let hosts: Vec<(String, bool)> = expanded
        .host_components()
        .into_iter()
        .map(|host| (host.name, host.code.is_empty()))
        .collect();
    assert_eq!(
        hosts,
        [("plot".to_owned(), true), ("tag".to_owned(), true)],
        "the host's own, without code"
    );
    let own = "```compmd component=zplot\nrenders: plot\n---\nA plot of our own.\n```\n\n```plot {alt=\"A plot\"}\n1, 2\n```\n";
    let processor = Processor::new("notes.comp.md", own)
        .parse(&ParseOptions::default())
        .resolve(HashMap::new(), packs, &ambient)
        .validate(&[]);
    assert_eq!(
        codes_at(&processor),
        Vec::<String>::new(),
        "the document's own renderer, before the ambient pack's"
    );
}

#[test]
fn a_packs_component_file_is_its_code_with_the_packs_place() {
    let index = "---\nmd:\n  import:\n    - from: ./Chip.svelte\n      names: \"*\"\n  export:\n    names: [Chip]\n---\n\n```compmd component=Chip signature\nparams: {}\n```\n";
    let packs: HashMap<String, Vec<LoadedRelease>> =
        serde_json::from_value(json!({ "@acme/kit": [{
        "version": "1.0.0",
        "files": {
            "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
            "index.comp.md": index,
            "Chip.svelte": "<span>Chip</span>",
        },
    }] }))
        .expect("packs");
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: [Chip]\n---\n\n:: Chip[New]\n";
    let expanded = Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(HashMap::new(), packs, &Ambient::default())
        .validate(&[])
        .load(crate::testing::context(), (), ())
        .expand(&crate::expand::Options::default());
    assert_eq!(codes_at(&expanded), Vec::<String>::new());
    let hosts: Vec<(String, String, Option<String>)> = expanded
        .host_components()
        .into_iter()
        .map(|host| {
            let place = host.place.map(|place| place.to_string());
            (host.name, host.code, place)
        })
        .collect();
    assert_eq!(
        hosts,
        [(
            "Chip".to_owned(),
            "<span>Chip</span>".to_owned(),
            Some("@acme/kit@1.0.0/Chip.svelte".to_owned())
        )]
    );
}

#[test]
fn a_definition_whose_body_leads_back_to_it_is_f019_where_the_cycle_closes() {
    let text = "```compmd component=ping\n---\n:: pong[Pong]\n```\n\n```compmd component=pong\n---\n:: ping[Ping]\n```\n\n````compmd component=score\nrenders: score\n---\n```score {alt=\"Again\"}\nC D E\n```\n````\n\n:: ping[Start]\n";
    let processor = validated_beside(text, &[]);
    assert_eq!(codes_at(&processor), ["F019 8:4", "F019 14:4"]);
}

#[test]
fn a_block_whose_renderer_is_ambiguous_is_f023_and_leads_nowhere() {
    let renderer = |name: &str| {
        format!(
            "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component={name}\nrenders: plot\n---\nA plot.\n```\n"
        )
    };
    let text = "---\nmd:\n  import:\n    - from: ./a.comp.md\n      names: \"*\"\n    - from: ./b.comp.md\n      names: \"*\"\n---\n\n````compmd component=chart\n---\n```plot {alt=\"Tides\"}\n1, 2\n```\n````\n\n:: chart[Tides]\n";
    let (a, b) = (renderer("aplot"), renderer("bplot"));
    let processor = validated_beside(text, &[("a.comp.md", &a), ("b.comp.md", &b)]);
    assert_eq!(codes_at(&processor), ["F023 12:1"], "and no F019");
}
