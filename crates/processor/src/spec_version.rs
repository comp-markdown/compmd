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
    /// The version this processor implements.
    pub(crate) const IMPLEMENTED: Self = Self { major: 1, minor: 0 };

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
        let fit = |major, minor| SpecVersion { major, minor }.fit();
        assert_eq!(fit(1, 0), SpecFit::Implemented);
        assert_eq!(fit(1, 1), SpecFit::LaterMinor);
        assert_eq!(fit(2, 0), SpecFit::OtherMajor);
        assert_eq!(fit(0, 9), SpecFit::OtherMajor);
    }
}
