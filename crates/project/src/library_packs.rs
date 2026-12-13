//! The library packs a project's installed packs need ([sharing library packs], decision 9): each scoped name an
//! installed pack, or a library pack found so far, has in its `peerDependencies`, installed where Node would find it
//! from the project's root, when it is a library pack. A host gets them from the disk as it gets the installed packs,
//! with no configuration listing them.
//!
//! [sharing library packs]: https://github.com/comp-markdown/compmd/blob/main/docs/sharing-library-packs.md

use std::path::{Path, PathBuf};

use crate::lock_file::Integrities;
use crate::pack_folder::{PackFolder, is_library_pack, manifest_at};
use crate::project_files::ProjectFiles;

/// The scoped names in the `peerDependencies` of the package at `dir`, sorted: only a scoped package can be a pack.
fn scoped_peers(dir: &Path, files: &impl ProjectFiles) -> Vec<String> {
    let manifest = manifest_at(dir, files).unwrap_or_default();
    let mut names: Vec<String> = manifest["peerDependencies"]
        .as_object()
        .into_iter()
        .flat_map(|peers| peers.keys())
        .filter(|name| name.starts_with('@'))
        .cloned()
        .collect();
    names.sort();
    names
}

/// The folder of the package `name` as Node finds it from `root`: in the `node_modules` of `root` or of the nearest
/// folder above it that has one, as a workspace hoists its packages.
fn package_folder(name: &str, root: &Path, files: &impl ProjectFiles) -> Option<PathBuf> {
    root.ancestors()
        .map(|folder| {
            name.split('/')
                .fold(folder.join("node_modules"), |dir, part| dir.join(part))
        })
        .find(|dir| files.is_dir(dir))
}

/// The library packs `packs` need, directly or through other library packs, found from `root`, each with its integrity
/// from `integrities`, sorted by name. A name that isn't installed, isn't a library pack, or whose `package.json` names
/// another package is left out: the processor reports what a pack can't have (W121).
pub(crate) fn library_packs(
    packs: &[PackFolder],
    root: &Path,
    files: &impl ProjectFiles,
    integrities: &Integrities,
) -> Vec<PackFolder> {
    let mut wanted: Vec<String> = packs
        .iter()
        .flat_map(|pack| scoped_peers(&pack.dir, files))
        .collect();
    let mut looked = Vec::new();
    let mut found: Vec<PackFolder> = Vec::new();
    while let Some(name) = wanted.pop() {
        if looked.contains(&name) {
            continue;
        }
        looked.push(name.clone());
        let Some(dir) =
            package_folder(&name, root, files).filter(|dir| is_library_pack(dir, files))
        else {
            continue;
        };
        let Ok(mut library) = PackFolder::read(&dir, Some(&name), files) else {
            continue;
        };
        library.integrity = integrities.get(&library.release).cloned();
        wanted.extend(scoped_peers(&dir, files));
        found.push(library);
    }
    found.sort_by(|a, b| a.release.pack.cmp(&b.release.pack));
    found
}

#[cfg(test)]
mod tests;
