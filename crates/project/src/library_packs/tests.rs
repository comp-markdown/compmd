use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;

use compmd::{Ambient, ParseOptions, Processor};

use crate::config::Config;
use crate::lock_file::integrities;
use crate::pack_folders::PackFolders;
use crate::project_files::tests::Memory;

use super::*;

/// A blog made as the music post says: `@kit/chord` installed, which needs two library packs npm installed beside it,
/// one of which needs a third; and names a library that isn't installed, one that isn't a library pack, and a runtime.
fn blog() -> Memory {
    Memory::of([
        (
            "/blog/package.json",
            r#"{"dependencies": {"@kit/chord": "^1"}}"#,
        ),
        (
            "/blog/node_modules/@kit/chord/package.json",
            r#"{"name": "@kit/chord", "version": "1.0.0", "compmd": "index.comp.md", "peerDependencies": {"@kit/shapes": "^0.5", "@kit/player": "^1.9", "@kit/absent": "^1", "@kit/notes": "^2", "svelte": "^5"}}"#,
        ),
        ("/blog/node_modules/@kit/chord/index.comp.md", "# Chord"),
        (
            "/blog/node_modules/@kit/shapes/package.json",
            r#"{"name": "@kit/shapes", "version": "0.5.1", "compmd": {"library": "dist/index.js"}}"#,
        ),
        (
            "/blog/node_modules/@kit/player/package.json",
            r#"{"name": "@kit/player", "version": "1.9.0", "compmd": {"library": "dist/index.js"}, "peerDependencies": {"@kit/audio": "^2"}}"#,
        ),
        (
            "/node_modules/@kit/audio/package.json",
            r#"{"name": "@kit/audio", "version": "2.1.0", "compmd": {"library": "dist/index.js"}}"#,
        ),
        (
            "/blog/node_modules/@kit/notes/package.json",
            r#"{"name": "@kit/notes", "version": "2.0.0"}"#,
        ),
        (
            "/blog/package-lock.json",
            r#"{"packages": {"node_modules/@kit/shapes": {"version": "0.5.1", "integrity": "sha512-shapes"}}}"#,
        ),
    ])
}

/// The diagnostics' codes of a document that imports `@kit/chord` with `files`' installed packs, as a host processes it
/// with `PackFolders` and no configuration.
fn diagnostics_with(files: Memory) -> Vec<String> {
    let root = Path::new("/blog");
    let integrities = integrities(root, &files);
    let packs = PackFolders::installed(root, Arc::new(files), &integrities).expect("the packs");
    let policy = Config::default()
        .translated(|key| key.parse().ok(), &BTreeMap::new())
        .policy;
    let text = "---\nmd:\n  import:\n    - from: \"@kit/chord@1\"\n      names: \"*\"\n---\n\n# Silent Night\n";
    Processor::new("post.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve_with((), packs, &Ambient::default(), &policy)
        .diagnostics()
        .iter()
        .map(|diagnostic| diagnostic.code.to_string())
        .collect()
}

#[test]
fn a_document_gets_the_library_packs_from_the_disk_with_no_w121() {
    let chord = |shapes: bool| {
        let mut files = vec![
            (
                "/blog/package.json",
                r#"{"dependencies": {"@kit/chord": "^1"}}"#,
            ),
            (
                "/blog/node_modules/@kit/chord/package.json",
                r#"{"name": "@kit/chord", "version": "1.0.0", "compmd": "index.comp.md", "peerDependencies": {"@kit/shapes": "^0.5"}}"#,
            ),
            ("/blog/node_modules/@kit/chord/index.comp.md", "# Chord"),
        ];
        if shapes {
            files.push((
                "/blog/node_modules/@kit/shapes/package.json",
                r#"{"name": "@kit/shapes", "version": "0.5.1", "compmd": {"library": "dist/index.js"}}"#,
            ));
            files.push((
                "/blog/node_modules/@kit/shapes/dist/index.js",
                "export const shape = 1;",
            ));
        }
        Memory::of(files)
    };
    assert_eq!(diagnostics_with(chord(true)), Vec::<String>::new());
    assert_eq!(
        diagnostics_with(chord(false)),
        ["W121"],
        "a library pack that isn't installed"
    );
}

fn found(packs: &[PackFolder]) -> Vec<String> {
    packs.iter().map(|pack| pack.release.to_string()).collect()
}

#[test]
fn the_library_packs_the_installed_packs_need_are_found_with_their_own() {
    let files = blog();
    let root = Path::new("/blog");
    let packs =
        PackFolders::installed(root, &files, &integrities(root, &files)).expect("the packs");
    assert_eq!(found(packs.packs()), ["@kit/chord@1.0.0"]);
    let libraries = packs.libraries();
    assert_eq!(
        found(libraries),
        ["@kit/audio@2.1.0", "@kit/player@1.9.0", "@kit/shapes@0.5.1"],
        "a library pack's own, from a node_modules above the root; not one that isn't installed, isn't a library pack, or is a runtime"
    );
    assert_eq!(libraries[0].dir, Path::new("/node_modules/@kit/audio"));
    assert_eq!(
        libraries[2].integrity,
        Some("sha512-shapes".parse().expect("an integrity"))
    );
}

#[test]
fn a_library_named_otherwise_or_needed_twice_is_found_once_or_not_at_all() {
    let files = Memory::of([
        (
            "/blog/node_modules/@kit/a/package.json",
            r#"{"name": "@kit/a", "peerDependencies": {"@kit/shared": "^1", "@kit/renamed": "^1"}}"#,
        ),
        (
            "/blog/node_modules/@kit/b/package.json",
            r#"{"name": "@kit/b", "peerDependencies": {"@kit/shared": "^1"}}"#,
        ),
        (
            "/blog/node_modules/@kit/shared/package.json",
            r#"{"name": "@kit/shared", "version": "1.0.0", "compmd": {"library": "index.js"}, "peerDependencies": {"@kit/shared": "^1"}}"#,
        ),
        (
            "/blog/node_modules/@kit/renamed/package.json",
            r#"{"name": "@kit/other", "version": "1.0.0", "compmd": {"library": "index.js"}}"#,
        ),
    ]);
    let pack = |name: &str| {
        PackFolder::read(&Path::new("/blog/node_modules").join(name), None, &files).expect("a pack")
    };
    let libraries = library_packs(
        &[pack("@kit/a"), pack("@kit/b")],
        Path::new("/blog"),
        &files,
        &Integrities::new(),
    );
    assert_eq!(found(&libraries), ["@kit/shared@1.0.0"]);
}
