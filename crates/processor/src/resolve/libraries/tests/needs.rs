//! What a pack or a library needs: a runtime the host runs, and libraries of its own.

use super::*;

#[test]
fn a_packs_need_of_a_runtime_the_host_runs_at_another_version_is_w121() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "react": "^19" }))],
    });
    let processed = processed(
        &[("@acme/charts@1", "chart")],
        packs,
        json!({ "runtimes": [{ "name": "react", "version": "18.3.0" }] }),
    );
    assert_eq!(processed.diagnostics.len(), 1);
    assert!(
        messages(&processed)[0].contains("`react` `^19`, and this host has 18.3.0"),
        "{:?}",
        messages(&processed)
    );
}

#[test]
fn a_librarys_own_libraries_are_chosen_with_the_document() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/three": "^0.170", "@kit/math": "^1.2" }))],
        "@kit/three": [library("@kit/three", "0.170.2", json!({ "library": "dist/index.js" }), json!({ "@kit/math": "^1", "react": "^19" }))],
        "@kit/math": [
            library("@kit/math", "1.1.0", json!({ "library": "dist/index.js" }), json!({})),
            library("@kit/math", "1.3.0", json!({ "library": "dist/index.js" }), json!({})),
        ],
    });
    let processed = processed(
        &[("@acme/charts@1", "chart")],
        packs,
        json!({ "runtimes": [{ "name": "react", "version": "18.3.0" }] }),
    );
    assert_eq!(
        messages(&processed),
        [
            "`@kit/three@0.170.2` needs `react` `^19`, and this host has 18.3.0, so its components that use it render their fallbacks"
        ]
    );
    assert_eq!(
        chosen(&processed)["chart"],
        json!([
            "@kit/math: @kit/math@1.3.0/dist/index.js",
            "@kit/three: @kit/three@0.170.2/dist/index.js",
            "@kit/three: @kit/three@0.170.2/dist/index.js > @kit/math: @kit/math@1.3.0/dist/index.js",
        ])
    );
}

#[test]
fn libraries_that_name_each_other_are_w121_and_the_cycle_is_cut() {
    let packs = json!({
        "@acme/charts": [pack("@acme/charts", "1.0.0", "chart", json!({ "@kit/a": "^1" }))],
        "@kit/a": [library("@kit/a", "1.0.0", json!({ "library": "dist/index.js" }), json!({ "@kit/b": "^1" }))],
        "@kit/b": [library("@kit/b", "1.0.0", json!({ "library": "dist/index.js" }), json!({ "@kit/a": "^1" }))],
    });
    let processed = processed(&[("@acme/charts@1", "chart")], packs, json!({}));
    assert_eq!(
        messages(&processed),
        [
            "`@kit/b@1.0.0` needs `@kit/a` `^1`, but libraries name each other: `@kit/a` → `@kit/b` → `@kit/a`, so its components that use it render their fallbacks"
        ]
    );
    assert_eq!(
        chosen(&processed)["chart"],
        json!([
            "@kit/a: @kit/a@1.0.0/dist/index.js",
            "@kit/a: @kit/a@1.0.0/dist/index.js > @kit/b: @kit/b@1.0.0/dist/index.js"
        ])
    );
}
