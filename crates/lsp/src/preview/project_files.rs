//! The project's files as the preview's page loads them by URL (docs/editor-support.md, decision 8): what a site serves
//! beside its documents, images, fonts and the rest, from the project's folder, under `files/`. A path never leads out
//! of the folder, by `..` or by a link. Each file served is watched, so the page can be told when it changes
//! (docs/component-files.md, decision 14). In the reader's own project, the page writes its uses' state files there too
//! (docs/component-state.md, decision 1).

use std::fs;
use std::path::{Path, PathBuf};
use std::process;
use std::sync::{Mutex, PoisonError};
use std::time::Instant;

use percent_encoding::percent_decode_str;

use super::file_stamp::FileStamp;
use super::file_watch::FileWatch;
use super::file_write_error::FileWriteError;

/// The files under a project's root, and those of them served.
pub(crate) struct ProjectFiles {
    root: PathBuf,
    /// Whether the project is the reader's own, whose files the page may write.
    own: bool,
    watch: Mutex<FileWatch>,
}

/// The path `url_path` names under a folder, its parts decoded; `None` when a part is empty, `.`, `..`, or holds a
/// separator, which a file's path in a URL never needs.
pub(super) fn relative_path(url_path: &str) -> Option<PathBuf> {
    url_path
        .split('/')
        .map(|part| {
            let part = percent_decode_str(part).decode_utf8().ok()?;
            let plain =
                !part.is_empty() && part != "." && part != ".." && !part.contains(['/', '\\']);
            plain.then(|| part.into_owned())
        })
        .collect()
}

/// `path` under `root`, with `/` between its parts, as the page names it.
pub(super) fn relative_name(path: &Path, root: &Path) -> Option<String> {
    let parts = path.strip_prefix(root).ok()?.iter();
    Some(
        parts
            .map(|part| part.to_string_lossy())
            .collect::<Vec<_>>()
            .join("/"),
    )
}

impl ProjectFiles {
    /// The files under `root`, which the page only reads.
    pub(crate) fn new(root: &Path) -> Self {
        Self {
            root: root.to_owned(),
            own: false,
            watch: Mutex::default(),
        }
    }

    /// The files under `root`, the reader's own project (in a folder the editor opened), whose state files the page
    /// writes (docs/component-state.md, decisions 1 and 18).
    pub(crate) fn own(root: &Path) -> Self {
        Self {
            own: true,
            ..Self::new(root)
        }
    }

    /// Whether the page may write the project's files.
    pub(crate) fn is_own(&self) -> bool {
        self.own
    }

    /// Writes `bytes` as the file at `url_path` (its URL's path under `files/`), inside the root, making the folders it
    /// is in: written beside it, then put in its place, so nothing reads half of it. The file is watched from now, as
    /// written: the page is told of a change only when someone else makes it.
    ///
    /// # Errors
    ///
    /// When the project isn't the reader's own, the path leads out of the root (by `..` or a link) or names a folder,
    /// or the file system refuses it.
    pub(crate) fn write(&self, url_path: &str, bytes: &[u8]) -> Result<(), FileWriteError> {
        if !self.own {
            return Err(FileWriteError::NotOwn);
        }
        let root = fs::canonicalize(&self.root)?;
        let path = root.join(relative_path(url_path).ok_or(FileWriteError::Outside)?);
        let (Some(folder), Some(name)) = (path.parent(), path.file_name()) else {
            return Err(FileWriteError::Outside);
        };
        // The nearest folder there is inside the root by its real path, so no link leads the new ones out.
        let there = folder
            .ancestors()
            .find(|dir| dir.exists())
            .ok_or(FileWriteError::Outside)?;
        if !fs::canonicalize(there)?.starts_with(&root) {
            return Err(FileWriteError::Outside);
        }
        fs::create_dir_all(folder)?;
        let folder = fs::canonicalize(folder)?;
        // A link there is written through, to its file, which must be inside the root too.
        let target = match fs::canonicalize(folder.join(name)) {
            Ok(target) => target,
            Err(_) => folder.join(name),
        };
        if !target.starts_with(&root) || !folder.starts_with(&root) {
            return Err(FileWriteError::Outside);
        }
        if target.is_dir() {
            return Err(FileWriteError::Folder);
        }
        let beside = folder.join(format!(
            ".{}.compmd-save-{}",
            name.to_string_lossy(),
            process::id()
        ));
        fs::write(&beside, bytes)
            .and_then(|()| fs::rename(&beside, &target))
            .inspect_err(|_| drop(fs::remove_file(&beside)))?;
        let relative = relative_name(&target, &root).ok_or(FileWriteError::Outside)?;
        self.lock()
            .written(&target, &relative, FileStamp::of(&target));
        Ok(())
    }

