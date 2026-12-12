//! The request `process`, `sources` and an open document take, and what `process` and `sources` give: JSON
//! (`camelCase`), as `src/index.ts` types it.

use crate::host_data::{HostData, declared};
use compmd::analysis::ComponentProps;
use compmd::context::{RenderContext, parse_time};
use compmd::diagnostic::{Diagnostic, Mode};
use compmd::expand::Options;
use compmd::host::{
    CacheKey, DeclarationError, LoadedRelease, Objects, RemoteResponse, Time, TypeDeclaration,
    WithPending,
};
use compmd::policy::Policy;
use compmd::processor::{Expanded, Validated};
use compmd::{AllowedOrigins, Ambient, ParseOptions, Processor, expanded, tree};
use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::{Map, Value as Json};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::rc::Rc;

/// A document to process, with everything it needs.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    /// The processed document's path in `files`.
    path: String,
    /// The files of the document's root folder by their `/`-separated paths.
    #[serde(default)]
    files: HashMap<String, String>,
    /// Whether the document is opened as plain Markdown, a `.md` file: CompMD only with an `md` key (spec §2).
    #[serde(default)]
    plain_markdown: bool,
    /// The registry's packs, by name.
    #[serde(default)]
    packs: HashMap<String, Vec<LoadedRelease>>,
    /// Packs every document imports, at the lowest priority (spec §6.3).
    #[serde(default)]
    ambient: Vec<compmd::pack::PackName>,
    /// Whether to report each use of a name from an ambient pack (W113).
    #[serde(default)]
    report_ambient: bool,
    /// The host's policy for packs: those it lists with their trust, which it allows, denies and left out.
    #[serde(default)]
    policy: Policy,
    /// The origins remote data may come from, or `"any"`: every origin, for a host's own documents (spec §15).
    #[serde(default, deserialize_with = "allowed_origins")]
    allowed_origins: AllowedOrigins,
    /// Remote data fetched beforehand, by URL.
    #[serde(default)]
    remote: HashMap<String, RemoteResponse>,
    /// The host's data, by source without `host:`.
    #[serde(default)]
    host: HashMap<String, Json>,
    /// The host's object types (spec §8.6), when it gives `host:` sources as objects.
    #[serde(default)]
    types: Option<Vec<TypeDeclaration>>,
    /// The type of each `host:` source it gives as objects, by the source's name.
    #[serde(default)]
    sources: BTreeMap<String, String>,
    /// The render time, RFC 3339.
    #[serde(deserialize_with = "time")]
    now: i128,
    /// The processor's time zone: an IANA name, or `UTC`, the default.
    #[serde(default = "utc")]
    tz: String,
    /// The values given for the document's inputs, by name.
    #[serde(default)]
    inputs: Map<String, Json>,
    /// The values given for each example's inputs (spec §7.8), by its number, then by name.
    #[serde(default)]
    example_inputs: HashMap<usize, Map<String, Json>>,
    /// What a tool asks of the expanded tree beyond what a renderer needs.
    #[serde(flatten)]
    tool: ToolTree,
    /// `lenient` (the default) or `strict`, in which any `F` diagnostic fails processing (spec §10.1).
    #[serde(default)]
    mode: Mode,
    /// What the host is still getting (spec §6.4, §8.6).
    #[serde(default)]
    pending: PendingSources,
}

/// What a tool (a preview, the Developer Tools) asks of the expanded tree beyond what a renderer needs.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ToolTree {
    /// Whether expanded nodes carry their origins (spec §12.3).
    #[serde(default)]
    origins: bool,
    /// Whether the tree has the examples of the document's definitions, each where its definition is written, as a
    /// tool shows them (spec §7.3, §12.3).
    #[serde(default)]
    definition_examples: bool,
    /// Whether the root lists the examples of the components the document uses that other documents define, as a
    /// tool's list of components shows them (`componentExamples`, spec §12.3).
    #[serde(default)]
    component_examples: bool,
}

/// The packs, remote URLs and `host:` sources the host is still getting: their uses render their fallbacks marked
/// as pending, and their data is its `fallback` or `null`, without F026.
#[derive(Debug, Default, Deserialize)]
struct PendingSources {
    #[serde(default)]
    packs: HashSet<String>,
    #[serde(default)]
    remote: HashSet<String>,
    #[serde(default)]
    host: HashSet<String>,
}

