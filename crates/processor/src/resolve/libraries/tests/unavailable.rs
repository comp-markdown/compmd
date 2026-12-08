//! A library the host hasn't, which it is asked to fetch, and one it can't use, with why.

use super::*;

#[test]
fn a_library_the_host_hasnt_is_listed_for_it_to_fetch() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^0.170", "@kit/plot": "1.0.0", "d3": "^7", "@kit/odd": "not a range" }))],
        "@kit/three": [library("@kit/three", "0.169.0", json!({ "library": "dist/index.js" }), json!({}))],
    });
    let processed = processed(&[("@acme/charts@1", "chart")], packs, json!({}));
    assert_eq!(
        messages(&processed),
        [
            "`@acme/charts@1.0.0` needs `@kit/three` `^0.170`, which this host couldn't get, so its components that use it render their fallbacks",
            "`@acme/charts@1.0.0` needs `@kit/plot` `1.0.0`, which this host couldn't get, so its components that use it render their fallbacks",
        ]
    );
    let needed = |pack: &str, range: &str| NeededPack {
        pack: pack.parse().expect("a pack's name"),
        range: range.into(),
        integrity: None,
        library: true,
    };
    assert_eq!(
        processed.needed,
        [needed("@kit/three", "^0.170"), needed("@kit/plot", "1.0.0")]
    );
    assert_eq!(
        serde_json::to_value(&processed.needed[0]).expect("JSON"),
        json!({ "pack": "@kit/three", "range": "^0.170", "library": true })
    );
}

#[test]
fn a_library_that_cant_be_used_says_why() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({
            "@compmd/three": "^1", "@kit/refused": "^1", "@kit/denied": "^1", "@kit/broken": "^1", "@kit/plain": "^1", "@kit/empty": "^1"
        }))],
        "@kit/refused": [library("@kit/refused", "1.0.0", json!({ "library": "dist/index.js" }), json!({}))],
        "@kit/denied": [library("@kit/denied", "1.0.0", json!({ "library": "dist/index.js" }), json!({}))],
        "@kit/broken": [{ "version": "1.0.0", "broken": "its tarball doesn't match", "files": {} }],
        "@kit/plain": [{ "version": "1.0.0", "files": { "package.json": "{\"name\": \"@kit/plain\"}" } }],
        "@kit/empty": [{ "version": "1.0.0", "files": { "package.json": "{\"compmd\": {\"library\": \"dist/index.js\"}}" } }],
    });
    let policy = json!({ "refused": { "@kit/refused": "larger than this host serves" }, "deny": [{ "pack": "@kit/denied", "reason": "misuse" }] });
    let processed = processed(&[("@acme/charts@1", "chart")], packs, policy);
    let why: Vec<String> = messages(&processed)
        .iter()
        .map(|message| {
            message
                .trim_start_matches("`@acme/charts@1.0.0` needs ")
                .trim_end_matches(", so its components that use it render their fallbacks")
                .to_string()
        })
        .collect();
    assert_eq!(
        why,
        [
            "`@compmd/three` `^1`, which is reserved, so no host fetches it",
            "`@kit/refused` `^1`, but `@kit/refused` isn't available here: larger than this host serves",
            "`@kit/denied` `^1`, but `@kit/denied@1.0.0` is denied here: misuse",
            "`@kit/broken` `^1`, but `@kit/broken@1.0.0`: its tarball doesn't match",
            "`@kit/plain` `^1`, but `@kit/plain@1.0.0` isn't a library pack",
            "`@kit/empty` `^1`, but `@kit/empty@1.0.0` doesn't have its module `dist/index.js`",
        ]
    );
    assert_eq!(processed.needed, Vec::<NeededPack>::new());
}
