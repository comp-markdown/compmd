//! A release whose tarball matched the integrity its registry publishes: the only files a host's cache keeps (audit
//! S20 and A9, [the registry rules]).
//!
//! [the registry rules]: https://github.com/comp-markdown/compmd/blob/main/docs/registry-rules.md

use serde::Serialize;

use super::integrity::integrity_of;
use super::step::{Files, KeptRelease};
use super::tar::{gunzip, untar};

/// A release's files, read from a tarball whose SHA-512 is the integrity the release names. Its one constructor is
/// that check, [`VerifiedRelease::from_tarball`], so a cache that takes one keeps only checked files. It is written as
/// JSON for a host's cache in JavaScript, never read back from it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct VerifiedRelease {
    release: KeptRelease,
    files: Files,
}

impl VerifiedRelease {
    /// `release` read from `tarball`, when its SHA-512 is `release`'s integrity: gunzipped up to `max_gunzipped`
    /// bytes, its files no more than `max_unpacked` bytes. `None` when it doesn't match.
    ///
    /// # Errors
    ///
    /// Why the tarball can't be read: not gzip, past a limit, or not a tar.
    pub(super) fn from_tarball(
        release: KeptRelease,
        tarball: &[u8],
        max_gunzipped: usize,
        max_unpacked: usize,
    ) -> Result<Option<Self>, String> {
        if integrity_of(tarball) != release.integrity {
            return Ok(None);
        }
        let files = untar(&gunzip(tarball, max_gunzipped)?, max_unpacked)?;
        Ok(Some(Self {
            release,
            files: Files::from(files),
        }))
    }

    /// The release: its pack, version and integrity.
    #[must_use]
    pub fn release(&self) -> &KeptRelease {
        &self.release
    }

    /// Its files.
    #[must_use]
    pub fn files(&self) -> &Files {
        &self.files
    }

    /// The release and its files, apart.
    #[must_use]
    pub fn into_parts(self) -> (KeptRelease, Files) {
        (self.release, self.files)
    }
}

#[cfg(test)]
mod tests;