/// What processing gave.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProcessOutput<'a> {
    parse: &'a tree::Root,
    expanded: &'a expanded::Root,
    diagnostics: &'a [Diagnostic],
    /// Whether processing failed: in strict mode, on any `F` diagnostic. The trees are there either way.
    failed: bool,
    /// The final URL or path of each data import, which a cached copy is kept by (spec §8.6).
    cache_keys: Vec<CacheKey>,
    /// What the render treated as pending, of what the request said is.
    pending: compmd::host::PendingResources,
}

/// A request's document through stage 3, with what loading and expanding it take.
pub(crate) struct PreparedRequest {
    /// The document's text.
    pub(crate) text: String,
    pub(crate) validated: Processor<Validated>,
    pub(crate) context: RenderContext,
    remote: WithPending<HashMap<String, RemoteResponse>>,
    pub(crate) host: HostData,
    options: Options,
    /// The values given for each example's inputs, by its number.
    example_inputs: HashMap<usize, Map<String, Json>>,
}

/// Why a request can't be processed.
#[derive(Debug, thiserror::Error)]
pub(crate) enum Error {
    /// The text isn't a request.
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    /// `path` isn't one of `files`.
    #[error("`{0}` isn't one of the request's files")]
    NoDocument(String),
    /// A metadata path, or a key to rename it to, that isn't one.
    #[error(transparent)]
    Path(#[from] compmd::path_references::PathError),
    /// The host's declarations of object types, with their mistakes (spec §8.6).
    #[error("the host's object types are refused: {}", .0.iter().map(ToString::to_string).collect::<Vec<_>>().join("; "))]
    Declarations(Vec<DeclarationError>),
}

/// Runs stages 1 to 4b on the request in `json`, its components analysed by `reader` and the host's objects read from
/// `objects`: `{parse, expanded, diagnostics, failed, cacheKeys, pending}`.
pub(crate) fn process_request(
    json: &str,
    time: Rc<dyn Time>,
    reader: Rc<dyn ComponentProps>,
    objects: Option<Rc<dyn Objects>>,
) -> Result<String, Error> {
    let processor = prepare(json, time, reader, objects)?.expand();
    let processed = ProcessOutput {
        parse: processor.tree(),
        expanded: processor.expanded(),
        diagnostics: processor.diagnostics(),
        failed: processor.failed(),
        cache_keys: processor.cache_keys(),
        pending: processor.pending(),
    };
    Ok(serde_json::to_string(&processed)?)
}

/// What the frontmatter of the request in `json` gives its render: `{doc, settings, data, inputs}`.
pub(crate) fn frontmatter(json: &str, time: Rc<dyn Time>) -> Result<String, Error> {
    let processor = prepare(json, time, Rc::new(()), None)?.expand();
    Ok(serde_json::to_string(&processor.frontmatter())?)
}

/// The components the request's document in `json` can name, and the names it uses that stand for none:
/// `{groups, unknown}`.
pub(crate) fn components(json: &str, time: Rc<dyn Time>) -> Result<String, Error> {
    let processor = prepare(json, time, Rc::new(()), None)?.expand();
    Ok(serde_json::to_string(&processor.components())?)
}

/// The remote and `host:` sources a render of the request in `json` needs, and the packs it has no release of:
/// `{remote, host, packs}`.
pub(crate) fn sources(json: &str, time: Rc<dyn Time>) -> Result<String, Error> {
    let prepared = prepare(json, time, Rc::new(()), None)?;
    let needed = prepared.validated.sources(&prepared.context);
    Ok(serde_json::to_string(&needed)?)
}

/// The newest of `versions` that `range` takes, as the processor reads an import's version or range; versions that
/// aren't semver are skipped.
pub(crate) fn newest_matching(range: &str, versions: &[String]) -> Option<String> {
    let versions: Vec<semver::Version> = versions
        .iter()
        .filter_map(|version| semver::Version::parse(version).ok())
        .collect();
    compmd::host::newest_matching(range, &versions).map(ToString::to_string)
}

/// The request in `json` through stage 3, its components analysed by `reader`, its `host:` sources' objects read from
/// `objects`.
pub(crate) fn prepare(
    json: &str,
    time: Rc<dyn Time>,
    reader: Rc<dyn ComponentProps>,
    objects: Option<Rc<dyn Objects>>,
) -> Result<PreparedRequest, Error> {
    let request: Request = serde_json::from_str(json)?;
    request.prepare(time, reader, objects)
}

impl Request {
    fn prepare(
        self,
        time: Rc<dyn Time>,
        reader: Rc<dyn ComponentProps>,
        objects: Option<Rc<dyn Objects>>,
    ) -> Result<PreparedRequest, Error> {
        let types = declared(self.types.as_deref(), &self.sources).map_err(Error::Declarations)?;
        let text = self
            .files
            .get(&self.path)
            .cloned()
            .ok_or_else(|| Error::NoDocument(self.path.clone()))?;
        let ambient = Ambient {
            packs: self.ambient,
            report: self.report_ambient,
        };
        let PendingSources {
            packs: pending_packs,
            remote: pending_remote,
            host: pending_host,
        } = self.pending;
        let packs = WithPending {
            held: self.packs,
            pending: pending_packs,
        };
        let parsed = Processor::new(self.path, text.as_str())
            .parse(&ParseOptions {
                plain_markdown: self.plain_markdown,
                ..ParseOptions::default()
            })
            .analysing(reader);
        let parsed = match types {
            Some(types) => parsed.declaring(types),
            None => parsed,
        };
        let validated = parsed
            .resolve_with(self.files, packs, &ambient, &self.policy)
            .validate(&self.allowed_origins);
        Ok(PreparedRequest {
            text,
            validated,
            context: RenderContext {
                now: self.now,
                tz: self.tz,
                time,
                inputs: self.inputs,
            },
            remote: WithPending {
                held: self.remote,
                pending: pending_remote,
            },
            host: HostData {
                data: WithPending {
                    held: self.host,
                    pending: pending_host,
                },
                objects,
            },
            options: Options {
                origins: self.tool.origins,
                mode: self.mode,
                definition_examples: self.tool.definition_examples,
                component_examples: self.tool.component_examples,
                ..Options::default()
            },
            example_inputs: self.example_inputs,
        })
    }
}

impl PreparedRequest {
    /// Stages 4a and 4b, with each example's input values given.
    pub(crate) fn expand(self) -> Processor<Expanded> {
        let processor = self
            .validated
            .load(self.context, self.remote, self.host)
            .expand(&self.options);
        self.example_inputs
            .into_iter()
            .fold(processor, |processor, (example, inputs)| {
                processor.example_inputs(example, inputs)
            })
    }
}

fn utc() -> String {
    "UTC".to_string()
}

fn time<'de, D: Deserializer<'de>>(deserializer: D) -> Result<i128, D::Error> {
    let text = String::deserialize(deserializer)?;
    parse_time(&text).ok_or_else(|| D::Error::custom(format!("`{text}` isn't an RFC 3339 time")))
}

/// `allowedOrigins`: a list of origins, or `"any"`, every origin.
fn allowed_origins<'de, D: Deserializer<'de>>(deserializer: D) -> Result<AllowedOrigins, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum WrittenOrigins {
        Listed(Vec<String>),
        Every(String),
    }
    match WrittenOrigins::deserialize(deserializer)? {
        WrittenOrigins::Listed(origins) => Ok(AllowedOrigins::Listed(origins)),
        WrittenOrigins::Every(any) if any == "any" => Ok(AllowedOrigins::Every),
        WrittenOrigins::Every(other) => Err(D::Error::custom(format!(
            "`allowedOrigins` is a list of origins or `\"any\"`, not `{other}`"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn request(value: &Json) -> Request {
        serde_json::from_value(value.clone()).expect("a request")
    }

    #[test]
    fn requests_need_a_time_and_their_document() {
        let late = process_request(
            r#"{"path": "a", "now": "yesterday"}"#,
            Rc::new(()),
            Rc::new(()),
            None,
        )
        .expect_err("an error");
        assert!(
            late.to_string()
                .contains("`yesterday` isn't an RFC 3339 time")
        );
        let missing = json!({ "path": "a.comp.md", "now": "2026-10-22T09:00:00Z" }).to_string();
        let error =
            process_request(&missing, Rc::new(()), Rc::new(()), None).expect_err("an error");
        assert_eq!(
            error.to_string(),
            "`a.comp.md` isn't one of the request's files"
        );
        assert!(sources(&missing, Rc::new(())).is_err());
        assert!(frontmatter(&missing, Rc::new(())).is_err());
        assert!(components(&missing, Rc::new(())).is_err());
    }

    #[test]
    fn a_request_gives_its_components() {
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": "```compmd component=note\n---\nN.\n```\n\n:: note[]\n:: gone[]\n" },
            "now": "2026-10-22T09:00:00Z"
        });
        let given: Json = serde_json::from_str(
            &components(&request.to_string(), Rc::new(())).expect("components"),
        )
        .expect("JSON");
        assert_eq!(given["groups"][0]["components"][0]["name"], "note");
        assert_eq!(given["unknown"][0]["name"], "gone");
    }

    #[test]
    fn a_request_gives_its_frontmatter() {
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": "---\ntitle: T\nmd:\n  data:\n    - from: ./n.json\n      as: n\n---\n", "n.json": "[1, 2]" },
            "now": "2026-10-22T09:00:00Z"
        });
        let given: Json = serde_json::from_str(
            &frontmatter(&request.to_string(), Rc::new(())).expect("frontmatter"),
        )
        .expect("JSON");
        assert_eq!(given["doc"]["title"], "T");
        assert_eq!(given["data"][0]["value"], json!([1, 2]));
    }

