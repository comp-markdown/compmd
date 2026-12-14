//! A version of this spec, `MAJOR.MINOR` (spec §1): the one this processor implements, and the one a pack is
//! written for, its `package.json`'s `compmd.spec` (spec §6.4).

use serde_json::Value;
use std::fmt;

/// A version of the spec. A minor version only adds to its major version, so a processor reads what an earlier
/// minor version wrote, and warns of a later one.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct SpecVersion {
    pub(crate) major: u64,
    pub(crate) minor: u64,
}

/// How a version stands to the one this processor implements.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum SpecFit {
    /// The same major version, and a minor version it implements.
    Implemented,
    /// The same major version, and a later minor version (W110).
    LaterMinor,
    /// Another major version, which it can't read (F026 for a pack).
    OtherMajor,
}

impl SpecVersion {
    /// The version this processor implements: [`crate::SPEC_VERSION`]'s `MAJOR.MINOR`.
    pub(crate) const IMPLEMENTED: Self = Self::of_revision(crate::SPEC_VERSION);

    /// A revision's version: `1.1` for `1.1` and for `1.1-draft.3`. At compile time, so `IMPLEMENTED` is read from
    /// the one place the revision is written.
    ///
    /// # Panics
    ///
    /// When `revision` isn't `MAJOR.MINOR`, optionally followed by `-…`: the build fails.
    const fn of_revision(revision: &str) -> Self {
        let bytes = revision.as_bytes();
        let (major, at) = Self::number_at(bytes, 0);
        assert!(
            at < bytes.len() && bytes[at] == b'.',
            "SPEC_VERSION isn't MAJOR.MINOR"
        );
        let (minor, end) = Self::number_at(bytes, at + 1);
        assert!(
            end == bytes.len() || bytes[end] == b'-',
            "SPEC_VERSION isn't MAJOR.MINOR"
        );
        Self { major, minor }
    }

    /// The whole number of one or more digits at `start`, and where it ends.
    const fn number_at(bytes: &[u8], start: usize) -> (u64, usize) {
        let mut at = start;
        let mut number = 0;
        while at < bytes.len() && bytes[at].is_ascii_digit() {
            number = number * 10 + (bytes[at] - b'0') as u64;
            at += 1;
        }
        assert!(at > start, "SPEC_VERSION isn't MAJOR.MINOR");
        (number, at)
    }

    /// The version a pack's `package.json` says it is written for: its `compmd.spec`, and `1.0` for a pack without
    /// one, or whose `compmd` is a path.
    ///
    /// # Errors
    ///
    /// The value as written, when it isn't a version `MAJOR.MINOR`.
    pub(crate) fn of_pack(manifest: &Value) -> Result<Self, String> {
        let Some(written) = manifest.get("compmd").and_then(|field| field.get("spec")) else {
            return Ok(Self { major: 1, minor: 0 });
        };
        written
            .as_str()
            .and_then(Self::parse)
            .ok_or_else(|| written.to_string())
    }

    /// `MAJOR.MINOR`, each a whole number.
    fn parse(text: &str) -> Option<Self> {
        let (major, minor) = text.split_once('.')?;
        let digits = |part: &str| !part.is_empty() && part.bytes().all(|b| b.is_ascii_digit());
        if !digits(major) || !digits(minor) {
            return None;
        }
        Some(Self {
            major: major.parse().ok()?,
            minor: minor.parse().ok()?,
        })
    }

    /// How this version stands to [`Self::IMPLEMENTED`].
    pub(crate) fn fit(self) -> SpecFit {
        let implemented = Self::IMPLEMENTED;
        if self.major != implemented.major {
            SpecFit::OtherMajor
        } else if self.minor > implemented.minor {
            SpecFit::LaterMinor
        } else {
            SpecFit::Implemented
        }
    }
}

impl fmt::Display for SpecVersion {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}", self.major, self.minor)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn of(manifest: &Value) -> Result<String, String> {
        SpecVersion::of_pack(manifest).map(|version| version.to_string())
    }

    #[test]
    fn a_pack_without_a_version_is_written_for_one_point_zero() {
        assert_eq!(of(&json!({ "name": "@acme/kit" })), Ok("1.0".to_string()));
        assert_eq!(
            of(&json!({ "compmd": "kit.comp.md" })),
            Ok("1.0".to_string())
        );
        assert_eq!(
            of(&json!({ "compmd": { "library": "dist/index.js" } })),
            Ok("1.0".to_string())
        );
        assert_eq!(
            of(&json!({ "compmd": { "spec": "1.12" } })),
            Ok("1.12".to_string())
        );
    }

    #[test]
    fn a_value_that_isnt_major_dot_minor_is_refused_as_written() {
        for written in [
            json!("1"),
            json!("1.0.0"),
            json!("v1.0"),
            json!("1."),
            json!(".1"),
            json!(1.0),
        ] {
            let expected = written.to_string();
            assert_eq!(of(&json!({ "compmd": { "spec": written } })), Err(expected));
        }
    }

    #[test]
    fn a_version_fits_by_its_major_and_minor() {
        let SpecVersion { major, minor } = SpecVersion::IMPLEMENTED;
        let fit = |major, minor| SpecVersion { major, minor }.fit();
        assert_eq!(fit(major, 0), SpecFit::Implemented);
        assert_eq!(fit(major, minor), SpecFit::Implemented);
        assert_eq!(fit(major, minor + 1), SpecFit::LaterMinor);
        assert_eq!(fit(major + 1, 0), SpecFit::OtherMajor);
        assert_eq!(fit(major - 1, 9), SpecFit::OtherMajor);
    }

    #[test]
    fn a_revision_s_version_is_its_major_and_minor_a_draft_s_too() {
        assert_eq!(
            SpecVersion::IMPLEMENTED.to_string(),
            crate::SPEC_VERSION.split('-').next().unwrap_or_default()
        );
        assert_eq!(
            SpecVersion::of_revision("1.12"),
            SpecVersion {
                major: 1,
                minor: 12
            }
        );
        assert_eq!(
            SpecVersion::of_revision("2.0-draft.3"),
            SpecVersion { major: 2, minor: 0 }
        );
    }

    #[test]
    #[should_panic(expected = "SPEC_VERSION isn't MAJOR.MINOR")]
    fn a_revision_without_a_minor_version_is_refused() {
        let _ = SpecVersion::of_revision("1");
    }
}
