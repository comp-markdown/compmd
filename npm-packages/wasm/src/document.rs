//! A document kept open for an editor: processed once, then changed by edits in the editor's UTF-16 positions. After
//! each change it gives, as JSON (`camelCase`) that `src/index.ts` types, the splice of the expanded tree, every
//! diagnostic, and the host-language components when they changed: three pieces, so a host can pass the splice on
//! as text without reading it.

use crate::host_data::HostData;
use crate::request::{self, Error};
use crate::text::Text;
use compmd::analysis::ComponentProps;
use compmd::host::{Objects, RemoteResponse, Time, WithPending};
use compmd::processor::{Expanded, HostComponent};
use compmd::{Processor, TextEdit, context::RenderContext, expanded};
use serde::{Deserialize, Serialize};
use serde_json::Value as Json;
use std::collections::{HashMap, HashSet};
use std::rc::Rc;

/// The processor of an open document, its text, the render context its loads use, its host-language components,
/// and the last edit.
pub(crate) struct Document {
    text: Text,
    processor: Processor<Expanded>,
    context: RenderContext,
    components: Vec<HostComponent>,
    /// Whether the last change changed the components, so that it gives them.
    components_changed: bool,
    /// The last change's edit, in code points; none after opening or a reload.
    edit: Option<TextEdit>,
    /// The host's objects (spec §8.6), which a reload reads again.
    objects: Option<Rc<dyn Objects>>,
}

/// The processed document's top-level expanded nodes `from..to` became `nodes`; every node after them moved by
/// `lines` lines and `offset` code points. With the root's inputs and fonts, and the edit that made it.
#[derive(Serialize)]
struct Splice<'a> {
    from: usize,
    to: usize,
    nodes: &'a [expanded::Node],
    lines: isize,
    offset: isize,
    #[serde(skip_serializing_if = "expanded::Inputs::is_empty")]
    inputs: &'a expanded::Inputs,
    #[serde(skip_serializing_if = "<[_]>::is_empty")]
    fonts: &'a [expanded::Font],
    #[serde(skip_serializing_if = "Option::is_none")]
    edit: Option<Edit<'a>>,
}

/// An edit in code points (spec §10.5): the text's `start..end` became `text`.
#[derive(Serialize)]
struct Edit<'a> {
    start: usize,
    end: usize,
    text: &'a str,
}

impl<'a> From<&'a TextEdit> for Edit<'a> {
    fn from(edit: &'a TextEdit) -> Self {
        Self {
            start: edit.start,
            end: edit.end,
            text: &edit.text,
        }
    }
}

/// Data the host fetched, for a reload: remote data by URL, and `host:` data by source; and what of either it is
/// still getting (spec §8.6).
#[derive(Default, Deserialize)]
#[serde(default)]
pub(crate) struct Data {
    remote: HashMap<String, RemoteResponse>,
    host: HashMap<String, Json>,
    pending: PendingData,
}

/// The remote URLs and `host:` sources a host is still getting.
#[derive(Default, Deserialize)]
#[serde(default)]
struct PendingData {
    remote: HashSet<String>,
    host: HashSet<String>,
}

impl Data {
    /// The data in `json`, `{remote, host}`.
    pub(crate) fn from_json(json: &str) -> Result<Self, Error> {
        Ok(serde_json::from_str(json)?)
    }
}

impl Document {
    /// The request in `json`, processed, its components analysed by `reader` and the host's objects read from
    /// `objects`.
    pub(crate) fn open(
        json: &str,
        time: Rc<dyn Time>,
        reader: Rc<dyn ComponentProps>,
        objects: Option<Rc<dyn Objects>>,
    ) -> Result<Self, Error> {
        let mut prepared = request::prepare(json, time, reader, objects)?;
        let text = Text::new(std::mem::take(&mut prepared.text));
        let context = prepared.context.clone();
        let objects = prepared.host.objects.clone();
        let processor = prepared.expand();
        Ok(Self {
            text,
            components: processor.host_components(),
            components_changed: true,
            processor,
            context,
            edit: None,
            objects,
        })
    }

