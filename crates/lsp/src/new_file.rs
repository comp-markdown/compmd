//! A file a refactoring makes, written by the server ([refactorings], Q4): an editor that applies a workspace edit
//! creating a file may leave it unsaved, so the action's command has the server write it, never over a file that is
//! there.
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use std::fs::OpenOptions;
use std::io::Write;
use std::path::PathBuf;

use serde_json::Value;

/// Writes the file the command's `arguments` give, its URI and its text; the path written, or why it wasn't.
pub(crate) fn write_new_file(arguments: &[Value]) -> Result<PathBuf, String> {
    let [Value::String(uri), Value::String(text)] = arguments else {
        return Err("it takes a file's URI and its text".to_owned());
    };
    let path = url::Url::parse(uri)
        .ok()
        .and_then(|url| url.to_file_path().ok())
        .ok_or_else(|| format!("{uri} isn't a file"))?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|error| format!("{} can't be written: {error}", path.display()))?;
    file.write_all(text.as_bytes())
        .map_err(|error| format!("{} can't be written: {error}", path.display()))?;
    Ok(path)
}

#[cfg(test)]
mod tests;
