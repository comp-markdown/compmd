//! The preview's server over HTTP on `127.0.0.1`, as a browser asks it: the page under its token, the frames by the
//! serving contract, the `Host` check, the events, `request.json`, `registry/` and `files/`; one file for each.

mod document;
mod page;
mod project_files;
mod registry;

use std::path::Path;

use compmd_host::{Bundle, MANIFEST, NoStore};

use super::testing::{ScriptedLooks, ask, get, listen, next_event, put};
use super::*;

const HASH: &str = "1df336e75685de8c";

/// A preview with a page (`index.html`, `assets/index.js`) and a bundle of one frame, its registries `proxy`'s, of a
/// project with no folder, whose files are never looked at.
fn preview(proxy: Option<Proxy>) -> Preview {
    let (looks, _) = ScriptedLooks::new();
    preview_of(proxy, Path::new("/no/project"), looks)
}

/// A preview as [`preview`]'s, of the project in `project`, its files looked at as `looks` says.
fn preview_of(proxy: Option<Proxy>, project: &Path, looks: ScriptedLooks) -> Preview {
    preview_with(proxy, ProjectFiles::new(project), looks)
}

/// A preview as [`preview`]'s, of the project files `project`, looked at as `looks` says.
fn preview_with(proxy: Option<Proxy>, project: ProjectFiles, looks: ScriptedLooks) -> Preview {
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
            b"<!doctype html><html><head><title>Preview</title></head></html>".to_vec(),
        ),
        ("assets/index.js", b"export {};".to_vec()),
        (
            "host-styles/github.css",
            b"@import \"reference.css\";".to_vec(),
        ),
        ("host-styles/notes.txt", b"not a stylesheet".to_vec()),
    ];
    Preview::start(
        PreviewFiles::new(page, bundle),
        Box::new(NoStore),
        proxy,
        project,
        Box::new(looks),
    )
    .expect("started")
}

/// The page's port and the path under its token.
fn page_of(preview: &Preview) -> (u16, String) {
    testing::page_of(&preview.url())
}

/// The frames' port, from the origin the page is given.
fn frames_port(preview: &Preview) -> u16 {
    let (port, token) = page_of(preview);
    let (_, _, page) = get(port, &token);
    let origin = page
        .split("origin: \"http://127.0.0.1:")
        .nth(1)
        .expect("the frames' origin");
    origin
        .split('"')
        .next()
        .and_then(|port| port.parse().ok())
        .expect("a port")
}
