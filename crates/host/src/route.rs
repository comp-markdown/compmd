//! Which file a request names, or why it is refused ([hosting], decision 8): the serving contract's decision, apart
//! from reading the file, so `respond` here and `@compmd/host`'s (this crate as WebAssembly) decide alike.
//!
//! [hosting]: https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md

use compmd_pack::{FilePath, Place};
use http::Method;

use crate::refusal::Refusal;

/// What a request asks for: a file of the frames, a pack's file, or nothing the host serves.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Route {
    /// The file at `path` of the frames' build `hash`, in the bundle: one of the hashes [`route`] was given.
    Frame {
        /// The build's hash, which names its folder, `frames/<hash>/`.
        hash: String,
        /// The file's path in that folder.
        path: FilePath,
    },
    /// A pack's file, in the bundle or the store.
    Pack(Place),
    /// Refused, with why.
    Refused(Refusal),
}

/// What a `method` request for `path` asks for, from a bundle whose frames' builds are `hashes`
/// ([`Manifest::frames_hashes`](crate::Manifest::frames_hashes)).
///
/// The paths it answers are `/frames/<hash>/<path>`, for one of `hashes`, and `/packs/<place>`, where a path is a
/// [`FilePath`], which can't leave its folder; another method than `GET` is refused with `405`, anything else with
/// `404`.
///
/// ```
/// use compmd_host::{route, Refusal, Route};
///
/// let hashes = ["1df336e75685de8c", "2b5c0e9a7d4f8136"];
/// let route = route(&http::Method::GET, "/frames/2b5c0e9a7d4f8136/strict.html", &hashes);
/// assert!(matches!(route, Route::Frame { hash, path } if hash == "2b5c0e9a7d4f8136" && path.as_str() == "strict.html"));
/// let refused = compmd_host::route(&http::Method::GET, "/frames/1df336e75685de8c/../x", &hashes);
/// assert_eq!(refused, Route::Refused(Refusal::NOT_SERVED));
/// ```
#[must_use]
pub fn route(method: &Method, path: &str, hashes: &[&str]) -> Route {
    if method != Method::GET {
        return Route::Refused(Refusal::ONLY_GET);
    }
    file_of(path, hashes).unwrap_or(Route::Refused(Refusal::NOT_SERVED))
}

/// The file `path` names, if it names one: each segment decoded first, so `my%20chart.js` is `my chart.js` and a
/// decoded `..` is refused as a written one is (audit B12).
fn file_of(path: &str, hashes: &[&str]) -> Option<Route> {
    let decoded = path
        .strip_prefix('/')?
        .split('/')
        .map(decoded)
        .collect::<Option<Vec<String>>>()?;
    let parts: Vec<&str> = decoded.iter().map(String::as_str).collect();
    match parts.as_slice() {
        ["frames", given, file @ ..] if hashes.contains(given) => {
            FilePath::new(file.join("/")).ok().map(|path| Route::Frame {
                hash: (*given).to_owned(),
                path,
            })
        }
        ["packs", place @ ..] => Place::from_parts(place).map(Route::Pack),
        _ => None,
    }
}

/// `segment` with its percent escapes decoded, as a URL's path segment is; `None` for an escape that isn't `%` and two
/// hex digits, bytes that aren't UTF-8, or a `/` an escape would add, which would make another segment.
fn decoded(segment: &str) -> Option<String> {
    let bytes = segment.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while let Some(&byte) = bytes.get(at) {
        if byte == b'%' {
            let hex = bytes.get(at + 1..at + 3)?;
            if !hex.iter().all(u8::is_ascii_hexdigit) {
                return None;
            }
            out.push(u8::from_str_radix(std::str::from_utf8(hex).ok()?, 16).ok()?);
            at += 3;
        } else {
            out.push(byte);
            at += 1;
        }
    }
    String::from_utf8(out)
        .ok()
        .filter(|text| !text.contains('/'))
}
