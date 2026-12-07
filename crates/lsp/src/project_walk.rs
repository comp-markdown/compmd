//! The files under a folder the language server looks at: hidden ones, those a `.gitignore` names and `node_modules`
//! left out, in a git repository or not.

use std::path::Path;

/// The walk of the files and folders under `root`.
pub(crate) fn project_walk(root: &Path) -> ignore::Walk {
    ignore::WalkBuilder::new(root)
        .hidden(true)
        .git_ignore(true)
        .require_git(false)
        .filter_entry(|entry| entry.file_name() != "node_modules")
        .build()
}
