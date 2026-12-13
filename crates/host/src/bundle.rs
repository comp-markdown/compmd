//! A bundle: its manifest and its files ([hosting], decision 3).
//!
//! [hosting]: https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md

use std::collections::BTreeMap;
use std::path::Path;

use compmd_pack::{FilePath, Place};

use crate::bundle_error::BundleError;
use crate::files::Files;
use crate::manifest::Manifest;
use crate::store::Store;

/// The manifest's path in a bundle.
pub const MANIFEST: &str = "manifest.json";

/// A bundle the host serves.
#[derive(Clone, Debug, PartialEq)]
pub struct Bundle {
    manifest: Manifest,
    files: Files,
}

impl Bundle {
    /// The bundle embedded in a binary: its files by path, sorted, `manifest.json` among them.
    ///
    /// # Errors
    ///
    /// [`BundleError`] when it has no manifest, or one that can't be used.
    pub fn embedded(files: &'static [(&'static str, &'static [u8])]) -> Result<Self, BundleError> {
        Self::with(Files::Embedded(files))
    }

    /// The bundle in `folder`.
    ///
    /// # Errors
    ///
    /// [`BundleError`] when it has no manifest, or one that can't be used.
    pub fn read(folder: &Path) -> Result<Self, BundleError> {
        Self::with(Files::Folder(folder.to_path_buf()))
    }

    /// A bundle of `files`, by path, `manifest.json` among them: for a host's tests.
    ///
    /// # Errors
    ///
    /// [`BundleError`] when it has no manifest, or one that can't be used.
    pub fn from_files<P: Into<String>>(
        files: impl IntoIterator<Item = (P, Vec<u8>)>,
    ) -> Result<Self, BundleError> {
        let files: BTreeMap<String, Vec<u8>> = files
            .into_iter()
            .map(|(path, bytes)| (path.into(), bytes))
            .collect();
        Self::with(Files::Owned(files))
    }

    fn with(files: Files) -> Result<Self, BundleError> {
        let text = files.read(MANIFEST).ok_or(BundleError::NoManifest)?;
        let manifest = Manifest::parse(&String::from_utf8_lossy(&text))?;
        Ok(Self { manifest, files })
    }

    /// Its manifest.
    #[must_use]
    pub const fn manifest(&self) -> &Manifest {
        &self.manifest
    }

    /// The bytes of the file at `path` of the frames' build `hash`, inside `frames/<hash>/`: `None` for a build its
    /// manifest doesn't name ([`Manifest::frames_hashes`]), whatever its folder holds.
    #[must_use]
    pub fn frame_file(&self, hash: &str, path: &FilePath) -> Option<Vec<u8>> {
        self.manifest
            .frames_hashes()
            .any(|named| named == hash)
            .then(|| self.files.read(&format!("frames/{hash}/{path}")))
            .flatten()
    }

    /// The bytes of the pack file at `place`, `packs/<place>`, when the bundle holds that release.
    #[must_use]
    pub fn pack_file(&self, place: &Place) -> Option<Vec<u8>> {
        self.manifest.pack(&place.release)?;
        self.files.read(&format!("packs/{place}"))
    }

    /// The bytes of the pack file at `place`: the bundle's, then `store`'s for a release the bundle doesn't hold, as
    /// the serving contract and the processor's packs both read them.
    #[must_use]
    pub fn pack_file_or(&self, store: &dyn Store, place: &Place) -> Option<Vec<u8>> {
        self.pack_file(place).or_else(|| store.file(place))
    }

    /// The frames' `base` on `origin` (`compmd://localhost`, `https://frames.example`), as `@compmd/sandbox` takes it.
    #[must_use]
    pub fn frames_base(&self, origin: &str) -> String {
        format!(
            "{}/frames/{}/",
            origin.trim_end_matches('/'),
            self.manifest.frames.hash
        )
    }
}

#[cfg(test)]
pub(crate) mod tests;
