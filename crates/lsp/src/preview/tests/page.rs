//! A document's page at its path under the token, the frames on their own port, and the `Host` check on both.

use super::*;

#[test]
fn a_documents_page_is_at_its_path_and_given_the_frames_origin_and_its_routes() {
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(Path::new("/no/project"), "posts/the frost.comp.md");
    let (token, rest) = path[1..].split_once('/').expect("a token");
    assert_eq!(
        (token.len(), rest),
        (32, "0/files/posts/the%20frost.comp.md")
    );
    let (status, head, page) = go_to(port, &path);
    assert_eq!(status, 200);
    assert!(head.contains("text/html"), "{head}");
    assert!(
        page.starts_with("<!doctype html><html><head><script>globalThis.__COMPMD__"),
        "{page}"
    );
    let script = format!("/{token}/page/assets/index.js");
    assert!(page.contains(&format!("src=\"{script}\"")), "{page}");
    let routes = &given(port, &path)["routes"];
    assert_eq!(routes["events"], route_of(&path, "events"));
    assert_eq!(routes["files"], format!("/{token}/0/files/"));
    assert_ne!(
        frames_of(port, &path).0,
        port,
        "the frames have an origin of their own"
    );
    let (status, head, body) = get(port, &script);
    assert_eq!((status, body.as_str()), (200, "export {};"));
    assert!(head.contains("text/javascript"), "{head}");
}

#[test]
fn anything_else_isnt_the_previews() {
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(Path::new("/no/project"), "notes.comp.md");
    let token = &path[..=32];
    for elsewhere in [
        "/",
        "/page/assets/index.js",
        &format!("{token}/page/none.js"),
        &format!("{token}/page/../x"),
        &format!("{token}/1/files/notes.comp.md"),
        &format!("{token}/0/other/notes.comp.md"),
    ] {
        assert_eq!(go_to(port, elsewhere).0, 404, "{elsewhere}");
    }
    for (method, path) in [
        ("POST", path.as_str()),
        ("POST", &format!("{token}/page/assets/index.js")),
        ("DELETE", "/"),
    ] {
        let host = format!("127.0.0.1:{port}");
        assert_eq!(ask(port, method, path, Some(&host)).0, 405, "{path}");
    }
}

#[test]
fn a_request_whose_host_isnt_the_servers_own_is_refused() {
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(Path::new("/no/project"), "notes.comp.md");
    let (frames, project) = frames_of(port, &path);
    for host in [
        Some(format!("localhost:{port}")),
        Some("evil.example".to_owned()),
        None,
    ] {
        assert_eq!(ask(port, "GET", &path, host.as_deref()).0, 403, "{host:?}");
    }
    let frame = format!("{project}/frames/{HASH}/strict.html");
    assert_eq!(
        ask(frames, "GET", &frame, Some(&format!("127.0.0.1:{port}"))).0,
        403,
        "the pages' host"
    );
}

#[test]
fn the_frames_are_served_by_the_contract_on_their_port_under_the_projects_number() {
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(Path::new("/no/project"), "notes.comp.md");
    let (frames, project) = frames_of(port, &path);
    let (status, head, body) = get(frames, &format!("{project}/frames/{HASH}/strict.html"));
    assert_eq!((status, body.as_str()), (200, "<!doctype html>"));
    assert!(
        head.to_ascii_lowercase()
            .contains("content-security-policy"),
        "{head}"
    );
    let (status, head, stylesheet) = get(frames, &format!("{project}/host-styles/github.css"));
    assert_eq!(
        (status, stylesheet.as_str()),
        (200, "@import \"reference.css\";")
    );
    let head = head.to_ascii_lowercase();
    assert!(head.contains("text/css"), "{head}");
    assert!(head.contains("access-control-allow-origin: *"), "{head}");
    for missing in [
        format!("{project}/frames/other/strict.html"),
        format!("{project}/host-styles/fancy.css"),
        format!("{project}/host-styles/notes.txt"),
        format!("{project}/packs/@kit/notes@1.0.0/index.comp.md"),
        format!("/9/frames/{HASH}/strict.html"),
        format!("/frames/{HASH}/strict.html"),
        "/".to_owned(),
    ] {
        assert_eq!(get(frames, &missing).0, 404, "{missing}");
    }
}

#[test]
fn two_projects_packs_of_one_name_and_version_stay_apart() {
    let preview = TestPreview::start();
    let place = "packs/@kit/notes@1.0.0/index.js";
    let [first, second] = ["one", "two"].map(|code| {
        let root = folder();
        fs::write(root.join("index.js"), code).expect("written");
        let pack = compmd_project::PackFolder::new(
            "@kit/notes@1.0.0".parse().expect("a release"),
            root.clone(),
        );
        let packs = ProjectPacks {
            store: Arc::new(ProjectStore::new(vec![pack])),
            proxy: None,
        };
        let index = ProjectIndex::new(root);
        let (_, address) = preview.preview.show(&index, false, packs, "notes.comp.md");
        let (port, path) = page_of(&address);
        let (frames, project) = frames_of(port, &path);
        get(frames, &format!("{project}/{place}")).2
    });
    assert_eq!((first.as_str(), second.as_str()), ("one", "two"));
}
