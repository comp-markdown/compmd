//! Whether a file param takes a file, by its name (spec §7.3): `accept` matched as the sandbox matches it
//! (`npm-packages/sandbox/src/file-types.ts`), a media type by the name's extension, since an editor has no server's
//! `Content-Type`.

use std::path::Path;

/// The media types of the extensions a document's files most often have, the sandbox's table.
const BY_EXTENSION: [(&str, &str); 22] = [
    ("csv", "text/csv"),
    ("gif", "image/gif"),
    ("gp", "application/x-guitar-pro"),
    ("gp3", "application/x-guitar-pro"),
    ("gp4", "application/x-guitar-pro"),
    ("gp5", "application/x-guitar-pro"),
    ("gpx", "application/x-guitar-pro"),
    ("jpeg", "image/jpeg"),
    ("jpg", "image/jpeg"),
    ("json", "application/json"),
    ("md", "text/markdown"),
    ("mp3", "audio/mpeg"),
    ("mp4", "video/mp4"),
    ("musicxml", "application/vnd.recordare.musicxml+xml"),
    ("pdf", "application/pdf"),
    ("png", "image/png"),
    ("svg", "image/svg+xml"),
    ("txt", "text/plain"),
    ("webp", "image/webp"),
    (
        "xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ),
    ("xml", "application/xml"),
    ("zip", "application/zip"),
];

/// Whether `accept` takes the file at `path`: an extension (`.pdf`) against its name, a media type exactly or by
/// `type/*` against its extension's; any file when `accept` is empty.
pub(crate) fn accepts(accept: &[String], path: &Path) -> bool {
    let extension = path
        .extension()
        .map(|extension| extension.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let media_type = BY_EXTENSION
        .iter()
        .find(|(known, _)| *known == extension)
        .map_or("", |(_, media_type)| media_type);
    accept.is_empty()
        || accept.iter().any(|entry| {
            let wanted = entry.trim().to_lowercase();
            if let Some(dotted) = wanted.strip_prefix('.') {
                dotted == extension
            } else if let Some(family) = wanted.strip_suffix('*') {
                !media_type.is_empty() && media_type.starts_with(family)
            } else {
                wanted == media_type
            }
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn accept(entries: &[&str]) -> Vec<String> {
        entries.iter().map(|entry| (*entry).to_owned()).collect()
    }

    #[test]
    fn an_extension_matches_the_name_and_a_media_type_its_extensions() {
        let tabs = accept(&[".gp5", "application/vnd.recordare.musicxml+xml"]);
        assert!(accepts(&tabs, Path::new("songs/Intro.GP5")));
        assert!(accepts(&tabs, Path::new("songs/intro.musicxml")));
        assert!(!accepts(&tabs, Path::new("songs/intro.pdf")));
        let images = accept(&["image/*"]);
        assert!(accepts(&images, Path::new("map.svg")));
        assert!(!accepts(&images, Path::new("notes.txt")));
        assert!(
            !accepts(&images, Path::new("README")),
            "no extension, no type"
        );
        assert!(accepts(&[], Path::new("README")), "any file");
    }
}
