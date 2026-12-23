//! CompMD's own packs with no configuration (decision 4, Q4): resolved from npm, here a registry served on the
//! machine, with a warning on each import the site can't load and its quick fix, and nothing asked.

use std::path::Path;

use compmd_host::registry::{LocalRegistry, ServedPack};

use super::*;

/// A document importing `@comp-markdown/notes@1`'s `note`, and `absent`, which the pack doesn't export (F021 once it
/// loads).
const DOCUMENT: &str = "---\nmd:\n  import:\n    - from: \"@comp-markdown/notes@1\"\n      names: [note, absent]\n---\n\n:: note[Hi]\n";

/// The warning on its import.
const WARNING: &str = "your site can't load `@comp-markdown/notes` yet: add npm for `@comp-markdown` to compmd.config.json, or install the pack";

fn notes() -> ServedPack {
    let package =
        r#"{"name": "@comp-markdown/notes", "version": "1.0.0", "compmd": "index.comp.md"}"#;
    let document = "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=note\n---\nA note.\n```\n";
    ServedPack::new("@comp-markdown/notes").version(
        "1.0.0",
        &[("package.json", package), ("index.comp.md", document)],
    )
}

/// A client, CompMD's own packs from `registry`, its cache in `dir`.
fn client(dir: &Path, registry: &LocalRegistry) -> Client {
    Client::start_own(
        json!({ "capabilities": {} }),
        dir.join("cache"),
        registry.url().to_owned(),
    )
    .0
}

/// Opens the document `name` in `dir`, and gives its URI.
fn open(client: &Client, dir: &Path, name: &str) -> String {
    let uri = uri_of(&dir.join(name));
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": DOCUMENT } }));
    uri
}

/// The next diagnostics published; the server asking anything meanwhile fails the test.
fn published(client: &Client) -> Vec<Value> {
    client.next_unasked(PublishDiagnostics::METHOD)["diagnostics"]
        .as_array()
        .expect("a list")
        .clone()
}

/// Each diagnostic's code or, without one, its message.
fn codes(diagnostics: &[Value]) -> Vec<&str> {
    diagnostics
        .iter()
        .map(|diagnostic| {
            diagnostic["code"]
                .as_str()
                .or_else(|| diagnostic["message"].as_str())
                .unwrap_or_default()
        })
        .collect()
}

#[test]
fn with_no_configuration_compmds_pack_loads_and_its_import_says_what_the_site_needs() {
    let dir = folder("own-unconfigured");
    let registry = LocalRegistry::serve(&[notes()]).expect("served");
    let client = client(&dir, &registry);
    let uri = open(&client, &dir, "a.comp.md");
    assert_eq!(codes(&published(&client)), Vec::<&str>::new(), "pending");
    let loaded = published(&client);
    assert_eq!(
        codes(&loaded),
        ["F021", WARNING],
        "loaded, and a warning, not F026"
    );
    let warning = &loaded[1];
    assert_eq!(warning["severity"], 2);
    assert_eq!(
        warning["range"],
        json!({ "start": { "line": 3, "character": 12 }, "end": { "line": 3, "character": 36 } }),
        "to the end of the import's line"
    );

    client.send(Message::Request(Request::new(
        3.into(),
        "workspace/executeCommand".into(),
        json!({ "command": "compmd.addRegistry", "arguments": [uri] }),
    )));
    let config = dir.join("compmd.config.json");
    let shown = client.next_unasked("window/showMessage");
    assert_eq!(
        shown["message"],
        format!("Added npm for `@comp-markdown` to {}", config.display())
    );
    let written: Value =
        serde_json::from_str(&fs::read_to_string(&config).expect("written")).expect("JSON");
    assert_eq!(
        written,
        json!({ "registries": { "@comp-markdown": registry.url() }, "fetch": "direct" })
    );
    loop {
        let published = client.next_unasked(PublishDiagnostics::METHOD);
        if published["uri"] == uri
            && codes(published["diagnostics"].as_array().expect("a list")) == ["F021"]
        {
            break;
        }
    }
    client.stop();
}

/// The titles of the code actions for `uri` with the cursor at `line`:`character`, as request `id`.
fn actions_at(client: &Client, id: i32, uri: &str, (line, character): (u32, u32)) -> Vec<Value> {
    let at = json!({ "line": line, "character": character });
    let actions = client.ask(
        id,
        "textDocument/codeAction",
        json!({ "textDocument": { "uri": uri }, "range": { "start": at, "end": at }, "context": { "diagnostics": [] } }),
    );
    actions
        .result
        .expect("actions")
        .as_array()
        .expect("a list")
        .clone()
}

