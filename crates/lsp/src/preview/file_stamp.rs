//! What tells a file's versions apart without reading it: its size and the time it was last modified.

use std::fs;
use std::path::Path;
use std::time::SystemTime;

/// A file's size and modification time, as its folder lists them: two stamps that differ are two versions.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct FileStamp {
    size: u64,
    modified: Option<SystemTime>,
}

impl FileStamp {
    /// The stamp of the file at `path`; `None` when there is no file there.
    pub(crate) fn of(path: &Path) -> Option<Self> {
        let metadata = fs::metadata(path).ok()?;
        metadata.is_file().then(|| Self {
            size: metadata.len(),
            modified: metadata.modified().ok(),
        })
    }

    /// A stamp of a file `size` bytes long, with no modification time, for a test.
    #[cfg(test)]
    pub(crate) fn sized(size: u64) -> Self {
        Self {
            size,
            modified: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_file_has_a_stamp_that_its_change_changes_and_a_folder_or_nothing_has_none() {
        let dir =
            std::env::temp_dir().join(format!("compmd-lsp-file-stamp-{}", std::process::id()));
        fs::create_dir_all(&dir).expect("a folder");
        let file = dir.join("tune.gp");
        fs::write(&file, b"one").expect("written");
        let before = FileStamp::of(&file).expect("a stamp");
        fs::write(&file, b"three").expect("written");
        assert_ne!(FileStamp::of(&file), Some(before), "its size changed");
        assert_eq!(FileStamp::of(&dir), None, "a folder");
        assert_eq!(FileStamp::of(&dir.join("none.gp")), None);
        fs::remove_dir_all(dir).expect("removed");
    }
}