    #[test]
    fn a_request_gives_both_trees_and_the_diagnostics() {
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": "Hello {{md.input.who}}\n\n:: nope[N]\n" },
            "now": "2026-10-22T09:00:00Z",
            "origins": true
        });
        let processed: Json = serde_json::from_str(
            &process_request(&request.to_string(), Rc::new(()), Rc::new(()), None)
                .expect("processed"),
        )
        .expect("JSON");
        assert_eq!(processed["parse"]["children"][0]["type"], "paragraph");
        assert_eq!(processed["expanded"]["children"][0]["type"], "paragraph");
        assert!(processed["expanded"]["children"][0]["origin"].is_object());
        assert!(
            processed["diagnostics"]
                .as_array()
                .is_some_and(|d| !d.is_empty())
        );
    }

    #[test]
    fn a_tool_asks_for_definitions_examples() {
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": "```compmd component=note\nexamples:\n  - \":: note[N]\"\n---\nA note.\n```\n" },
            "now": "2026-10-22T09:00:00Z",
            "definitionExamples": true
        });
        let processed: Json = serde_json::from_str(
            &process_request(&request.to_string(), Rc::new(()), Rc::new(()), None)
                .expect("processed"),
        )
        .expect("JSON");
        let example = &processed["expanded"]["children"][0];
        assert_eq!(
            (&example["value"], &example["render"]),
            (&json!(":: note[N]"), &json!("both"))
        );
    }

    #[test]
    fn a_tool_asks_for_the_imported_components_examples() {
        let kit = "---\nmd:\n  export:\n    names: [note]\n---\n\n```compmd component=note\nexamples:\n  - \":: note[N]\"\n---\nA note.\n```\n";
        let processed: Json = serde_json::from_str(
            &process_request(
                &json!({
                    "path": "a.comp.md",
                    "files": {
                        "a.comp.md": "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [note]\n---\n\n:: note[Hi]\n",
                        "kit.comp.md": kit
                    },
                    "now": "2026-10-22T09:00:00Z",
                    "componentExamples": true
                })
                .to_string(),
                Rc::new(()),
                Rc::new(()),
                None,
            )
            .expect("processed"),
        )
        .expect("JSON");
        assert_eq!(
            processed["expanded"]["componentExamples"]["note"][0]["source"],
            ":: note[N]"
        );
    }

    #[test]
    fn requests_map_to_the_processors_parts() {
        let request = request(&json!({
            "path": "a.comp.md",
            "packs": { "@acme/kit": [{ "version": "1.0.0", "files": {} }] },
            "ambient": ["@acme/kit"],
            "reportAmbient": true,
            "remote": { "https://a.org/x.json": { "text": "{}", "contentType": "application/json" } },
            "host": { "tasks": [] },
            "now": "1970-01-01T00:00:01Z",
            "tz": "Europe/Berlin",
            "inputs": { "region": "us" }
        }));
        assert_eq!(
            request.packs["@acme/kit"][0].release.version.to_string(),
            "1.0.0"
        );
        assert!(request.report_ambient);
        assert_eq!(
            request.remote["https://a.org/x.json"]
                .content_type
                .as_deref(),
            Some("application/json")
        );
        assert_eq!(request.host["tasks"], json!([]));
        let context = Request {
            files: HashMap::from([("a.comp.md".into(), String::new())]),
            ..request
        }
        .prepare(Rc::new(()), Rc::new(()), None)
        .expect("prepared")
        .context;
        assert_eq!(context.now, 1_000_000_000);
        assert_eq!(context.tz, "Europe/Berlin");
        assert_eq!(context.inputs["region"], "us");
        let defaults = self::request(&json!({ "path": "a", "now": "2026-10-22T09:00:00Z" }));
        assert_eq!(defaults.tz, "UTC");
        assert!(
            !defaults.tool.origins
                && !defaults.tool.definition_examples
                && !defaults.tool.component_examples
        );
    }

    #[test]
    fn an_examples_input_values_are_its_own() {
        let text = "---\nmd:\n  inputs:\n    live: boolean = false\n---\n\nLive: {{md.input.live}}.\n\n```compmd {render=output}\n---\nmd:\n  inputs:\n    live: boolean = false\n---\nLive: {{md.input.live}}.\n```\n";
        let processed = process_request(
            &json!({
                "path": "a.comp.md",
                "files": { "a.comp.md": text },
                "now": "2026-10-22T09:00:00Z",
                "exampleInputs": { "1": { "live": true } }
            })
            .to_string(),
            Rc::new(()),
            Rc::new(()),
            None,
        )
        .expect("processed");
        let processed: Json = serde_json::from_str(&processed).expect("JSON");
        let children = &processed["expanded"]["children"];
        assert_eq!(
            children[0]["children"][0]["value"], "Live: false.",
            "the document's own"
        );
        assert_eq!(
            children[1]["document"]["children"][0]["children"][0]["value"],
            "Live: true."
        );
        assert_eq!(children[1]["document"]["inputs"]["live"]["value"], true);
    }

    #[test]
    fn what_the_host_is_still_getting_is_pending_and_said_so() {
        let text = "---\nmd:\n  import:\n    - from: \"@kit/charts@1\"\n      names: [chart]\n  data:\n    - from: https://a.org/x.json\n      as: x\n    - from: host:tasks\n      as: tasks\n---\n\n:: chart[Sales]\n";
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": text },
            "allowedOrigins": ["https://a.org"],
            "now": "2026-10-22T09:00:00Z",
            "pending": { "packs": ["@kit/charts"], "remote": ["https://a.org/x.json"], "host": ["tasks"] }
        });
        let processed: Json = serde_json::from_str(
            &process_request(&request.to_string(), Rc::new(()), Rc::new(()), None)
                .expect("processed"),
        )
        .expect("JSON");
        assert_eq!(processed["diagnostics"], json!([]));
        assert_eq!(
            processed["expanded"]["children"][0]["type"],
            "componentPending"
        );
        assert_eq!(
            processed["pending"],
            json!({ "packs": ["@kit/charts"], "remote": ["https://a.org/x.json"], "host": ["tasks"] })
        );
    }

    #[test]
    fn a_host_may_allow_every_origin() {
        let text = "---\nmd:\n  data:\n    - from: https://a.org/x.json\n      as: x\n---\n\n{{md.data.x.v}}\n";
        let processed = |allowed: Json| -> Result<Json, String> {
            let request = json!({
                "path": "a.comp.md",
                "files": { "a.comp.md": text },
                "allowedOrigins": allowed,
                "remote": { "https://a.org/x.json": { "text": "{\"v\": \"fetched\"}" } },
                "now": "2026-10-22T09:00:00Z"
            });
            process_request(&request.to_string(), Rc::new(()), Rc::new(()), None)
                .map(|text| serde_json::from_str(&text).expect("JSON"))
                .map_err(|error| error.to_string())
        };
        let every = processed(json!("any")).expect("processed");
        assert_eq!(every["diagnostics"], json!([]));
        assert_eq!(
            every["expanded"]["children"][0]["children"][0]["value"],
            "fetched"
        );
        let none = processed(json!([])).expect("processed");
        assert_eq!(none["diagnostics"][0]["code"], "F028");
        let wrong = processed(json!("all")).expect_err("refused");
        assert!(wrong.contains("a list of origins or `\"any\"`"), "{wrong}");
    }

    #[test]
    fn a_request_gives_host_sources_as_objects_of_its_types() {
        use compmd::host::ReadError;

        struct Library;
        impl Objects for Library {
            fn field(&self, _ty: &str, _id: &str, field: &str) -> Result<Option<Json>, ReadError> {
                Ok((field == "title").then(|| json!("Dune")))
            }
        }
        let text = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n---\n\n{{md.data.book.title}} :value[x]{of=(md.data.book == \"b1\")}\n";
        let request = |types: Json| {
            json!({
                "path": "a.comp.md",
                "files": { "a.comp.md": text },
                "host": { "book": { "$object": "Book", "id": "b1" } },
                "types": types,
                "sources": { "book": "Book" },
                "now": "2026-10-22T09:00:00Z"
            })
            .to_string()
        };
        let book = json!([{ "id": "Book", "label": "Book", "fields": [{ "id": "title", "label": "Title", "type": "string" }] }]);
        let processed: Json = serde_json::from_str(
            &process_request(
                &request(book),
                Rc::new(()),
                Rc::new(()),
                Some(Rc::new(Library)),
            )
            .expect("processed"),
        )
        .expect("JSON");
        assert_eq!(
            processed["expanded"]["children"][0]["children"][0]["value"],
            "Dune x"
        );
        assert_eq!(
            processed["diagnostics"][0]["code"], "F024",
            "`==` with a string, refused when checked"
        );
        let refused = process_request(
            &request(json!([{ "id": "map", "label": "Map", "fields": [] }])),
            Rc::new(()),
            Rc::new(()),
            None,
        )
        .expect_err("refused");
        assert!(
            refused
                .to_string()
                .starts_with("the host's object types are refused: `map`"),
            "{refused}"
        );
    }

    #[test]
    fn the_newest_matching_version_skips_what_isnt_semver() {
        let versions = ["1.0.0", "1.3.0", "latest", "2.0.0"].map(String::from);
        assert_eq!(newest_matching("1", &versions).as_deref(), Some("1.3.0"));
        assert_eq!(newest_matching("^3", &versions), None);
    }

    #[test]
    fn sources_list_what_the_host_fetches() {
        let text = "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/mermaid@1.2.0\"\n      integrity: sha512-m\n      names: [diagram]\n  data:\n    - from: https://status.example.org/{{md.input.region}}.json\n      as: status\n    - from: host:tasks?open=true\n      as: tasks\n  inputs:\n    region: eu | us = eu\n---\nText.\n";
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": text },
            "allowedOrigins": ["https://status.example.org"],
            "now": "2026-10-22T09:00:00Z",
            "inputs": { "region": "us" }
        });
        let needed: Json =
            serde_json::from_str(&sources(&request.to_string(), Rc::new(())).expect("sources"))
                .expect("JSON");
        assert_eq!(
            needed,
            json!({
                "remote": ["https://status.example.org/us.json"],
                "host": ["tasks?open=true"],
                "disallowed": [],
                "packs": [{ "pack": "@kit/mermaid", "range": "1.2.0", "integrity": "sha512-m" }]
            })
        );
    }

    #[test]
    fn strict_mode_fails_on_an_error_and_keys_name_each_source() {
        let text = "---\nmd:\n  data:\n    - from: ./missing.json\n      as: gone\n    - from: https://status.example.org/{{md.input.region}}.json\n      as: status\n  inputs:\n    region: eu | us = eu\n---\nText.\n";
        let processed = |mode: &str| -> Json {
            let request = json!({
                "path": "a.comp.md",
                "files": { "a.comp.md": text },
                "allowedOrigins": ["https://status.example.org"],
                "now": "2026-10-22T09:00:00Z",
                "inputs": { "region": "us" },
                "mode": mode
            });
            serde_json::from_str(
                &process_request(&request.to_string(), Rc::new(()), Rc::new(()), None)
                    .expect("processed"),
            )
            .expect("JSON")
        };
        let lenient = processed("lenient");
        let strict = processed("strict");
        assert_eq!(lenient["failed"], false);
        assert_eq!(strict["failed"], true);
        assert_eq!(strict["diagnostics"], lenient["diagnostics"]);
        assert_eq!(strict["expanded"], lenient["expanded"]);
        assert_eq!(
            lenient["cacheKeys"],
            json!([
                { "as": "gone", "key": "missing.json" },
                { "as": "status", "key": "https://status.example.org/us.json" }
            ])
        );
        let defaults = request(&json!({ "path": "a", "now": "2026-10-22T09:00:00Z" }));
        assert_eq!(defaults.mode, Mode::Lenient);
    }
}
