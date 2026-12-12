//! A store in a folder: a desktop app's data folder, a server's disk.
//!
//! Each release is a folder `<scope>/<name>@<version>/`, with `release.json` (its integrity) and its files under
//! `files/`. A release is written whole into a hidden folder beside it, then renamed into place, so a keep that fails
//! halfway leaves the release that was there ([`keeping`]); and only a folder with `release.json` is a release.

use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use compmd_pack::{FilePath, Integrity, PackName, Place, ReleaseId};
use serde::Deserialize;

use crate::store::Store;
use crate::stored_release::StoredRelease;

/// A folder of kept releases.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FolderStore {
    root: PathBuf,
}

/// What `release.json` holds.
#[derive(Deserialize)]
struct ReleaseRecord {
    integrity: Integrity,
}

impl FolderStore {
    /// The store in `root`, which needn't exist yet.
    #[must_use]
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    /// Every file kept for `release`, by its path in the package, when it is kept.
    #[must_use]
    pub fn files_of(&self, release: &ReleaseId) -> Option<BTreeMap<String, Vec<u8>>> {
        let folder = self.folder(release);
        if !folder.join("release.json").is_file() {
            return None;
        }
        let mut files = BTreeMap::new();
        read_files(&folder.join("files"), "", &mut files).ok()?;
        Some(files)
    }

    /// The folder of `release`: its scope's, then `<name>@<version>`.
    fn folder(&self, release: &ReleaseId) -> PathBuf {
        self.root
            .join(format!("@{}", release.pack.scope()))
            .join(format!("{}@{}", release.pack.name(), release.version))
    }
}

impl Store for FolderStore {
    fn releases(&self, pack: &PackName) -> Vec<StoredRelease> {
        let Ok(entries) = fs::read_dir(self.root.join(format!("@{}", pack.scope()))) else {
            return Vec::new();
        };
        entries
            .flatten()
            .filter_map(|entry| {
                let folder = entry.file_name().into_string().ok()?;
                let version = folder
                    .strip_prefix(pack.name())?
                    .strip_prefix('@')?
                    .parse()
                    .ok()?;
                let kept: ReleaseRecord =
                    serde_json::from_slice(&fs::read(entry.path().join("release.json")).ok()?)
                        .ok()?;
                Some(StoredRelease {
                    release: ReleaseId::new(pack.clone(), version),
                    integrity: kept.integrity,
                })
            })
            .collect()
    }

    fn file(&self, place: &Place) -> Option<Vec<u8>> {
        let folder = self.folder(&place.release);
        if !folder.join("release.json").is_file() {
            return None;
        }
        let file = joined(folder.join("files"), &place.path);
        file.is_file().then(|| fs::read(file).ok()).flatten()
    }
}

/// Adds the files under `folder` to `files`, each by its path after `prefix`.
fn read_files(
    folder: &Path,
    prefix: &str,
    files: &mut BTreeMap<String, Vec<u8>>,
) -> io::Result<()> {
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = format!("{prefix}{name}");
        if entry.file_type()?.is_dir() {
            read_files(&entry.path(), &format!("{path}/"), files)?;
        } else {
            files.insert(path, fs::read(entry.path())?);
        }
    }
    Ok(())
}

/// `path` under `folder`: a `FilePath` can't leave it.
fn joined(folder: PathBuf, path: &FilePath) -> PathBuf {
    path.parts().fold(folder, |file, part| file.join(part))
}

#[cfg(any(test, feature = "registry"))]
mod keeping;
#[cfg(test)]
mod tests;
