//! The known packs (decision 7, Q2): the packs the pack index lists, and those the suggested scopes' search lists, here
//! on an index and a registry served on the machine, offered by completion with their import, in the scopes' order,
//! and from the cache with the network off.

use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;

use compmd_host::registry::{LocalRegistry, ServedPack};

use super::*;

/// A pack index served on the machine, listing `@comp-markdown/badge` 1.0.0, and the paths it was asked, in order.
struct ServedIndex {
    root: String,
    asked: Arc<Mutex<Vec<String>>>,
}

fn serve_index() -> ServedIndex {
    let entry = json!({ "format": 1, "name": "@comp-markdown/badge", "version": "1.0.0", "description": "The badge.", "components": [
        { "name": "badge", "kind": "compmd", "signature": { "params": [{ "name": "tone", "type": { "enum": ["subtle", "strong"] }, "optional": true, "default": null, "doc": null }], "slots": null, "headings": "relative" } },
    ] });
    let files = HashMap::from([
        (
            "packs.json".to_owned(),
            json!({ "format": 1, "packs": [{ "name": "@comp-markdown/badge", "versions": ["1.0.0"] }] }).to_string(),
        ),
        ("packs/@comp-markdown/badge/1.0.0.json".to_owned(), entry.to_string()),
    ]);
    let server = tiny_http::Server::http("127.0.0.1:0").expect("a port");
    let root = format!("http://{}/v1/", server.server_addr());
    let asked = Arc::new(Mutex::new(Vec::new()));
    let log = Arc::clone(&asked);
    thread::spawn(move || {
        for request in server.incoming_requests() {
            let path = request.url().trim_start_matches("/v1/").to_owned();
            log.lock().expect("the log").push(path.clone());
            let response = match files.get(&path) {
                Some(text) => tiny_http::Response::from_string(text.clone()),
                None => tiny_http::Response::from_string("").with_status_code(404),
            };
            let _ = request.respond(response);
        }
    });
    ServedIndex { root, asked }
}

/// The pack `name`, a pack by its keyword, at 1.0.0, exporting `component`.
fn pack(name: &str, component: &str) -> ServedPack {
    let manifest = json!({ "name": name, "version": "1.0.0", "keywords": ["compmd-pack"], "description": format!("The {component}.") });
    let document = format!(
        "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component={component}\n---\nA {component}.\n```\n"
    );
    ServedPack::new(name).version(
        "1.0.0",
        &[
            ("package.json", &manifest.to_string()),
            ("index.comp.md", &document),
        ],
    )
}

/// A client whose CompMD packs come from `registry`, its cache in `dir`, and `settings`.
fn client(dir: &Path, registry: &LocalRegistry, settings: &Value) -> Client {
    let params = json!({ "capabilities": {}, "initializationOptions": settings });
    Client::start_own(params, dir.join("cache"), registry.url().to_owned()).0
}

/// Opens a document in `dir` that is writing a component's name, and gives its URI.
fn open(client: &Client, dir: &Path) -> String {
    let uri = uri_of(&dir.join("a.comp.md"));
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": "::: no\n" } }));
    uri
}

/// The completions at the name, once they offer `wanted`: the suggested packs come after the document opened.
fn offered(client: &Client, uri: &str, wanted: &str) -> Vec<Value> {
    let at = json!({ "textDocument": { "uri": uri }, "position": { "line": 0, "character": 6 } });
    for id in 3.. {
        let items = client
            .ask(id, "textDocument/completion", at.clone())
            .result
            .and_then(|items| items.as_array().cloned())
            .unwrap_or_default();
        if items.iter().any(|item| item["label"] == wanted) {
            return items;
        }
    }
    unreachable!("asked until offered")
}

fn labels(items: &[Value]) -> Vec<&str> {
    items
        .iter()
        .filter_map(|item| item["label"].as_str())
        .collect()
}

#[test]
fn the_pack_indexs_packs_are_offered_with_their_import_and_no_configuration() {
    let dir = folder("suggested-index");
    let index = serve_index();
    let registry = LocalRegistry::serve(&[]).expect("served");
    let client = client(
        &dir,
        &registry,
        &json!({ "packs": { "index": index.root } }),
    );
    let uri = open(&client, &dir);
    let items = offered(&client, &uri, "badge");
    let badge = items
        .iter()
        .find(|item| item["label"] == "badge")
        .expect("`badge`");
    assert_eq!(badge["detail"], "imports it from `@comp-markdown/badge@1`");
    // Its params from its signature in the entry, as the processor reads a fetched pack's.
    assert_eq!(
        badge["documentation"]["value"],
        "**`badge`**, from `@comp-markdown/badge@1`\n\nThe badge.\n\nParams:\n- `tone`: one of subtle, strong"
    );
    assert!(
        badge["additionalTextEdits"][0]["newText"]
            .as_str()
            .is_some_and(|text| text.contains("- from: \"@comp-markdown/badge@1\"")),
        "{badge}"
    );
    let other = uri_of(&dir.join("b.comp.md"));
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": other, "languageId": "compmd", "version": 1, "text": "::: no\n" } }));
    offered(&client, &other, "badge");
    assert_eq!(
        *index.asked.lock().expect("the log"),
        ["packs.json", "packs/@comp-markdown/badge/1.0.0.json"],
        "once a session, however many documents"
    );
    assert!(
        registry
            .asked()
            .iter()
            .all(|path| !path.contains("comp-markdown")),
        "no registry is searched for CompMD's packs"
    );
    client.stop();
}

