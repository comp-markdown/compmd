//! The project files the preview's page was served, watched so the page can fetch one again when it changes
//! (docs/component-files.md, decision 14). A change is told once the file has been still for `SETTLED`: a file written
//! in pieces, by an export or a save that takes a while, is told once, whole. A state file the page wrote is watched as
//! it wrote it (docs/component-state.md): only someone else's change is told.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use super::file_stamp::FileStamp;

/// How long a file's stamp must stay the same after a change before the change is told.
pub(crate) const SETTLED: Duration = Duration::from_millis(500);

/// A served file: its path in the project, the stamp the page has, and a new one seen since, with when it was first seen.
struct WatchedFile {
    relative: String,
    told: Option<FileStamp>,
    seen: Option<(Option<FileStamp>, Instant)>,
}

/// The files served, by their path on disk.
#[derive(Default)]
pub(crate) struct FileWatch {
    files: HashMap<PathBuf, WatchedFile>,
}

impl FileWatch {
    /// The page was served the file at `path`, `relative` its path under the project's root with `/` between its parts,
    /// as it was then, `stamp`. A file served again keeps what was seen of it.
    pub(crate) fn served(&mut self, path: &Path, relative: &str, stamp: Option<FileStamp>) {
        self.files
            .entry(path.to_owned())
            .or_insert_with(|| WatchedFile {
                relative: relative.to_owned(),
                told: stamp,
                seen: None,
            });
    }

    /// The page wrote the file at `path` (a use's state file), `relative` as in `served`, and has it as it is now,
    /// `stamp`: watched from now, its own write never told as a change.
    pub(crate) fn written(&mut self, path: &Path, relative: &str, stamp: Option<FileStamp>) {
        self.files.insert(
            path.to_owned(),
            WatchedFile {
                relative: relative.to_owned(),
                told: stamp,
                seen: None,
            },
        );
    }

    /// The paths under the root, in order, of the files whose change has settled by `now`, each stamp read by
    /// `stamp_of`: changed (or gone, or back) and still for `SETTLED` since. Each change is told once.
    pub(crate) fn changed(
        &mut self,
        now: Instant,
        stamp_of: impl Fn(&Path) -> Option<FileStamp>,
    ) -> Vec<String> {
        let mut changed: Vec<String> = self
            .files
            .iter_mut()
            .filter_map(|(path, file)| {
                file.settled(stamp_of(path), now)
                    .then(|| file.relative.clone())
            })
            .collect();
        changed.sort();
        changed
    }
}

impl WatchedFile {
    /// Takes the stamp it has `now`; whether a change has settled, which the page is now told of.
    fn settled(&mut self, stamp: Option<FileStamp>, now: Instant) -> bool {
        if stamp == self.told {
            self.seen = None;
            return false;
        }
        match self.seen {
            Some((seen, since)) if seen == stamp => {
                if now.duration_since(since) < SETTLED {
                    return false;
                }
                self.told = stamp;
                self.seen = None;
                true
            }
            _ => {
                self.seen = Some((stamp, now));
                false
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;

    use super::*;

    /// A watch of one file, `songs/tune.gp`, served at size 1, whose stamp the test sets.
    fn watching() -> (FileWatch, RefCell<Option<FileStamp>>) {
        let mut watch = FileWatch::default();
        watch.served(
            Path::new("/site/songs/tune.gp"),
            "songs/tune.gp",
            Some(FileStamp::sized(1)),
        );
        (watch, RefCell::new(Some(FileStamp::sized(1))))
    }

    #[test]
    fn a_change_is_told_once_it_has_been_still_for_the_settling_time() {
        let (mut watch, stamp) = watching();
        let start = Instant::now();
        let read = |_: &Path| *stamp.borrow();
        assert_eq!(
            watch.changed(start, read),
            Vec::<String>::new(),
            "unchanged"
        );
        *stamp.borrow_mut() = Some(FileStamp::sized(2));
        assert_eq!(
            watch.changed(start, read),
            Vec::<String>::new(),
            "just changed"
        );
        *stamp.borrow_mut() = Some(FileStamp::sized(3));
        let later = start + SETTLED;
        assert_eq!(
            watch.changed(later, read),
            Vec::<String>::new(),
            "still being written"
        );
        assert_eq!(
            watch.changed(later + SETTLED / 2, read),
            Vec::<String>::new()
        );
        assert_eq!(watch.changed(later + SETTLED, read), ["songs/tune.gp"]);
        assert_eq!(
            watch.changed(later + SETTLED * 4, read),
            Vec::<String>::new(),
            "told once"
        );
    }

    #[test]
    fn a_file_gone_and_one_back_are_changes_and_one_put_back_as_it_was_is_none() {
        let (mut watch, stamp) = watching();
        let start = Instant::now();
        let read = |_: &Path| *stamp.borrow();
        *stamp.borrow_mut() = None;
        watch.changed(start, read);
        assert_eq!(
            watch.changed(start + SETTLED, read),
            ["songs/tune.gp"],
            "gone"
        );
        *stamp.borrow_mut() = Some(FileStamp::sized(1));
        watch.changed(start + SETTLED * 2, read);
        assert_eq!(
            watch.changed(start + SETTLED * 3, read),
            ["songs/tune.gp"],
            "back"
        );
        *stamp.borrow_mut() = Some(FileStamp::sized(5));
        watch.changed(start + SETTLED * 4, read);
        *stamp.borrow_mut() = Some(FileStamp::sized(1));
        assert_eq!(
            watch.changed(start + SETTLED * 6, read),
            Vec::<String>::new(),
            "as the page has it"
        );
    }

    #[test]
    fn a_file_the_page_wrote_is_watched_as_written_and_only_a_change_after_is_told() {
        let (mut watch, stamp) = watching();
        let start = Instant::now();
        let read = |_: &Path| *stamp.borrow();
        *stamp.borrow_mut() = Some(FileStamp::sized(2));
        watch.changed(start, read);
        watch.written(
            Path::new("/site/songs/tune.gp"),
            "songs/tune.gp",
            Some(FileStamp::sized(2)),
        );
        watch.written(
            Path::new("/site/plan.excalidraw"),
            "plan.excalidraw",
            Some(FileStamp::sized(2)),
        );
        assert_eq!(
            watch.changed(start + SETTLED * 2, read),
            Vec::<String>::new(),
            "its own writes"
        );
        *stamp.borrow_mut() = Some(FileStamp::sized(7));
        watch.changed(start + SETTLED * 3, read);
        assert_eq!(
            watch.changed(start + SETTLED * 4, read),
            ["plan.excalidraw", "songs/tune.gp"],
            "someone else's change after"
        );
    }

    #[test]
    fn a_file_served_again_keeps_what_was_seen_of_it_and_changes_are_told_in_order() {
        let mut watch = FileWatch::default();
        watch.served(Path::new("/site/b.png"), "b.png", Some(FileStamp::sized(1)));
        watch.served(Path::new("/site/a.png"), "a.png", Some(FileStamp::sized(1)));
        watch.served(Path::new("/site/b.png"), "b.png", Some(FileStamp::sized(9)));
        let start = Instant::now();
        let read = |_: &Path| Some(FileStamp::sized(2));
        watch.changed(start, read);
        assert_eq!(watch.changed(start + SETTLED, read), ["a.png", "b.png"]);
    }
}