/// The quick fix's title.
const FIX: &str = "Add npm for `@comp-markdown` to compmd.config.json";

#[test]
fn the_warnings_quick_fix_is_offered_on_the_imports_line() {
    let dir = folder("own-quick-fix");
    let registry = LocalRegistry::serve(&[notes()]).expect("served");
    let client = client(&dir, &registry);
    let uri = open(&client, &dir, "a.comp.md");
    assert_eq!(codes(&published(&client)), Vec::<&str>::new(), "pending");
    assert_eq!(codes(&published(&client)), ["F021", WARNING]);
    let fixes = |id, at| {
        actions_at(&client, id, &uri, at)
            .into_iter()
            .filter(|action| action["title"] == FIX)
            .collect::<Vec<Value>>()
    };
    assert_eq!(fixes(3, (3, 0)).len(), 1, "anywhere on the import's line");
    assert_eq!(fixes(4, (3, 30)).len(), 1);
    assert_eq!(fixes(5, (4, 6)), Vec::<Value>::new(), "not on another line");
    let fix = fixes(6, (3, 4)).remove(0);
    assert_eq!(fix["diagnostics"][0]["message"], WARNING);
    assert_eq!(
        fix["command"],
        json!({ "title": FIX, "command": "compmd.addRegistry", "arguments": [uri] })
    );

    let ran = client.ask(
        7,
        "workspace/executeCommand",
        json!({ "command": "compmd.addRegistry", "arguments": [uri] }),
    );
    assert_eq!(ran.result, Some(Value::Null));
    let config = dir.join("compmd.config.json");
    let written: Value =
        serde_json::from_str(&fs::read_to_string(&config).expect("written")).expect("JSON");
    assert_eq!(written["registries"]["@comp-markdown"], registry.url());
    let unopened = client.ask(
        8,
        "workspace/executeCommand",
        json!({ "command": "compmd.addRegistry", "arguments": ["file:///nowhere.comp.md"] }),
    );
    assert_eq!(
        unopened.error.map(|error| error.message),
        Some("`compmd.addRegistry` takes the URI of a document open in the editor".to_owned())
    );
    client.stop();
}

#[test]
fn a_configuration_that_cant_take_the_registry_says_so() {
    let dir = folder("own-unwritable");
    fs::write(dir.join("compmd.config.json"), "[]").expect("written");
    let registry = LocalRegistry::serve(&[notes()]).expect("served");
    let client = client(&dir, &registry);
    let uri = open(&client, &dir, "a.comp.md");
    client.send(Message::Request(Request::new(
        3.into(),
        "workspace/executeCommand".into(),
        json!({ "command": "compmd.addRegistry", "arguments": [uri] }),
    )));
    let shown = client.next_of("window/showMessage");
    assert_eq!(shown["type"], 1, "an error");
    assert!(
        shown["message"]
            .as_str()
            .unwrap_or_default()
            .contains("can't be added"),
        "{shown}"
    );
    client.stop();
}

#[test]
fn a_configuration_that_cant_be_written_says_why() {
    let dir = folder("own-unwritten");
    fs::create_dir_all(dir.join("compmd.config.json")).expect("a folder in its place");
    let registry = LocalRegistry::serve(&[notes()]).expect("served");
    let client = client(&dir, &registry);
    let uri = open(&client, &dir, "a.comp.md");
    client.send(Message::Request(Request::new(
        3.into(),
        "workspace/executeCommand".into(),
        json!({ "command": "compmd.addRegistry", "arguments": [uri] }),
    )));
    let shown = client.next_of("window/showMessage");
    assert_eq!(shown["type"], 1, "an error");
    assert!(
        shown["message"]
            .as_str()
            .unwrap_or_default()
            .starts_with("compmd.config.json can't be written: "),
        "{shown}"
    );
    client.stop();
}

#[test]
fn a_site_that_names_their_registry_loads_them_with_no_warning() {
    let dir = folder("own-configured");
    let registry = LocalRegistry::serve(&[notes()]).expect("served");
    let config = json!({ "registries": { "@comp-markdown": registry.url() } });
    fs::write(dir.join("compmd.config.json"), config.to_string()).expect("written");
    let client = client(&dir, &registry);
    open(&client, &dir, "a.comp.md");
    assert_eq!(codes(&published(&client)), Vec::<&str>::new(), "pending");
    assert_eq!(codes(&published(&client)), ["F021"]);
    client.stop();
}
