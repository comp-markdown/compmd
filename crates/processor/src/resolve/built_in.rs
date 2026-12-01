//! The `@compmd/` packs the processor builds in besides `@compmd/core` (spec §6.4): served, never fetched, when the
//! host lists one as ambient, and trusted, since their components' code ships with the processor's host. Only
//! `@compmd/basics` today: the components a sandbox ships (`foldable`, `tabs` and `tab`, and later `steps`).

use crate::host::Release;
use compmd_pack::{PackName, Place};
use semver::Version;

/// A pack the processor builds in: its name, its version and its document.
struct BuiltIn {
    name: &'static str,
    version: Version,
    document: &'static str,
}

use crate::BASICS;

/// The packs the processor builds in, `@compmd/core` aside.
fn built_ins() -> [BuiltIn; 1] {
    [BuiltIn {
        name: BASICS,
        version: Version::new(1, 0, 0),
        document: include_str!("basics.comp.md"),
    }]
}

/// The built-in pack `pack` names, if it names one.
fn built_in(pack: &PackName) -> Option<BuiltIn> {
    built_ins()
        .into_iter()
        .find(|built_in| pack.as_str() == built_in.name)
}

/// Whether the processor builds `pack` in, so its components are trusted (spec §15).
pub(crate) fn is_built_in(pack: &PackName) -> bool {
    built_in(pack).is_some()
}

/// The release of the built-in `pack`: none for any other.
pub(crate) fn releases(pack: &PackName) -> Vec<Release> {
    built_in(pack)
        .map(|built_in| Release {
            version: built_in.version,
            integrity: None,
            broken: None,
        })
        .into_iter()
        .collect()
}

/// A file of a built-in pack's release: its `package.json` or its document; `None` for anything else.
pub(crate) fn file(place: &Place) -> Option<String> {
    let built_in = built_in(&place.release.pack)
        .filter(|built_in| built_in.version == place.release.version)?;
    match place.path.as_str() {
        "package.json" => Some(format!(
            r#"{{"name": "{}", "version": "{}"}}"#,
            built_in.name, built_in.version
        )),
        "index.comp.md" => Some(built_in.document.to_string()),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use compmd_pack::{FilePath, ReleaseId};

    fn place(pack: &str, version: Version, path: &str) -> Place {
        Place::new(
            ReleaseId::new(pack.parse().expect("a name"), version),
            FilePath::new(path).expect("a path"),
        )
    }

    #[test]
    fn basics_is_built_in_at_one_release_with_its_manifest_and_document() {
        let basics: PackName = BASICS.parse().expect("a name");
        assert!(is_built_in(&basics));
        let releases = releases(&basics);
        assert_eq!(releases.len(), 1);
        let version = releases[0].version.clone();
        let manifest = file(&place(BASICS, version.clone(), "package.json")).expect("a manifest");
        assert_eq!(
            manifest,
            r#"{"name": "@compmd/basics", "version": "1.0.0"}"#
        );
        let document = file(&place(BASICS, version.clone(), "index.comp.md")).expect("a document");
        assert!(document.contains("component=foldable signature"));
        assert_eq!(file(&place(BASICS, version, "other.comp.md")), None);
    }

    #[test]
    fn nothing_else_is_built_in() {
        let other: PackName = "@compmd/extras".parse().expect("a name");
        assert!(!is_built_in(&other));
        assert_eq!(releases(&other).len(), 0);
        assert_eq!(
            file(&place(
                "@compmd/extras",
                Version::new(1, 0, 0),
                "package.json"
            )),
            None
        );
        assert_eq!(
            file(&place(BASICS, Version::new(2, 0, 0), "package.json")),
            None
        );
    }
}
