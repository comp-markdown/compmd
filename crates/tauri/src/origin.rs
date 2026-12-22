//! Where the bundle is served, and how the page learns it (docs/tauri-plugin.md, decision 5).

use serde_json::json;

/// Whether Tauri serves custom schemes over http on this platform.
pub const OVER_HTTP: bool = cfg!(any(windows, target_os = "android"));

/// The origin of the scheme `scheme`: Tauri serves custom schemes as `<scheme>://localhost`, and over http as
/// `http://<scheme>.localhost` on Windows and Android.
pub fn origin_of(scheme: &str) -> String {
    origin_on(scheme, OVER_HTTP)
}

/// The origin of the scheme `scheme`, served over http or not.
pub fn origin_on(scheme: &str, over_http: bool) -> String {
    if over_http {
        format!("http://{scheme}.localhost")
    } else {
        format!("{scheme}://localhost")
    }
}

/// The script that gives the app's pages the origin, and the player page's when it has one of its own, as
/// `createSandbox` reads them. Tauri runs it in the main frame only, before the page's own scripts.
pub fn init_script(origin: &str, player: Option<&str>) -> String {
    let given = player.map_or_else(
        || json!({ "origin": origin }),
        |player| json!({ "origin": origin, "player": player }),
    );
    format!("globalThis.__COMPMD__ = Object.freeze({given});")
}

/// Whether `name` is a scheme's name (RFC 3986): a letter, then letters, digits, `+`, `-` or `.`; lowercase, as
/// webviews compare them.
pub fn is_scheme(name: &str) -> bool {
    let mut bytes = name.bytes();
    bytes.next().is_some_and(|first| first.is_ascii_lowercase())
        && bytes.all(|byte| {
            byte.is_ascii_lowercase() || byte.is_ascii_digit() || matches!(byte, b'+' | b'-' | b'.')
        })
}
