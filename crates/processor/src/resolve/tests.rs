use super::*;
use crate::host::LoadedRelease;
use crate::parse::{ParseOptions, parse_document};
use serde_json::{Value, json};
use std::collections::HashMap;

mod components;
mod edits;
mod fonts;
mod packs;
mod reparse;

/// The packs of a registry, by name, from JSON.
fn packs_of(packs: Value) -> HashMap<String, Vec<LoadedRelease>> {
    serde_json::from_value(packs).expect("packs")
}

/// `input.comp.md` among `files` resolved, with `packs` (as JSON) and the `ambient` packs.
fn resolved(files: &[(&str, &str)], packs: Value, ambient: &[&str]) -> Resolution {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    let packs = packs_of(packs);
    let text = &files["input.comp.md"];
    let ambient = Ambient {
        packs: ambient
            .iter()
            .map(|pack| pack.parse().expect("a pack's name"))
            .collect(),
        report: false,
    };
    let parsed = parse_document(text, &ParseOptions::default());
    let store = Store {
        files: &files,
        packs: &packs,
        props: &(),
    };
    let host = Host {
        ambient: &ambient,
        policy: &Policy::default(),
    };
    resolve_document(
        "input.comp.md",
        text.clone(),
        parsed,
        store,
        host,
        &mut Parses::default(),
    )
}

/// The component `name` stands for in the processed document.
fn bound<'r>(resolved: &'r Resolution, name: &str) -> &'r Component {
    let main = resolved.document(resolved.main);
    let Some(Binding::Component(id, _)) = main.names.get(name) else {
        panic!("`{name}` is bound");
    };
    resolved.component(*id)
}
