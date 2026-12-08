//! What the registry and the cache answer: the newest matching release, kept lists and files, a failing registry,
//! a pack it doesn't have.

use super::*;
use crate::registry::versions_of;

#[test]
fn resolves_an_import_to_its_newest_matching_release_with_its_files_checked() {
    let mut host = Host {
        imports: vec![import("@kit/mermaid", "1")],
        ..Host::default()
    }
    .with_releases(&[
        ("@kit/mermaid", "1.2.0", MERMAID),
        ("@kit/mermaid", "1.1.0", MERMAID),
        ("@kit/mermaid", "2.0.0", MERMAID),
    ]);
    let resolved = host.resolve(npm());
    let release = &resolved.releases[&name("@kit/mermaid")][0];
    assert_eq!(release.version, Version::new(1, 2, 0));
    assert!(
        release
            .integrity
            .as_deref()
            .is_some_and(|integrity| integrity.starts_with("sha512-"))
    );
    assert_eq!(
        release.files.keys().collect::<Vec<_>>(),
        ["dist/mermaid.js", "index.comp.md", "package.json"]
    );
    assert_eq!(
        resolved.modules["@kit/mermaid@1.2.0/dist/mermaid.js"],
        "export default 1;"
    );
    assert_eq!(
        resolved.files["@kit/mermaid@1.2.0/icons/logo.png"].media_type,
        "image/png"
    );
    assert_eq!(resolved.problems, []);
    assert_eq!(
        host.log,
        [
            "versions https://registry.npmjs.org/@kit%2fmermaid",
            "keep versions @kit/mermaid 3 300",
            "tarball https://registry.npmjs.org/@kit/mermaid/-/1.2.0.tgz",
            "keep @kit/mermaid@1.2.0",
        ]
    );
}

#[test]
fn takes_kept_versions_and_files_without_the_registry() {
    let mut host = mermaid_host();
    let Some(Ok((_, body))) = host.metadata.values().next().cloned() else {
        panic!("metadata");
    };
    let versions = versions_of(&body, NPM).expect("versions");
    let release = KeptRelease {
        pack: name("@kit/mermaid"),
        version: Version::new(1, 2, 0),
        integrity: versions[0].integrity.clone().expect("an integrity"),
    };
    host.kept_versions.insert(
        format!("{NPM}@kit/mermaid"),
        KeptVersions {
            versions,
            fresh: true,
        },
    );
    host.kept_files.insert(
        release.key(),
        Files {
            text: BTreeMap::from([("index.comp.md".into(), "# Kept".into())]),
            binary: BTreeMap::new(),
        },
    );
    let resolved = host.resolve(npm());
    assert_eq!(
        resolved.releases[&name("@kit/mermaid")][0].files["index.comp.md"],
        "# Kept"
    );
    assert_eq!(host.log, Vec::<String>::new(), "nothing fetched");
}

#[test]
fn a_registry_that_fails_gives_the_stale_list_or_a_problem() {
    let mut host = mermaid_host();
    let Some(Ok((_, body))) = host.metadata.values().next().cloned() else {
        panic!("metadata");
    };
    host.kept_versions.insert(
        format!("{NPM}@kit/mermaid"),
        KeptVersions {
            versions: versions_of(&body, NPM).expect("versions"),
            fresh: false,
        },
    );
    host.metadata.insert(
        metadata_url(NPM, &name("@kit/mermaid")),
        Err("offline".into()),
    );
    assert_eq!(
        host.resolve(npm()).releases[&name("@kit/mermaid")].len(),
        1,
        "the stale list"
    );
    let mut failing = Host {
        imports: vec![import("@kit/mermaid", "1")],
        ..Host::default()
    };
    failing.metadata.insert(
        metadata_url(NPM, &name("@kit/mermaid")),
        Ok((500, String::new())),
    );
    assert_eq!(
        failing.resolve(npm()).problems,
        [Problem {
            pack: name("@kit/mermaid"),
            message: "https://registry.npmjs.org/ answered 500 for `@kit/mermaid`".into()
        }]
    );
    let mut broken = Host {
        imports: vec![import("@kit/mermaid", "1")],
        ..Host::default()
    };
    broken.metadata.insert(
        metadata_url(NPM, &name("@kit/mermaid")),
        Ok((200, "{".into())),
    );
    assert!(
        broken.resolve(npm()).problems[0]
            .message
            .contains("isn't JSON")
    );
}

#[test]
fn a_pack_the_registry_doesnt_have_or_no_release_matches_stays_missing() {
    let mut host = Host {
        imports: vec![import("@kit/none", "1"), import("@kit/mermaid", "^3")],
        ..Host::default()
    }
    .with_releases(&[("@kit/mermaid", "1.2.0", MERMAID)]);
    let resolved = host.resolve(npm());
    assert_eq!(
        (resolved.releases.len(), resolved.problems.len()),
        (0, 0),
        "the processor's F026"
    );
    let mut unscoped = Host {
        imports: vec![import("@kit/mermaid", "1")],
        ..Host::default()
    };
    let options = Options::new(BTreeMap::from([("@other".to_owned(), NPM.to_owned())]));
    assert_eq!(
        unscoped.resolve(options).problems,
        [Problem {
            pack: name("@kit/mermaid"),
            message: "no registry is configured for `@kit/mermaid`'s scope".into()
        }]
    );
}
