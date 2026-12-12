use std::collections::BTreeMap;

use super::VerifiedRelease;
use crate::registry::integrity::integrity_of;
use crate::registry::local_registry::tarball;
use crate::registry::step::KeptRelease;

fn release(integrity: String) -> KeptRelease {
    KeptRelease {
        pack: "@kit/notes".parse().expect("a pack"),
        version: "1.0.0".parse().expect("a version"),
        integrity,
    }
}

fn pack_tarball() -> Vec<u8> {
    let files = BTreeMap::from([
        (
            "package.json".to_owned(),
            br#"{"name":"@kit/notes"}"#.to_vec(),
        ),
        ("icon.png".to_owned(), vec![0x89, 0x50, 0xff]),
    ]);
    tarball(&files)
}

#[test]
fn a_tarball_that_matches_its_integrity_is_read_into_its_files() {
    let bytes = pack_tarball();
    let verified =
        VerifiedRelease::from_tarball(release(integrity_of(&bytes)), &bytes, 1 << 20, 1 << 20)
            .expect("a tarball")
            .expect("it matches");
    assert_eq!(verified.release().integrity, integrity_of(&bytes));
    assert_eq!(
        verified.files().text.keys().collect::<Vec<_>>(),
        ["package.json"]
    );
    assert_eq!(
        verified.files().binary.get("icon.png"),
        Some(&vec![0x89, 0x50, 0xff])
    );
    let (kept, files) = verified.clone().into_parts();
    assert_eq!((&kept, &files), (verified.release(), verified.files()));
}

#[test]
fn a_tarball_that_doesnt_match_is_none_and_never_read() {
    let bytes = pack_tarball();
    let other = integrity_of(b"another tarball");
    assert_eq!(
        VerifiedRelease::from_tarball(release(other.clone()), &bytes, 1 << 20, 1 << 20),
        Ok(None)
    );
    assert_eq!(
        VerifiedRelease::from_tarball(release(other), b"not gzip", 1 << 20, 1 << 20),
        Ok(None),
        "the integrity is checked before the bytes are read"
    );
}

#[test]
fn a_matching_tarball_past_a_limit_or_not_gzip_is_an_error() {
    let bytes = pack_tarball();
    let matching = || release(integrity_of(&bytes));
    assert!(VerifiedRelease::from_tarball(matching(), &bytes, 1 << 20, 4).is_err());
    assert!(
        VerifiedRelease::from_tarball(release(integrity_of(b"x")), b"x", 1 << 20, 1 << 20).is_err()
    );
}

#[test]
fn it_is_written_as_its_release_and_files() {
    let bytes = pack_tarball();
    let verified =
        VerifiedRelease::from_tarball(release(integrity_of(&bytes)), &bytes, 1 << 20, 1 << 20)
            .expect("a tarball")
            .expect("it matches");
    let json = serde_json::to_value(&verified).expect("JSON");
    assert_eq!(json["release"]["pack"], "@kit/notes");
    assert_eq!(
        json["files"]["text"]["package.json"],
        r#"{"name":"@kit/notes"}"#
    );
}
