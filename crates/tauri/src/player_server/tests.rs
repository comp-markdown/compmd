use super::*;
use crate::tests::bundle;

const PLAYER: &str = "/frames/1df336e75685de8c/player.html";

/// What a server of the tests' bundle answers `request`, `{host}` in it being the server's own.
fn answered(request: &str) -> String {
    let bundle = Arc::new(bundle(Some("compmd://localhost/")));
    let origin = serve(bundle, 0).expect("a port");
    let host = origin.strip_prefix("http://").expect("an http origin");
    let mut stream = TcpStream::connect(host).expect("connected");
    stream
        .write_all(request.replace("{host}", host).as_bytes())
        .expect("sent");
    let mut answer = String::new();
    stream.read_to_string(&mut answer).expect("answered");
    answer
}

/// A browser's `GET` of `path`.
fn get(path: &str) -> String {
    format!("GET {path} HTTP/1.1\r\nHost: {{host}}\r\nAccept: */*\r\n\r\n")
}

#[test]
fn the_player_page_is_served_with_the_contracts_headers_and_no_sandbox() {
    let answer = answered(&get(PLAYER));
    let (head, body) = answer.split_once("\r\n\r\n").expect("a head and a body");
    assert!(head.starts_with("HTTP/1.1 200 OK\r\n"), "{head}");
    assert!(head.contains("content-type: text/html"), "{head}");
    assert!(head.contains("x-content-type-options: nosniff"), "{head}");
    assert!(!head.contains("content-security-policy"), "{head}");
    assert_eq!(body, "<!doctype html><title>player</title>");
}

#[test]
fn only_the_player_page_and_the_frames_scripts_are_served() {
    assert!(is_players("/frames/1df336e75685de8c/player.html"));
    assert!(is_players(
        "/frames/1df336e75685de8c/chunks/player-frame-EUk.js"
    ));
    for other in [
        "/frames/1df336e75685de8c/strict.html",
        "/packs/@kit/bars@1.0.0/package.json",
        "/manifest.json",
    ] {
        let answer = answered(&get(other));
        assert!(answer.starts_with("HTTP/1.1 404 "), "{other}: {answer}");
    }
}

#[test]
fn a_request_for_another_host_or_that_isnt_http_is_refused() {
    let elsewhere = get(PLAYER).replace("{host}", "site.example");
    for request in [elsewhere.as_str(), "nonsense\r\n\r\n", "\r\n\r\n"] {
        let answer = answered(request);
        assert!(answer.starts_with("HTTP/1.1 404 "), "{request}: {answer}");
    }
}