#[test]
fn with_the_network_off_the_pack_index_kept_is_offered_and_an_index_switched_off_offers_nothing() {
    let dir = folder("suggested-index-offline");
    let index = serve_index();
    let registry = LocalRegistry::serve(&[]).expect("served");
    let online = client(
        &dir,
        &registry,
        &json!({ "packs": { "index": index.root } }),
    );
    let uri = open(&online, &dir);
    offered(&online, &uri, "badge");
    online.stop();
    let asked = index.asked.lock().expect("the log").len();
    let offline = client(
        &dir,
        &registry,
        &json!({ "packs": { "index": index.root, "network": false } }),
    );
    let uri = open(&offline, &dir);
    offered(&offline, &uri, "badge");
    assert_eq!(
        index.asked.lock().expect("the log").len(),
        asked,
        "from the cache alone"
    );
    offline.stop();
    let none = client(&dir, &registry, &json!({ "packs": { "index": "" } }));
    let uri = open(&none, &dir);
    let at = json!({ "textDocument": { "uri": uri }, "position": { "line": 0, "character": 6 } });
    let items = none
        .ask(3, "textDocument/completion", at)
        .result
        .unwrap_or_default();
    assert!(!items.to_string().contains("badge"), "{items}");
    none.stop();
}

#[test]
fn the_scopes_come_the_projects_then_the_writers() {
    let dir = folder("suggested-order");
    let served = [pack("@acme/map", "map"), pack("@zine/zebra", "zebra")];
    let registry = LocalRegistry::serve(&served).expect("served");
    let config =
        json!({ "registries": { "@acme": registry.url() }, "editor": { "suggest": ["@acme"] } });
    fs::write(dir.join("compmd.config.json"), config.to_string()).expect("written");
    let client = client(
        &dir,
        &registry,
        &json!({ "packs": { "suggest": ["@zine"] } }),
    );
    let uri = open(&client, &dir);
    let items = offered(&client, &uri, "zebra");
    let suggested: Vec<&str> = labels(&items)
        .into_iter()
        .filter(|label| ["map", "zebra"].contains(label))
        .collect();
    assert_eq!(suggested, ["map", "zebra"]);
    let other = uri_of(&dir.join("b.comp.md"));
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": other, "languageId": "compmd", "version": 1, "text": "::: no\n" } }));
    offered(&client, &other, "zebra");
    let searches = registry
        .asked()
        .into_iter()
        .filter(|path| path.contains("scope:zine"))
        .count();
    assert_eq!(searches, 1, "once a session, however many documents");
    client.stop();
}

#[test]
fn a_scope_whose_registry_cant_be_searched_leaves_the_others_offered() {
    let dir = folder("suggested-unsearched");
    let registry = LocalRegistry::serve(&[pack("@zine/zebra", "zebra")]).expect("served");
    let config = json!({ "registries": { "@gone": "http://127.0.0.1:9/" }, "editor": { "suggest": ["@gone"] } });
    fs::write(dir.join("compmd.config.json"), config.to_string()).expect("written");
    let client = client(
        &dir,
        &registry,
        &json!({ "packs": { "suggest": ["@zine"] } }),
    );
    let uri = open(&client, &dir);
    offered(&client, &uri, "zebra");
    client.stop();
}

#[test]
fn with_the_network_off_the_packs_kept_are_offered_and_no_registry_is_asked() {
    let dir = folder("suggested-offline");
    let registry = LocalRegistry::serve(&[pack("@zine/zebra", "zebra")]).expect("served");
    let suggest = |network: bool| json!({ "packs": { "suggest": ["@zine"], "network": network } });
    let online = client(&dir, &registry, &suggest(true));
    let uri = open(&online, &dir);
    offered(&online, &uri, "zebra");
    online.stop();
    let asked = registry.asked().len();
    let offline = client(&dir, &registry, &suggest(false));
    let uri = open(&offline, &dir);
    offered(&offline, &uri, "zebra");
    assert_eq!(registry.asked().len(), asked, "from the cache alone");
    offline.stop();
}
