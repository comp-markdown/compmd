use crate::context::RenderContext;
use crate::diagnostic::{Code, Diagnostic};
use crate::host::{LoadedRelease, NeededPack};
use crate::policy::Policy;
use crate::processor::HostComponent;
use crate::{Ambient, ParseOptions, Processor, expand};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::rc::Rc;

mod needs;
mod spec_versions;
mod unavailable;
mod versions;

/// A release of the pack `name` with one JS component, `component`, naming `peers`.
fn pack(name: &str, version: &str, component: &str, peers: Value) -> Value {
    let mut manifest = json!({ "name": name, "version": version });
    manifest["peerDependencies"] = peers;
    let index = format!(
        "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```js component={component}\nexport default () => {{}};\n```\n\n```compmd component={component} signature\nparams: {{}}\n```\n"
    );
    json!({ "version": version, "files": { "package.json": manifest.to_string(), "index.comp.md": index } })
}

/// A release of the library pack `name`, its `compmd` field `compmd`, naming `peers`.
fn library(name: &str, version: &str, compmd: Value, peers: Value) -> Value {
    let mut manifest = json!({ "name": name, "version": version });
    manifest["compmd"] = compmd;
    manifest["peerDependencies"] = peers;
    json!({ "version": version, "files": { "package.json": manifest.to_string(), "dist/index.js": "export {};" } })
}

struct ProcessedCase {
    components: Vec<HostComponent>,
    diagnostics: Vec<Diagnostic>,
    needed: Vec<NeededPack>,
}

/// A document importing every pack of `imports` (`("@acme/charts@1", "chart")`) and using its component, since only
/// the components a document uses are listed with their libraries, with `packs` and `policy`.
fn processed(imports: &[(&str, &str)], packs: Value, policy: Value) -> ProcessedCase {
    let uses: String = imports
        .iter()
        .flat_map(|(_, component)| [":: ", component, "[", component, "]\n\n"])
        .collect();
    let imports: String = imports
        .iter()
        .flat_map(|(from, _)| ["    - from: \"", from, "\"\n      names: \"*\"\n"])
        .collect();
    let text = format!("---\nmd:\n  import:\n{imports}---\n\n{uses}");
    let packs: HashMap<String, Vec<LoadedRelease>> = serde_json::from_value(packs).expect("packs");
    let policy: Policy = serde_json::from_value(policy).expect("a policy");
    let context = RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::new(),
    };
    let validated = Processor::new("a.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve_with((), packs, &Ambient::default(), &policy)
        .validate(&[]);
    let needed = validated.sources(&context).packs;
    let expanded = validated
        .load(context, (), ())
        .expand(&expand::Options::default());
    ProcessedCase {
        components: expanded.host_components(),
        diagnostics: expanded.diagnostics().to_vec(),
        needed,
    }
}

/// Each component's libraries as `name: pack@version`, nested ones after `>`.
fn chosen(processed: &ProcessedCase) -> Value {
    fn named(
        libraries: &std::collections::BTreeMap<String, crate::processor::LibraryModule>,
    ) -> Vec<String> {
        libraries
            .iter()
            .flat_map(|(name, module)| {
                let own = format!("{name}: {}", module.place);
                std::iter::once(own.clone()).chain(
                    named(&module.libraries)
                        .into_iter()
                        .map(move |inner| format!("{own} > {inner}")),
                )
            })
            .collect()
    }
    processed
        .components
        .iter()
        .map(|component| (component.name.clone(), json!(named(&component.libraries))))
        .collect::<serde_json::Map<_, _>>()
        .into()
}

fn messages(processed: &ProcessedCase) -> Vec<String> {
    processed
        .diagnostics
        .iter()
        .inspect(|diagnostic| assert_eq!(diagnostic.code, Code::W121, "{}", diagnostic.message))
        .map(|diagnostic| diagnostic.message.clone())
        .collect()
}
