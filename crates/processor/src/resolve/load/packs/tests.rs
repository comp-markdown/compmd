use crate::host::LoadedRelease;
use crate::parse::ParseOptions;
use crate::processor::Processor;
use crate::resolve::Ambient;
use crate::testing::codes_at;
use serde_json::{Value, json};
use std::collections::HashMap;

/// A release of `@acme/kit` whose `package.json` is `manifest` and whose document exports `chip`, written as `export`
/// says.
fn kit(version: &str, manifest: &Value, export: &str) -> Value {
    json!({
        "version": version,
        "files": {
            "package.json": manifest.to_string(),
            "index.comp.md": format!("---\nmd:\n  export:\n{export}    names: \"*\"\n---\n\n```compmd component=chip\n---\nA chip.\n```\n"),
        },
    })
}

fn codes_with(text: &str, releases: &[Value]) -> Vec<String> {
    let packs: HashMap<String, Vec<LoadedRelease>> =
        serde_json::from_value(json!({ "@acme/kit": releases })).expect("packs");
    let processor = Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(HashMap::new(), packs, &Ambient::default())
        .validate(&[]);
    codes_at(&processor)
}

fn manifest(name: &str, version: &str) -> Value {
    json!({ "name": name, "version": version })
}

#[test]
fn a_compmd_pack_is_never_fetched_unless_the_host_gives_it() {
    let text = "---\nmd:\n  import:\n    - from: \"@compmd/charts@1\"\n      names: \"*\"\n---\n";
    assert_eq!(codes_with(text, &[]), ["F026 4:13"]);
}

#[test]
fn integrity_pins_an_exact_version_and_a_release_that_doesnt_match_is_dropped() {
    let releases = [kit("1.4.2", &manifest("@acme/kit", "1.4.2"), "")];
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      integrity: sha512-BBB\n      names: [chip]\n    - from: \"@acme/kit@1.4.2\"\n      integrity: sha512-XXX\n      names: [{ name: chip, as: pinned }]\n---\n";
    assert_eq!(codes_with(text, &releases), ["F009 5:18", "F035 8:18"]);
}

#[test]
fn a_release_matching_its_integrity_is_imported() {
    let integrity = format!("sha512-{}==", "A".repeat(86));
    let mut release = kit("1.4.2", &manifest("@acme/kit", "1.4.2"), "");
    release["integrity"] = json!(integrity);
    let text = format!(
        "---\nmd:\n  import:\n    - from: \"@acme/kit@1.4.2\"\n      integrity: {integrity}\n      names: [chip]\n---\n\n:: chip[New]\n"
    );
    assert_eq!(codes_with(&text, &[release]), Vec::<String>::new());
}

#[test]
fn a_release_whose_package_json_names_another_pack_isnt_the_one_imported() {
    let releases = [kit("1.4.2", &manifest("@other/kit", "1.4.2"), "")];
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1.4.2\"\n      names: \"*\"\n---\n";
    assert_eq!(codes_with(text, &releases), ["F026 4:13"]);
}

#[test]
fn a_packs_export_names_its_package_json_or_is_f022() {
    let releases = [kit(
        "1.4.2",
        &manifest("@acme/kit", "1.4.2"),
        "    pack: \"@acme/kit\"\n    version: \"1.4.0\"\n",
    )];
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1.4.2\"\n      names: \"*\"\n---\n";
    assert_eq!(codes_with(text, &releases), ["F022 3:3"]);
}

#[test]
fn a_pack_loads_by_the_spec_version_it_is_written_for() {
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1.4.2\"\n      names: [chip]\n---\n\n:: chip[New]\n";
    let written_for = |spec: Value| {
        let manifest =
            json!({ "name": "@acme/kit", "version": "1.4.2", "compmd": { "spec": spec } });
        codes_with(text, &[kit("1.4.2", &manifest, "")])
    };
    assert_eq!(written_for(json!("1.0")), Vec::<String>::new());
    assert_eq!(written_for(json!("1.3")), ["W110 4:13"]);
    assert_eq!(written_for(json!("2.0")), ["F026 4:13"]);
    assert_eq!(written_for(json!("next")), ["F026 4:13"]);
}

#[test]
fn a_need_that_isnt_a_range_is_skipped() {
    let needs =
        json!({ "name": "@acme/kit", "version": "1.4.2", "peerDependencies": { "solid-js": 1 } });
    let releases = [kit("1.4.2", &needs, "")];
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1.4.2\"\n      names: \"*\"\n---\n";
    assert_eq!(codes_with(text, &releases), Vec::<String>::new());
}