    /// The real path of the file at `url_path` (its URL's path under `files/`) and its path under the root, when it is a
    /// file inside the root.
    fn inside(&self, url_path: &str) -> Option<(PathBuf, String)> {
        let root = fs::canonicalize(&self.root).ok()?;
        let path = fs::canonicalize(root.join(relative_path(url_path)?)).ok()?;
        if !path.starts_with(&root) || !path.is_file() {
            return None;
        }
        let relative = relative_name(&path, &root)?;
        Some((path, relative))
    }

    /// The file at `url_path` (its URL's path under `files/`), when it is a file inside the root; it is watched from now.
    pub(crate) fn file(&self, url_path: &str) -> Option<Vec<u8>> {
        let (path, relative) = self.inside(url_path)?;
        let stamp = FileStamp::of(&path);
        let bytes = fs::read(&path).ok()?;
        self.lock().served(&path, &relative, stamp);
        Some(bytes)
    }

    /// Whether there is a file inside the root at `url_path` (its URL's path under `files/`); it is watched from now, as
    /// a document's page shows it.
    pub(crate) fn holds(&self, url_path: &str) -> bool {
        let Some((path, relative)) = self.inside(url_path) else {
            return false;
        };
        self.lock().served(&path, &relative, FileStamp::of(&path));
        true
    }

