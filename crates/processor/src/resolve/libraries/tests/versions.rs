//! The version of a library chosen for each range that asks for it.

use super::*;

#[test]
fn packs_share_the_newest_version_every_range_allows() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/d3": "^7.9", "react": "^19" }))],
        "@acme/maps": [pack("@acme/maps", "1.0.0", "map", json!({ "@kit/d3": "~7.9.0" }))],
        "@kit/d3": [
            library("@kit/d3", "7.9.5", json!({ "library": "./dist/index.js" }), json!({})),
            library("@kit/d3", "7.12.0", json!({ "library": "dist/index.js" }), json!({})),
        ],
    });
    let processed = processed(
        &[("@acme/charts@1", "chart"), ("@acme/maps@1", "map")],
        packs,
        json!({}),
    );
    assert_eq!(messages(&processed), Vec::<String>::new());
    assert_eq!(
        chosen(&processed),
        json!({ "chart": ["@kit/d3: @kit/d3@7.9.5/dist/index.js"], "map": ["@kit/d3: @kit/d3@7.9.5/dist/index.js"] })
    );
    assert_eq!(processed.needed, Vec::<NeededPack>::new());
}

#[test]
fn ranges_that_share_no_version_get_one_each_unless_the_library_is_single() {
    let packs = |single: bool| {
        json!({
            "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^0.170" }))],
            "@acme/maps": [pack("@acme/maps", "1.0.0", "map", json!({ "@kit/three": "^0.171" }))],
            "@kit/three": [
                library("@kit/three", "0.170.2", json!({ "library": "dist/index.js", "single": single }), json!({})),
                library("@kit/three", "0.171.0", json!({ "library": "dist/index.js", "single": single }), json!({})),
            ],
        })
    };
    let two = processed(
        &[("@acme/charts@1", "chart"), ("@acme/maps@1", "map")],
        packs(false),
        json!({}),
    );
    assert_eq!(messages(&two), Vec::<String>::new());
    assert_eq!(
        chosen(&two),
        json!({ "chart": ["@kit/three: @kit/three@0.170.2/dist/index.js"], "map": ["@kit/three: @kit/three@0.171.0/dist/index.js"] })
    );
    let one = processed(
        &[("@acme/charts@1", "chart"), ("@acme/maps@1", "map")],
        packs(true),
        json!({}),
    );
    assert_eq!(
        messages(&one),
        [
            "`@acme/maps@1.0.0` needs `@kit/three` `^0.171`, which can't have two copies in one sandbox, and this document has 0.170.2, for `^0.170`, so its components that use it render their fallbacks"
        ]
    );
    assert_eq!(
        chosen(&one),
        json!({ "chart": ["@kit/three: @kit/three@0.170.2/dist/index.js"], "map": [] })
    );
}

#[test]
fn a_single_librarys_version_serves_every_range_it_matches() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^0.170" }))],
        "@acme/maps": [pack("@acme/maps", "1.0.0", "map", json!({ "@kit/three": "^0.171" }))],
        "@acme/globe": [pack("@acme/globe", "1.0.0", "globe", json!({ "@kit/three": ">=0.170" }))],
        "@kit/three": [
            library("@kit/three", "0.170.2", json!({ "library": "dist/index.js", "single": true }), json!({})),
            library("@kit/three", "0.171.0", json!({ "library": "dist/index.js", "single": true }), json!({})),
        ],
    });
    let processed = processed(
        &[
            ("@acme/charts@1", "chart"),
            ("@acme/maps@1", "map"),
            ("@acme/globe@1", "globe"),
        ],
        packs,
        json!({}),
    );
    assert_eq!(messages(&processed).len(), 1, "`@acme/maps`");
    assert_eq!(
        chosen(&processed)["globe"],
        json!(["@kit/three: @kit/three@0.170.2/dist/index.js"])
    );
}