    /// The last change's splice, `{from, to, nodes, lines, offset, inputs, fonts, edit}`; after opening, the whole tree.
    pub(crate) fn splice(&self) -> Result<String, Error> {
        let splice = self.processor.splice();
        Ok(serde_json::to_string(&Splice {
            from: splice.from,
            to: splice.to,
            nodes: &splice.nodes,
            lines: splice.lines,
            offset: splice.offset,
            inputs: &self.processor.expanded().inputs,
            fonts: &self.processor.expanded().fonts,
            edit: self.edit.as_ref().map(Edit::from),
        })?)
    }

    /// Every diagnostic of the document, in stage order.
    pub(crate) fn diagnostics(&self) -> Result<String, Error> {
        Ok(serde_json::to_string(self.processor.diagnostics())?)
    }

    /// The host-language components, when the last change changed them (and after opening).
    pub(crate) fn components(&self) -> Result<Option<String>, Error> {
        self.components_changed
            .then(|| serde_json::to_string(&self.components))
            .transpose()
            .map_err(Error::from)
    }

    /// What is at UTF-16 position `utf16` of the text as the last change left it (`compmd::hints::PositionalHint`),
    /// or `null` where there is nothing to say.
    pub(crate) fn hint(&self, utf16: usize) -> Result<String, Error> {
        let hint = self.processor.hint_at(self.text.offset(utf16));
        Ok(serde_json::to_string(&hint)?)
    }

    /// `expression`'s value in the document's scope, as the last change left it (`compmd::Processor::evaluate`):
    /// `{value}`, or `{error}` with its F024, placed in `expression`.
    pub(crate) fn evaluate(&self, expression: &str) -> Result<String, Error> {
        let evaluated = match self.processor.evaluate(expression) {
            Ok(value) => serde_json::json!({ "value": value }),
            Err(error) => serde_json::json!({ "error": error }),
        };
        Ok(serde_json::to_string(&evaluated)?)
    }

    /// Every place the document reads the metadata path `path`, as the last change left it
    /// (`compmd::Processor::path_references`), each range in UTF-16 units: `{reads, unrewritable}`.
    pub(crate) fn path_references(&self, path: &str) -> Result<String, Error> {
        let found = self.processor.path_references(path)?;
        Ok(serde_json::to_string(&serde_json::json!({
            "reads": self.ranges(&found.reads),
            "unrewritable": self.ranges(&found.unrewritable),
        }))?)
    }

    /// The edits that rename `path`'s key to `key` (`compmd::Processor::rename_key`), in UTF-16 units:
    /// `{edits: [{start, end, text}], unrewritable}`.
    pub(crate) fn rename_key(&self, path: &str, key: &str) -> Result<String, Error> {
        let renamed = self.processor.rename_key(path, key)?;
        let edits: Vec<Json> = renamed
            .edits
            .iter()
            .map(|edit| {
                serde_json::json!({
                    "start": self.text.utf16(edit.start),
                    "end": self.text.utf16(edit.end),
                    "text": edit.text,
                })
            })
            .collect();
        Ok(serde_json::to_string(&serde_json::json!({
            "edits": edits,
            "unrewritable": self.ranges(&renamed.unrewritable),
        }))?)
    }

    /// `reads`, each `{start, end}` in UTF-16 units.
    fn ranges(&self, reads: &[compmd::path_references::KeyRead]) -> Vec<Json> {
        reads
            .iter()
            .map(|read| {
                serde_json::json!({ "start": self.text.utf16(read.start), "end": self.text.utf16(read.end) })
            })
            .collect()
    }

    /// The document's inputs, by name: what the splice carries too, without the nodes.
    pub(crate) fn inputs(&self) -> Result<String, Error> {
        Ok(serde_json::to_string(&self.processor.expanded().inputs)?)
    }

    /// The document after its text's UTF-16 `start..end` became `text`.
    pub(crate) fn edit(mut self, start: usize, end: usize, text: String) -> Self {
        let edit = self.text.edit(start, end, text);
        let processor = self.processor.edit(&edit);
        Self {
            processor,
            edit: Some(edit),
            ..self
        }
        .settled()
    }

