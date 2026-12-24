//! The preview's server over HTTP on `127.0.0.1`, as a browser asks it: the pages under the token, the frames by the
//! serving contract, the `Host` check, the events, the request, the links between documents, `registry/` and the
//! project's files; one file for each.

mod document;
mod links;
mod page;
mod project_files;
mod registry;

use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

use compmd_host::registry::Proxy;
use compmd_host::{Bundle, MANIFEST, NoStore};
use crossbeam_channel::{Receiver, unbounded};
use serde_json::Value;

use super::testing::{ScriptedLooks, ask, get, go_to, listen, next_event, page_of, put, route_of};
use super::*;
use crate::project_index::ProjectIndex;

const HASH: &str = "1df336e75685de8c";

/// A new, empty folder for one test's project.
fn folder() -> PathBuf {
    static NEXT: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "compmd-lsp-preview-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("a folder");
    fs::canonicalize(dir).expect("its real path")
}

/// A preview with a page (`index.html`, `assets/index.js`) and a bundle of one frame, showing nothing yet: with what it
/// asks of the language server, and what sends each look at the files served.
struct TestPreview {
    preview: Preview,
    asked: Receiver<PreviewAsk>,
    look: std::sync::mpsc::Sender<Instant>,
}

impl TestPreview {
    fn start() -> Self {
        let manifest = format!(r#"{{"format": 1, "frames": {{"hash": "{HASH}"}}}}"#);
        let bundle = Bundle::from_files([
            (MANIFEST.to_owned(), manifest.into_bytes()),
            (
                format!("frames/{HASH}/strict.html"),
                b"<!doctype html>".to_vec(),
            ),
        ])
        .expect("a bundle");
        let page = [
            (
                "index.html",
                b"<!doctype html><html><head><title>Preview</title></head><script src=\"./assets/index.js\"></script></html>".to_vec(),
            ),
            ("assets/index.js", b"export {};".to_vec()),
            (
                "host-styles/github.css",
                b"@import \"reference.css\";".to_vec(),
            ),
            ("host-styles/notes.txt", b"not a stylesheet".to_vec()),
        ];
        let (looks, look) = ScriptedLooks::new();
        let (asks, asked) = unbounded();
        let preview = Preview::start(PreviewFiles::new(page, bundle), 0, asks, Box::new(looks))
            .expect("started");
        Self {
            preview,
            asked,
            look,
        }
    }

    /// Shows the document `name` of the project in `root`, the reader's `own` or not, its registries `proxy`'s: its
    /// page, the port and the page's path.
    fn show_with(
        &self,
        root: &Path,
        own: bool,
        proxy: Option<Proxy>,
        name: &str,
    ) -> (Arc<DocumentPage>, u16, String) {
        let packs = ProjectPacks {
            store: Arc::new(NoStore),
            proxy: proxy.map(Arc::new),
        };
        let index = ProjectIndex::new(root.to_path_buf());
        let (page, address) = self.preview.show(&index, own, packs, name);
        let (port, path) = page_of(&address);
        (page, port, path)
    }

    /// [`TestPreview::show_with`], of a project not the reader's own, with no registry.
    fn show(&self, root: &Path, name: &str) -> (Arc<DocumentPage>, u16, String) {
        self.show_with(root, false, None, name)
    }
}

/// What the page at `path` on `port` is given first (`__COMPMD__`).
fn given(port: u16, path: &str) -> Value {
    let (_, _, page) = go_to(port, path);
    let json = page
        .split_once("Object.freeze(")
        .and_then(|(_, rest)| rest.split_once(");</script>"))
        .expect("what the page is given")
        .0;
    serde_json::from_str(json).expect("JSON")
}

/// The frames' port and the project's path on it, from what the page at `path` on `port` is given.
fn frames_of(port: u16, path: &str) -> (u16, String) {
    let given = given(port, path);
    page_of(given["origin"].as_str().expect("the frames' origin"))
}
