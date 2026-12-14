//! The headers the serving contract answers with ([hosting], decision 8): a served file's, which sandbox it, and a
//! refusal's.
//!
//! [hosting]: https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md

use crate::content_type::content_type;

/// The headers every served file has, beside its type.
const SERVED: [(&str, &str); 5] = [
    // Sandboxed even when a frame document is opened outside a frame.
    ("content-security-policy", "sandbox allow-scripts"),
    // A frame's module scripts come from an opaque origin, so they are cross-origin requests.
    ("access-control-allow-origin", "*"),
    // A page that checks how its frames are served (a host's check) reads these headers.
    ("access-control-expose-headers", "*"),
    ("x-content-type-options", "nosniff"),
    // A frame's path names its build, a pack's its version, so what it serves never changes.
    ("cache-control", "max-age=31536000, immutable"),
];

/// The player page's path in a frames' build ([embeds under the host's policy], decision 3).
///
/// [embeds under the host's policy]: https://github.com/comp-markdown/compmd/blob/main/docs/embeds-under-the-host-policy.md
const PLAYER_PAGE: &str = "player.html";

/// The headers of the file at `path`, served: its type, by its extension, and those that sandbox it. A pack's file is
/// served with these, whatever its name; a frames' build's, with [`frame_headers`].
///
/// ```
/// let headers = compmd_host::served_headers("strict.html");
/// assert!(headers.contains(&("content-type", "text/html; charset=utf-8")));
/// assert!(headers.contains(&("content-security-policy", "sandbox allow-scripts")));
/// ```
#[must_use]
pub fn served_headers(path: &str) -> Vec<(&'static str, &'static str)> {
    let mut headers = vec![("content-type", content_type(path))];
    headers.extend(SERVED);
    headers
}

/// The headers of the file at `path` of a frames' build, served: [`served_headers`], but for the player page, which
/// goes without the `sandbox` policy. That policy would give it an opaque origin, and the provider's page it frames
/// too, so the provider's player would draw nothing; the page carries its own policy, and the frame the host's page
/// makes for it has the player's flags.
///
/// ```
/// let player = compmd_host::frame_headers("player.html");
/// assert!(player.contains(&("x-content-type-options", "nosniff")));
/// assert!(!player.iter().any(|(name, _)| *name == "content-security-policy"));
/// assert_eq!(compmd_host::frame_headers("strict.html"), compmd_host::served_headers("strict.html"));
/// ```
#[must_use]
pub fn frame_headers(path: &str) -> Vec<(&'static str, &'static str)> {
    let mut headers = served_headers(path);
    if path == PLAYER_PAGE {
        headers.retain(|(name, _)| *name != "content-security-policy");
    }
    headers
}

/// The headers of a refusal: plain text, readable from any origin, so a page reads why.
#[must_use]
pub fn refusal_headers() -> [(&'static str, &'static str); 2] {
    [
        ("content-type", "text/plain; charset=utf-8"),
        ("access-control-allow-origin", "*"),
    ]
}