    /// With the components the processor gives now, noting whether they changed.
    fn settled(self) -> Self {
        let components = self.processor.host_components();
        Self {
            components_changed: components != self.components,
            components,
            ..self
        }
    }

    /// Each data import's cache key for the inputs as they are now, `[{as, key}]`: what `process` gives as
    /// `cacheKeys`.
    pub(crate) fn cache_keys(&self) -> Result<String, Error> {
        Ok(serde_json::to_string(&self.processor.cache_keys())?)
    }

    /// What the last render treated as pending, `{packs, remote, host}` (spec §6.4, §8.6).
    pub(crate) fn pending(&self) -> Result<String, Error> {
        Ok(serde_json::to_string(&self.processor.pending())?)
    }

    /// The remote and `host:` sources a render needs now, `{remote, host}`.
    pub(crate) fn sources(&self) -> Result<String, Error> {
        Ok(serde_json::to_string(&self.processor.sources())?)
    }

    /// The document loaded and expanded again with `data`.
    pub(crate) fn reload(self, data: Data) -> Self {
        let Data {
            remote,
            host,
            pending,
        } = data;
        let remote = WithPending {
            held: remote,
            pending: pending.remote,
        };
        let host = HostData {
            data: WithPending {
                held: host,
                pending: pending.host,
            },
            objects: self.objects.clone(),
        };
        let processor = self.processor.reload(self.context.clone(), remote, host);
        Self {
            processor,
            edit: None,
            ..self
        }
        .settled()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn open(text: &str) -> Document {
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": text },
            "allowedOrigins": ["https://a.org"],
            "now": "2026-10-22T09:00:00Z",
            "origins": true
        });
        Document::open(&request.to_string(), Rc::new(()), Rc::new(()), None).expect("opened")
    }

    /// The last change's three pieces, `components` null when they didn't change.
    fn changes(document: &Document) -> Json {
        let parse = |json: &str| serde_json::from_str::<Json>(json).expect("JSON");
        json!({
            "splice": parse(&document.splice().expect("splice")),
            "diagnostics": parse(&document.diagnostics().expect("diagnostics")),
            "components": document.components().expect("components").as_deref().map(parse),
        })
    }

    #[test]
    fn opening_gives_the_whole_tree() {
        let document = open("One.\n\nTwo.\n");
        let changes = changes(&document);
        let splice = &changes["splice"];
        assert_eq!((&splice["from"], &splice["to"]), (&json!(0), &json!(0)));
        assert_eq!(splice["nodes"].as_array().map(Vec::len), Some(2));
        assert_eq!(changes["diagnostics"], json!([]));
        assert!(splice.get("inputs").is_none());
        assert!(splice.get("edit").is_none(), "opening isn't an edit");
        assert!(Document::open("{}", Rc::new(()), Rc::new(()), None).is_err());
        let with_inputs = open("---\nmd:\n  inputs:\n    n: number = 1\n---\n");
        assert_eq!(
            self::changes(&with_inputs)["splice"]["inputs"]["n"]["value"],
            1
        );
        let inputs: Json =
            serde_json::from_str(&with_inputs.inputs().expect("inputs")).expect("JSON");
        assert_eq!(inputs, json!({ "n": { "type": "number", "value": 1 } }));
        assert!(splice.get("fonts").is_none());
        let with_fonts = open(
            "---\nmd:\n  fonts:\n    serif:\n      files: [{from: ./serif.woff2}]\n---\n\n::: box {font-family=serif}\nA.\n::: /box\n",
        );
        assert_eq!(
            self::changes(&with_fonts)["splice"]["fonts"][0]["family"],
            "serif"
        );
    }

    #[test]
    fn a_reload_says_what_is_still_pending_and_the_document_says_what_was() {
        let document =
            open("---\nmd:\n  data:\n    - from: https://a.org/x.json\n      as: x\n---\n");
        let pending = |document: &Document| -> Json {
            serde_json::from_str(&document.pending().expect("pending")).expect("JSON")
        };
        assert_eq!(changes(&document)["diagnostics"][0]["code"], "F026");
        let data =
            Data::from_json(r#"{"pending": {"remote": ["https://a.org/x.json"]}}"#).expect("data");
        let waiting = document.reload(data);
        assert_eq!(changes(&waiting)["diagnostics"], json!([]));
        assert_eq!(pending(&waiting)["remote"], json!(["https://a.org/x.json"]));
        let arrived = waiting.reload(
            Data::from_json(r#"{"remote": {"https://a.org/x.json": {"text": "{}", "contentType": "application/json"}}}"#)
                .expect("data"),
        );
        assert_eq!(pending(&arrived)["remote"], json!([]));
    }

    #[test]
    fn an_edit_in_utf16_positions_gives_its_splice() {
        // `😀` is two UTF-16 units and one code point: typing after `One` is at 6 for JavaScript, 5 for the processor.
        let document = open("😀 One.\n\nTwo.\n\n:: nope[N]\n").edit(6, 6, "!".into());
        let changes = changes(&document);
        let splice = &changes["splice"];
        assert_eq!(
            (
                &splice["from"],
                &splice["to"],
                &splice["lines"],
                &splice["offset"]
            ),
            (&json!(0), &json!(1), &json!(0), &json!(1))
        );
        assert_eq!(splice["nodes"][0]["children"][0]["value"], "😀 One!.");
        assert_eq!(
            splice["nodes"][0]["origin"]["end"],
            json!({ "line": 1, "column": 8, "offset": 7 })
        );
        assert_eq!(
            splice["edit"],
            json!({ "start": 5, "end": 5, "text": "!" }),
            "the edit, in code points"
        );
        assert_eq!(changes["diagnostics"][0]["code"], "F002");
    }

    #[test]
    fn a_hint_is_at_a_utf16_position() {
        // `😀` is two UTF-16 units: `subtle` starts at 18 for JavaScript, at 17 for the processor.
        let document = open("😀 :box[b]{border=subtle}\n");
        let hint: Json = serde_json::from_str(&document.hint(20).expect("a hint")).expect("JSON");
        assert_eq!(hint["subject"]["value"], "subtle");
        assert_eq!(
            hint["range"]["start"],
            json!({ "line": 1, "column": 18 }),
            "in code points"
        );
        let document = open("Plain.\n");
        assert_eq!(document.hint(2).expect("no hint"), "null");
    }

    #[test]
    fn an_expression_gives_its_value_in_the_documents_scope_or_its_f024() {
        let document = open("---\nteam: [Ana, Kenji]\n---\n\nText.\n");
        let evaluated = |expression: &str| -> Json {
            serde_json::from_str(&document.evaluate(expression).expect("evaluated")).expect("JSON")
        };
        assert_eq!(
            evaluated("md.doc.team"),
            json!({ "value": ["Ana", "Kenji"] })
        );
        let error = &evaluated("md.doc.tem")["error"];
        assert_eq!(
            (&error["code"], &error["range"]["start"]),
            (&json!("F024"), &json!({ "line": 1, "column": 8 }))
        );
    }

    #[test]
    fn a_paths_reads_and_its_renames_edits_are_in_utf16_positions() {
        // `😀` is two UTF-16 units: `due` starts at 16 for JavaScript, at 15 for the processor.
        let document = open("😀 Due {{md.doc.due}} :value[x]{of=(md.doc[k])}\n");
        let found: Json =
            serde_json::from_str(&document.path_references("md.doc.due").expect("found"))
                .expect("JSON");
        assert_eq!(
            found,
            json!({ "reads": [{ "start": 16, "end": 19 }], "unrewritable": [{ "start": 42, "end": 43 }] })
        );
        let renamed: Json =
            serde_json::from_str(&document.rename_key("md.doc.due", "when").expect("renamed"))
                .expect("JSON");
        assert_eq!(
            renamed["edits"],
            json!([{ "start": 16, "end": 19, "text": "when" }])
        );
        assert_eq!(renamed["unrewritable"], found["unrewritable"]);
        assert!(document.path_references("doc.due").is_err());
        assert!(document.rename_key("md.doc.due", "due date").is_err());
    }

    #[test]
    fn a_packs_built_module_comes_by_its_place_with_its_packs_trust() {
        let index = "---\nmd:\n  import:\n    - from: ./map.js\n      names: [map]\n  export:\n    names: [map]\n---\n\n```compmd component=map signature\nparams: {}\n```\n";
        let request = json!({
            "path": "a.comp.md",
            "files": { "a.comp.md": "---\nmd:\n  import:\n    - from: \"@acme/maps\"\n      names: [map]\n---\n\n:: map[Map]\n" },
            "packs": { "@acme/maps": [{ "version": "1.2.0", "integrity": "sha512-KIT", "files": {
                "package.json": "{\"name\": \"@acme/maps\", \"version\": \"1.2.0\"}",
                "index.comp.md": index,
                "map.js": "export default () => {};"
            } }] },
            "policy": { "packs": { "@acme/maps": { "level": "permissive", "network": ["https://tiles.example.com"] } } },
            "now": "2026-10-22T09:00:00Z"
        });
        let document =
            Document::open(&request.to_string(), Rc::new(()), Rc::new(()), None).expect("opened");
        assert_eq!(
            changes(&document)["components"],
            json!([{
                "name": "map", "language": "js", "code": "",
                "module": { "pack": "@acme/maps", "version": "1.2.0", "path": "map.js", "integrity": "sha512-KIT" },
                "trust": { "level": "permissive", "network": ["https://tiles.example.com"], "host": false },
                "pack": "@acme/maps"
            }])
        );
    }

    #[test]
    fn components_come_on_open_and_when_their_code_changes() {
        let text = "```jsx component=hi runtime=react@19\nexport default () => 'hi';\n```\n\n:: hi[Hi]\n\nText.\n";
        let document = open(text);
        assert_eq!(
            changes(&document)["components"],
            json!([{ "name": "hi", "language": "jsx", "runtime": "react@19", "code": "export default () => 'hi';", "trust": { "level": "strict" } }])
        );
        let end = text.len() - 1;
        let document = document.edit(end, end, "!".into());
        assert!(
            changes(&document)["components"].is_null(),
            "a paragraph changed, not the code"
        );
        let quote = text.find("'hi'").expect("the code") + 1;
        let document = document.edit(quote, quote + 2, "hello".into());
        assert_eq!(
            changes(&document)["components"][0]["code"],
            "export default () => 'hello';"
        );
        let plain = open("```js component=p\nexport default () => {};\n```\n");
        assert!(changes(&plain)["components"][0].get("runtime").is_none());
    }

    #[test]
    fn sources_and_reload_follow_the_frontmatter() {
        let frontmatter = "---\nmd:\n  data:\n    - from: https://a.org/x.json\n      as: x\n---\n";
        let document = open("Text.\n").edit(0, 0, frontmatter.into()).edit(
            99,
            99,
            "\n{{md.data.x.n}}\n".into(),
        );
        let needed: Json =
            serde_json::from_str(&document.sources().expect("sources")).expect("JSON");
        assert_eq!(
            needed,
            json!({
                "remote": ["https://a.org/x.json"],
                "host": [],
                "disallowed": [],
                "packs": []
            })
        );
        assert_eq!(changes(&document)["diagnostics"][0]["code"], "F026");
        let keys: Json =
            serde_json::from_str(&document.cache_keys().expect("cache keys")).expect("JSON");
        assert_eq!(keys, json!([{ "as": "x", "key": "https://a.org/x.json" }]));
        let fetched = json!({ "remote": { "https://a.org/x.json": { "text": "{\"n\": \"fetched\"}", "contentType": "application/json" } } });
        let data = Data::from_json(&fetched.to_string()).expect("data");
        let changes = changes(&document.reload(data));
        assert_eq!(
            (&changes["splice"]["from"], &changes["splice"]["to"]),
            (&json!(0), &json!(2))
        );
        assert_eq!(
            changes["splice"]["nodes"][1]["children"][0]["value"],
            "fetched"
        );
        assert!(
            changes["splice"].get("edit").is_none(),
            "a reload isn't an edit"
        );
        assert_eq!(changes["diagnostics"], json!([]));
        assert!(Data::from_json("{\"remote\": []}").is_err());
    }
}
