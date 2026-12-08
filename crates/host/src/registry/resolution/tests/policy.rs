//! What a release must be before it is taken: the host's policy, the integrity its registry publishes or its
//! import pins, and a tarball within the cap that reads as a tar.

use super::*;
use crate::registry::DeniedPack;
use crate::registry::tar::tests::gzip;

#[test]
fn the_policy_holds_before_any_download() {
    let mut host = Host {
        imports: vec![
            import("@kit/big", "1"),
            import("@kit/unsized", "1"),
            import("@kit/sha1", "1"),
            import("@kit/old", "1"),
        ],
        ..Host::default()
    }
    .with_releases(&[
        ("@kit/big", "1.0.0", MERMAID),
        ("@kit/unsized", "1.0.0", MERMAID),
        ("@kit/sha1", "1.0.0", MERMAID),
        ("@kit/old", "1.0.0", MERMAID),
    ]);
    host.edit_metadata("@kit/big", |metadata| {
        metadata["versions"]["1.0.0"]["dist"]["unpackedSize"] = json!(25_000_000);
    });
    host.edit_metadata("@kit/unsized", |metadata| {
        metadata["versions"]["1.0.0"]["dist"]
            .as_object_mut()
            .expect("dist")
            .remove("unpackedSize");
    });
    host.edit_metadata("@kit/sha1", |metadata| {
        metadata["versions"]["1.0.0"]["dist"]["integrity"] = json!("sha1-abc");
    });
    let mut options = npm();
    options.deny.push(DeniedPack {
        pack: name("@kit/old"),
        version: Some("<2".into()),
    });
    let resolved = host.resolve(options);
    assert_eq!(
        resolved.refused,
        BTreeMap::from([
            (name("@kit/big"), "`@kit/big@1.0.0` is 25.0 MB unpacked, more than this host's 10 MB".to_owned()),
            (name("@kit/sha1"), "its registry publishes no SHA-512 integrity for `@kit/sha1@1.0.0`, so it can't be checked".to_owned()),
            (
                name("@kit/unsized"),
                "its registry doesn't say how large `@kit/unsized@1.0.0` is, and this host takes packs up to 10 MB".to_owned()
            ),
        ])
    );
    assert_eq!(
        resolved.releases[&name("@kit/old")][0].files,
        BTreeMap::new(),
        "denied: the processor's F026, no files"
    );
    assert!(
        host.log.iter().all(|line| !line.starts_with("tarball")),
        "nothing downloaded: {:?}",
        host.log
    );
}

#[test]
fn a_tarball_is_checked_against_its_integrity_and_its_registry() {
    let mut host = mermaid_host();
    host.tarballs.insert(
        format!("{NPM}@kit/mermaid/-/1.2.0.tgz"),
        Answer::Tarball {
            bytes: tarball(&[("index.comp.md", b"# Changed")]),
        },
    );
    let release = &host.resolve(npm()).releases[&name("@kit/mermaid")][0];
    assert_eq!(
        release.broken.as_deref(),
        Some("its tarball doesn't match the integrity its registry publishes")
    );
    assert_eq!(release.files, BTreeMap::new());
    let mut elsewhere = mermaid_host();
    elsewhere.edit_metadata("@kit/mermaid", |metadata| {
        metadata["versions"]["1.2.0"]["dist"]["tarball"] = json!("https://evil.example/x.tgz");
    });
    assert!(
        elsewhere.resolve(npm()).problems[0]
            .message
            .contains("isn't on its registry's origin")
    );
}

#[test]
fn a_tarball_past_the_cap_or_unreadable_is_a_problem() {
    let url = format!("{NPM}@kit/mermaid/-/1.2.0.tgz");
    let mut large = mermaid_host();
    large.tarballs.insert(
        url.clone(),
        Answer::Tarball {
            bytes: vec![0; 10_000_001],
        },
    );
    assert_eq!(
        large.resolve(npm()).problems[0].message,
        format!("{url} is larger than 10000000 bytes")
    );
    let mut failed = mermaid_host();
    failed.tarballs.insert(
        url.clone(),
        Answer::Failed {
            message: "reset".into(),
        },
    );
    assert_eq!(failed.resolve(npm()).problems[0].message, "reset");
    let unreadable = |bytes: Vec<u8>| {
        let mut host = mermaid_host();
        host.edit_metadata("@kit/mermaid", |metadata| {
            metadata["versions"]["1.2.0"]["dist"]["integrity"] = json!(integrity_of(&bytes));
        });
        host.tarballs.insert(url.clone(), Answer::Tarball { bytes });
        host.resolve(npm()).problems[0].message.clone()
    };
    assert_eq!(unreadable(b"not gzip".to_vec()), "the tarball isn't gzip");
    assert!(
        unreadable(gzip(&[1; 700])).contains("tar"),
        "gzip of something not a tar"
    );
}

#[test]
fn a_pinned_integrity_is_checked_and_a_kept_pinned_release_needs_no_registry() {
    let mut host = Host::default().with_releases(&[("@kit/mermaid", "1.2.0", MERMAID)]);
    let pinned = MissingPack {
        integrity: Some("sha512-other".parse().expect("an integrity")),
        ..import("@kit/mermaid", "1.2.0")
    };
    host.imports = vec![pinned.clone()];
    let release = &host.resolve(npm()).releases[&name("@kit/mermaid")][0];
    assert_eq!(release.files, BTreeMap::new(), "the processor's F035");
    let mut kept = Host {
        imports: vec![pinned],
        ..Host::default()
    };
    let key = KeptRelease {
        pack: name("@kit/mermaid"),
        version: Version::new(1, 2, 0),
        integrity: "sha512-other".into(),
    }
    .key();
    kept.kept_files.insert(
        key,
        Files {
            text: BTreeMap::from([("index.comp.md".into(), "# Pinned".into())]),
            binary: BTreeMap::new(),
        },
    );
    let resolved = kept.resolve(npm());
    assert_eq!(
        resolved.releases[&name("@kit/mermaid")][0].files["index.comp.md"],
        "# Pinned"
    );
    assert_eq!(kept.log, Vec::<String>::new());
}
