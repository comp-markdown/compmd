//! Writing a release into a [`FolderStore`]: whole, into a hidden folder beside its place, then renamed into it. Only
//! a [`crate::registry::FolderCache`] keeps, and only a [`crate::registry::VerifiedRelease`], so the store's files are
//! ones that matched their integrity.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

use compmd_pack::{FilePath, Integrity, ReleaseId};

use super::{FolderStore, joined};

impl FolderStore {
    /// Keeps `release`, its `files` read from a tarball that matched `integrity`, replacing what was kept for it. The
    /// release is written whole before it replaces the one kept: when writing fails, the one kept is still served.
    ///
    /// # Errors
    ///
    /// An I/O error.
    pub(crate) fn keep(
        &self,
        release: &ReleaseId,
        integrity: &Integrity,
        files: impl IntoIterator<Item = (FilePath, Vec<u8>)>,
    ) -> io::Result<()> {
        let _span = tracing::debug_span!("compmd_host::keep", %release).entered();
        let folder = self.folder(release);
        let staging = beside(&folder, "partial");
        let written = write_release(&staging, integrity, files);
        if let Err(error) = &written {
            tracing::warn!(%error, "not kept: writing it failed");
            drop(fs::remove_dir_all(&staging));
            return written;
        }
        let replaced = replace(&folder, &staging);
        if let Err(error) = &replaced {
            tracing::warn!(%error, "not kept: it couldn't take the kept release's place");
            drop(fs::remove_dir_all(&staging));
        }
        replaced
    }
}

/// Writes a release into the new folder `folder`: its `files` under `files/`, then `release.json` with `integrity`.
fn write_release(
    folder: &Path,
    integrity: &Integrity,
    files: impl IntoIterator<Item = (FilePath, Vec<u8>)>,
) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    for (path, bytes) in files {
        let file = joined(folder.join("files"), &path);
        if let Some(parent) = file.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(file, bytes)?;
    }
    let kept = serde_json::json!({ "integrity": integrity }).to_string();
    fs::write(folder.join("release.json"), kept)
}

/// Puts `staging` in the place of `folder`: the release kept there, if any, is moved aside first, since a folder
/// can't be renamed over another, then removed; put back when `staging` can't take its place.
pub(super) fn replace(folder: &Path, staging: &Path) -> io::Result<()> {
    let old = folder.exists().then(|| beside(folder, "old"));
    if let Some(old) = &old {
        fs::rename(folder, old)?;
    }
    if let Err(error) = fs::rename(staging, folder) {
        if let Some(old) = &old {
            drop(fs::rename(old, folder));
        }
        return Err(error);
    }
    if let Some(old) = &old {
        drop(fs::remove_dir_all(old));
    }
    Ok(())
}

/// A hidden folder beside `folder`, of its own to this keep, which no listing reads as a release:
/// `.<name>@<version>.<what>-<pid>-<n>`.
fn beside(folder: &Path, what: &str) -> PathBuf {
    static NEXT: AtomicU32 = AtomicU32::new(0);
    let n = NEXT.fetch_add(1, Ordering::Relaxed);
    let name = folder.file_name().unwrap_or_default().to_string_lossy();
    folder.with_file_name(format!(".{name}.{what}-{}-{n}", std::process::id()))
}
