//! The spec version a library pack is written for (spec §6.4): another major version, or a value that isn't one, is
//! a library the processor doesn't have (W121); a later minor version is W110, and the library is used.

use super::*;
use crate::spec_version::SpecVersion;

/// The version this processor implements, as its messages name it.
const IMPLEMENTED: SpecVersion = SpecVersion::IMPLEMENTED;

#[test]
fn a_library_written_for_another_major_version_or_none_is_one_the_processor_doesnt_have() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^1", "@kit/odd": "^1" }))],
        "@kit/three": [library("@kit/three", "1.0.0", json!({ "library": "dist/index.js", "spec": "2.0" }), json!({}))],
        "@kit/odd": [library("@kit/odd", "1.0.0", json!({ "library": "dist/index.js", "spec": 1 }), json!({}))],
    });
    let processed = processed(&[("@acme/charts@1", "chart")], packs, json!({}));
    assert_eq!(
        messages(&processed),
        [
            format!("`@acme/charts@1.0.0` needs `@kit/three` `^1`, but `@kit/three@1.0.0` is written for CompMD 2.0, and this processor implements {IMPLEMENTED}, so its components that use it render their fallbacks"),
            "`@acme/charts@1.0.0` needs `@kit/odd` `^1`, but `@kit/odd@1.0.0`'s `compmd.spec` is 1, not a version such as \"1.0\", so its components that use it render their fallbacks".to_string(),
        ]
    );
    assert_eq!(chosen(&processed), json!({ "chart": [] }));
}

#[test]
fn a_library_written_for_a_later_minor_version_is_used_with_w110() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^1" }))],
        "@kit/three": [library("@kit/three", "1.0.0", json!({ "library": "dist/index.js", "spec": "1.4" }), json!({}))],
    });
    let processed = processed(&[("@acme/charts@1", "chart")], packs, json!({}));
    let found: Vec<(Code, &str)> = processed
        .diagnostics
        .iter()
        .map(|diagnostic| (diagnostic.code, diagnostic.message.as_str()))
        .collect();
    let expected = format!(
        "the library `@kit/three@1.0.0` is written for CompMD 1.4; this processor implements {IMPLEMENTED}"
    );
    assert_eq!(found, [(Code::W110, expected.as_str())]);
    assert_eq!(
        chosen(&processed),
        json!({ "chart": ["@kit/three: @kit/three@1.0.0/dist/index.js"] })
    );
}
