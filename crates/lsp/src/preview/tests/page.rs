//! The page under its token, the frames on their own port, and the `Host` check on both.

use super::*;

#[test]
fn the_page_is_under_its_token_and_given_the_frames_origin() {
    let preview = preview(None);
    let (port, token) = page_of(&preview);
    assert_eq!(token.len(), "/".len() + 32 + "/".len());
    let (status, head, page) = get(port, &token);
    assert_eq!(status, 200);
    assert!(head.contains("text/html"), "{head}");
    assert!(
        page.starts_with("<!doctype html><html><head><script>globalThis.__COMPMD__"),
        "{page}"
    );
    assert_ne!(frames_port(&preview), port, "an origin of their own");
    let (status, head, script) = get(port, &format!("{token}assets/index.js"));
    assert_eq!((status, script.as_str()), (200, "export {};"));
    assert!(head.contains("text/javascript"), "{head}");
    for elsewhere in [
        "/",
        "/assets/index.js",
        &format!("{token}none.js"),
        &format!("{token}../x"),
    ] {
        assert_eq!(get(port, elsewhere).0, 404, "{elsewhere}");
    }
    assert_eq!(
        ask(port, "POST", &token, Some(&format!("127.0.0.1:{port}"))).0,
        405
    );
}

#[test]
fn a_request_whose_host_isnt_the_servers_own_is_refused() {
    let preview = preview(None);
    let (port, token) = page_of(&preview);
    let frames = frames_port(&preview);
    for host in [
        Some(format!("localhost:{port}")),
        Some("evil.example".to_owned()),
        None,
    ] {
        assert_eq!(ask(port, "GET", &token, host.as_deref()).0, 403, "{host:?}");
    }
    let frame = format!("/frames/{HASH}/strict.html");
    assert_eq!(
        ask(frames, "GET", &frame, Some(&format!("127.0.0.1:{port}"))).0,
        403,
        "the page's host"
    );
}

#[test]
fn the_frames_are_served_by_the_contract_on_their_port() {
    let preview = preview(None);
    let frames = frames_port(&preview);
    let (status, head, body) = get(frames, &format!("/frames/{HASH}/strict.html"));
    assert_eq!((status, body.as_str()), (200, "<!doctype html>"));
    assert!(
        head.to_ascii_lowercase()
            .contains("content-security-policy"),
        "{head}"
    );
    assert_eq!(get(frames, "/frames/other/strict.html").0, 404);
    let (status, head, stylesheet) = get(frames, "/host-styles/github.css");
    assert_eq!(
        (status, stylesheet.as_str()),
        (200, "@import \"reference.css\";")
    );
    let head = head.to_ascii_lowercase();
    assert!(head.contains("text/css"), "{head}");
    assert!(head.contains("access-control-allow-origin: *"), "{head}");
    assert_eq!(get(frames, "/host-styles/fancy.css").0, 404, "not built");
    assert_eq!(
        get(frames, "/host-styles/notes.txt").0,
        404,
        "not a stylesheet"
    );
    assert_eq!(
        get(frames, "/packs/@kit/notes@1.0.0/index.comp.md").0,
        404,
        "no store"
    );
}
