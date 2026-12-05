use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde_json::json;

use super::{FRESH, IndexCache, IndexClient, indexed};

/// An index served on a port of its own, its files by path, and the paths asked, in order.
struct TestIndex {
    root: String,
    asked: Arc<Mutex<Vec<String>>>,
}

fn serve(files: HashMap<String, String>) -> TestIndex {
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
    TestIndex { root, asked }
}

/// An index of a built-in and of `@kit/charts`, two versions, the newest with a `chart` and a `spark`.
fn files() -> HashMap<String, String> {
    let signature = json!({ "params": [{ "name": "rows", "type": "array", "optional": false, "default": null, "doc": "The rows." }], "slots": null, "headings": "relative", "doc": "A chart." });
    HashMap::from([
        (
            "packs.json".into(),
            json!({ "format": 1, "packs": [
                { "name": "@compmd/core", "builtIn": true, "versions": ["0.15.0"] },
                { "name": "@kit/charts", "versions": ["1.2.0", "1.1.0"] },
            ] })
            .to_string(),
        ),
        (
            "packs/@kit/charts/1.2.0.json".into(),
            json!({ "format": 1, "name": "@kit/charts", "version": "1.2.0", "description": "Charts.", "components": [
                { "name": "chart", "kind": "code", "signature": signature },
                { "name": "spark", "kind": "code", "signature": { "params": [] } },
            ] })
            .to_string(),
        ),
    ])
}

/// A cache folder of its own.
fn cache(name: &str) -> PathBuf {
    let folder =
        std::env::temp_dir().join(format!("compmd-lsp-index-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&folder);
    folder
}

fn client() -> IndexClient {
    IndexClient::new(Duration::from_secs(5))
}

#[test]
fn lists_each_packs_newest_versions_components_but_the_built_ins() {
    let served = serve(files());
    let cache = IndexCache::new(&cache("lists"), &served.root);
    let read = indexed(&served.root, Some(&client()), &cache);
    assert_eq!(read.unread, Vec::<String>::new());
    let names: Vec<_> = read
        .components
        .iter()
        .map(|c| (c.name.as_str(), c.from.as_str()))
        .collect();
    assert_eq!(
        names,
        [("chart", "@kit/charts@1"), ("spark", "@kit/charts@1")]
    );
    let chart = &read.components[0];
    assert_eq!(chart.description.as_deref(), Some("Charts."));
    let signature = chart.signature.as_ref().expect("its signature");
    assert_eq!(signature.doc(), Some("A chart."));
    assert_eq!(signature.params[0].doc.as_deref(), Some("The rows."));
    assert_eq!(
        *served.asked.lock().expect("the log"),
        ["packs.json", "packs/@kit/charts/1.2.0.json"]
    );
}

#[test]
fn keeps_what_it_read_and_reads_only_a_list_grown_old() {
    let served = serve(files());
    let cache = IndexCache::new(&cache("keeps"), &served.root);
    indexed(&served.root, Some(&client()), &cache);
    // Read again at once: the list is fresh and the entry kept, so nothing is asked.
    let again = indexed(&served.root, Some(&client()), &cache);
    assert_eq!(again.components.len(), 2);
    assert_eq!(served.asked.lock().expect("the log").len(), 2);
    // Without the network, from what was kept.
    let offline = indexed(&served.root, None, &cache);
    assert_eq!(offline.components.len(), 2);
    assert!(FRESH > Duration::ZERO);
}

#[test]
fn says_why_it_couldnt_read_and_uses_what_it_kept() {
    let served = serve(files());
    let folder = cache("unread");
    let kept = IndexCache::new(&folder, &served.root);
    indexed(&served.root, Some(&client()), &kept);
    // A root that answers nothing: nothing kept for it, and why.
    let gone = "http://127.0.0.1:9/v1/";
    let read = indexed(gone, Some(&client()), &IndexCache::new(&folder, gone));
    assert_eq!(read.components, Vec::new());
    assert_eq!(read.unread.len(), 1, "{:?}", read.unread);
    // An entry the index doesn't serve is left out, and said.
    let mut missing = files();
    missing.remove("packs/@kit/charts/1.2.0.json");
    let served = serve(missing);
    let read = indexed(
        &served.root,
        Some(&client()),
        &IndexCache::new(&cache("missing"), &served.root),
    );
    assert_eq!(read.components, Vec::new());
    assert_eq!(read.unread.len(), 1);
    assert!(read.unread[0].contains("answered 404"), "{:?}", read.unread);
}

#[test]
fn skips_what_isnt_an_index() {
    let served = serve(HashMap::from([
        ("packs.json".into(), json!({ "format": 1, "packs": [{ "name": "@kit/charts", "versions": [] }, { "name": "@kit/maps", "versions": ["x"] }, { "name": "@kit/notes", "versions": ["1.0.0"] }] }).to_string()),
        ("packs/@kit/notes/1.0.0.json".into(), "not JSON".into()),
    ]));
    let read = indexed(
        &served.root,
        Some(&client()),
        &IndexCache::new(&cache("skips"), &served.root),
    );
    assert_eq!(read.components, Vec::new());
    let served = serve(HashMap::from([("packs.json".into(), "[]".into())]));
    let read = indexed(
        &served.root,
        Some(&client()),
        &IndexCache::new(&cache("not-lists"), &served.root),
    );
    assert_eq!(read.components, Vec::new());
}

#[test]
fn keeps_no_file_outside_its_folder() {
    let cache = IndexCache::new(&cache("outside"), "http://index/v1/");
    cache.put("../escape.json", "{}");
    cache.put("packs//x.json", "{}");
    assert!(cache.get("../escape.json").is_none());
    assert!(cache.get("packs//x.json").is_none());
    cache.put("packs.json", "{}");
    assert_eq!(
        cache.get("packs.json").map(|kept| kept.text),
        Some("{}".into())
    );
}
