//! The pack index's files as the server last read them, kept on disk: an entry never changes (the registry companion,
//! section 6.6), so it is read once; `packs.json` changes, so it is read again once it is old, and used old when the
//! index can't be reached (section 6.8, *Unreachable*).

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

/// The index's files the server read, in a folder of the user's cache, a folder for each index's root.
#[derive(Clone, Debug)]
pub(crate) struct IndexCache {
    folder: PathBuf,
}

/// A file the cache holds: its text, and how long ago it was read.
pub(crate) struct CachedFile {
    pub(crate) text: String,
    pub(crate) age: Duration,
}

impl IndexCache {
    /// The files of the index at `root`, kept in `cache`.
    pub(crate) fn new(cache: &Path, root: &str) -> Self {
        let name: String = root
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
            .collect();
        Self {
            folder: cache.join(name),
        }
    }

    /// The file at `path` under the index's root, when it was kept.
    pub(crate) fn get(&self, path: &str) -> Option<CachedFile> {
        let file = self.file(path)?;
        let text = fs::read_to_string(&file).ok()?;
        let modified = fs::metadata(&file).and_then(|meta| meta.modified()).ok()?;
        let age = SystemTime::now()
            .duration_since(modified)
            .unwrap_or_default();
        Some(CachedFile { text, age })
    }

    /// Keeps `text` as the file at `path`; a file that can't be written is read again next time.
    pub(crate) fn put(&self, path: &str, text: &str) {
        let Some(file) = self.file(path) else {
            return;
        };
        if let Some(parent) = file.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(file, text);
    }

    /// Where the file at `path` is kept: none for a path that would leave the folder.
    fn file(&self, path: &str) -> Option<PathBuf> {
        let segments: Vec<&str> = path.split('/').collect();
        if segments
            .iter()
            .any(|segment| segment.is_empty() || *segment == "." || *segment == "..")
        {
            return None;
        }
        Some(
            segments
                .iter()
                .fold(self.folder.clone(), |at, segment| at.join(segment)),
        )
    }
}