    /// The paths under the root of the files served whose change has settled by `now` (`FileWatch::changed`).
    pub(crate) fn changed(&self, now: Instant) -> Vec<String> {
        self.lock().changed(now, FileStamp::of)
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, FileWatch> {
        self.watch.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_path_in_a_url_is_a_path_under_the_folder_or_none() {
        assert_eq!(
            relative_path("posts/the%20frost.png"),
            Some(PathBuf::from("posts").join("the frost.png"))
        );
        for outside in [
            "../x.png",
            "a/../../x.png",
            "a//b",
            "./a",
            "a%2F..%2Fb",
            "a%5Cb",
            "",
            "%FF",
        ] {
            assert_eq!(relative_path(outside), None, "{outside}");
        }
    }

    #[test]
    fn a_file_is_read_only_inside_the_root() {
        let dir =
            std::env::temp_dir().join(format!("compmd-lsp-project-files-{}", std::process::id()));
        let root = dir.join("site");
        fs::create_dir_all(root.join("images")).expect("a folder");
        fs::write(root.join("images/frost.png"), b"png").expect("written");
        fs::write(dir.join("secret.txt"), b"no").expect("written");
        let files = ProjectFiles::new(&root);
        assert_eq!(files.file("images/frost.png").as_deref(), Some(&b"png"[..]));
        assert_eq!(files.file("images"), None, "a folder");
        assert_eq!(files.file("images/none.png"), None);
        assert_eq!(files.file("../secret.txt"), None);
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(dir.join("secret.txt"), root.join("link.txt"))
                .expect("a link");
            assert_eq!(files.file("link.txt"), None, "a link leading out");
        }
        fs::remove_dir_all(dir).expect("removed");
    }

    #[test]
    fn a_state_file_is_written_only_in_the_readers_own_project_and_only_inside_its_root() {
        let dir =
            std::env::temp_dir().join(format!("compmd-lsp-project-write-{}", std::process::id()));
        let root = dir.join("site");
        fs::create_dir_all(root.join("posts")).expect("a folder");
        fs::write(dir.join("secret.txt"), b"no").expect("written");
        let refused = ProjectFiles::new(&root).write("posts/plan.excalidraw", b"{}");
        assert!(
            matches!(refused, Err(FileWriteError::NotOwn)),
            "{refused:?}"
        );
        assert!(!root.join("posts/plan.excalidraw").exists());
        let files = ProjectFiles::own(&root);
        files
            .write("posts/plan.excalidraw", b"{\"v\":1}")
            .expect("written");
        files
            .write("posts/plan.excalidraw", b"{\"v\":2}")
            .expect("written again");
        assert_eq!(
            fs::read(root.join("posts/plan.excalidraw")).expect("there"),
            b"{\"v\":2}"
        );
        files
            .write("plans/garden/plan.excalidraw", b"{}")
            .expect("its folders made");
        assert!(root.join("plans/garden/plan.excalidraw").is_file());
        for outside in ["../secret.txt", "posts/../../secret.txt", "", "posts/"] {
            let written = files.write(outside, b"x");
            assert!(
                matches!(written, Err(FileWriteError::Outside)),
                "{outside}: {written:?}"
            );
        }
        assert!(matches!(
            files.write("posts", b"x"),
            Err(FileWriteError::Folder)
        ));
        assert_eq!(fs::read(dir.join("secret.txt")).expect("there"), b"no");
        let names = fs::read_dir(root.join("posts"))
            .expect("listed")
            .map(|entry| entry.expect("an entry").file_name())
            .collect::<Vec<_>>();
        assert_eq!(names, ["plan.excalidraw"], "nothing left beside it");
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&dir, root.join("out")).expect("a link");
            std::os::unix::fs::symlink(dir.join("secret.txt"), root.join("secret.txt"))
                .expect("a link");
            for through in ["out/secret.txt", "out/new/x.excalidraw", "secret.txt"] {
                let written = files.write(through, b"x");
                assert!(
                    matches!(written, Err(FileWriteError::Outside)),
                    "{through}: {written:?}"
                );
            }
            assert!(!dir.join("new").exists());
            assert_eq!(fs::read(dir.join("secret.txt")).expect("there"), b"no");
        }
        fs::remove_dir_all(dir).expect("removed");
    }

    #[test]
    fn a_state_file_the_page_wrote_is_told_only_when_someone_else_changes_it() {
        let root =
            std::env::temp_dir().join(format!("compmd-lsp-project-saved-{}", std::process::id()));
        fs::create_dir_all(&root).expect("a folder");
        fs::write(root.join("plan.excalidraw"), b"one").expect("written");
        let files = ProjectFiles::own(&root);
        assert!(files.file("plan.excalidraw").is_some());
        files
            .write("plan.excalidraw", b"the page's")
            .expect("written");
        let now = Instant::now();
        files.changed(now);
        assert_eq!(
            files.changed(now + super::super::file_watch::SETTLED),
            Vec::<String>::new(),
            "its own save"
        );
        fs::write(root.join("plan.excalidraw"), b"someone else's").expect("written");
        files.changed(now);
        assert_eq!(
            files.changed(now + super::super::file_watch::SETTLED),
            ["plan.excalidraw"]
        );
        fs::remove_dir_all(root).expect("removed");
    }

    #[test]
    fn a_file_served_is_told_once_its_change_settles_and_one_never_served_isnt() {
        let root =
            std::env::temp_dir().join(format!("compmd-lsp-project-watch-{}", std::process::id()));
        fs::create_dir_all(root.join("songs")).expect("a folder");
        fs::write(root.join("songs/tune.gp"), b"one").expect("written");
        fs::write(root.join("other.png"), b"png").expect("written");
        let files = ProjectFiles::new(&root);
        assert!(files.file("songs/tune.gp").is_some());
        fs::write(root.join("songs/tune.gp"), b"three").expect("written");
        fs::write(root.join("other.png"), b"a new png").expect("written");
        let now = Instant::now();
        assert_eq!(files.changed(now), Vec::<String>::new(), "just changed");
        assert_eq!(
            files.changed(now + super::super::file_watch::SETTLED),
            ["songs/tune.gp"]
        );
        fs::remove_dir_all(root).expect("removed");
    }
}
