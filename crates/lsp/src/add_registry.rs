//! Adding the registry of CompMD's own packs to a site's configuration ([the language server], Q4): the change, which
//! the server writes on the writer's word to the file the configuration is in, or to a new `compmd.config.json`; and
//! who then fetches the packs, which the question says. Nothing is installed.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use compmd_project::Fetch;
use serde_json::Value;

use crate::json_object::JsonObject;
use crate::own_packs::SCOPE;

/// The configuration's own file.
const CONFIG_FILE: &str = "compmd.config.json";

/// The change that adds a registry for CompMD's own packs to a site's configuration.
#[derive(Clone, Debug)]
pub(crate) struct AddRegistry {
    /// The file the configuration is in, or will be: `compmd.config.json`, or `package.json`.
    pub(crate) file: &'static str,
    /// Who fetches the packs once it is added.
    pub(crate) fetch: Fetch,
    /// Where that file is.
    path: PathBuf,
    /// Its text with the registry added.
    text: String,
}

/// Whether the project at `root` has a server to proxy registries: it builds with `@compmd/vite`.
fn has_proxy(root: &Path) -> bool {
    let Some(manifest) = fs::read_to_string(root.join("package.json"))
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
    else {
        return false;
    };
    ["dependencies", "devDependencies"]
        .iter()
        .any(|key| manifest[key].get("@compmd/vite").is_some())
}

/// Who fetches from the registries of the configuration `value`, once one for CompMD's own packs is added: what it
/// says; else the host when it already names registries, which it then proxies, or when the project has a proxy; else
/// the readers' browsers, which the configuration then has to say.
fn fetch_of(value: &Value, root: &Path) -> (Fetch, bool) {
    match value.get("fetch").and_then(Value::as_str) {
        Some("direct") => (Fetch::Direct, false),
        Some(_) => (Fetch::Host, false),
        None => {
            let names_registries = value
                .get("registries")
                .and_then(Value::as_object)
                .is_some_and(|registries| !registries.is_empty());
            if names_registries || has_proxy(root) {
                (Fetch::Host, false)
            } else {
                (Fetch::Direct, true)
            }
        }
    }
}

/// `text` with each of `insertions` (a byte offset and what goes there) made.
fn inserted(text: &str, mut insertions: Vec<(usize, String)>) -> String {
    insertions.sort_by_key(|(at, _)| std::cmp::Reverse(*at));
    let mut text = text.to_owned();
    for (at, insertion) in insertions {
        text.insert_str(at, &insertion);
    }
    text
}

impl AddRegistry {
    /// The change that adds `registry` for CompMD's own packs to the configuration of the project at `root`; `None`
    /// when the configuration's file isn't a JSON object. An empty `compmd.config.json` is written whole.
    pub(crate) fn of(root: &Path, registry: &str) -> Option<Self> {
        let scoped = format!("{}: {}", Value::from(SCOPE), Value::from(registry));
        let config = root.join(CONFIG_FILE);
        if let Ok(text) = fs::read_to_string(&config)
            && !text.trim().is_empty()
        {
            let object = JsonObject::top(&text)?;
            return Self::into_object(config, CONFIG_FILE, &text, &object, &scoped);
        }
        let manifest = root.join("package.json");
        if let Ok(text) = fs::read_to_string(&manifest)
            && let Some(object) = JsonObject::top(&text)?.member(&text, "compmd")
        {
            return Self::into_object(manifest, "package.json", &text, &object, &scoped);
        }
        Some(Self::new_file(config, root, &scoped))
    }

    /// The change that adds the member `scoped` to the registries of the configuration `object` in `text`, the file
    /// at `path`, named `file`.
    fn into_object(
        path: PathBuf,
        file: &'static str,
        text: &str,
        object: &JsonObject,
        scoped: &str,
    ) -> Option<Self> {
        let value: Value = serde_json::from_str(text).ok()?;
        let value = if file == CONFIG_FILE {
            &value
        } else {
            &value["compmd"]
        };
        let (fetch, write_fetch) = fetch_of(value, path.parent()?);
        let mut added = Vec::new();
        let mut members = Vec::new();
        match object.member(text, "registries") {
            Some(registries) => added.push(registries.adding(text, &[scoped.to_owned()])),
            None => members.push(format!("\"registries\": {{ {scoped} }}")),
        }
        if write_fetch {
            members.push("\"fetch\": \"direct\"".to_owned());
        }
        if !members.is_empty() {
            added.push(object.adding(text, &members));
        }
        Some(Self {
            file,
            fetch,
            text: inserted(text, added),
            path,
        })
    }

    /// The change that writes a new configuration at `path`, with `scoped` as its registries, of the project at
    /// `root`.
    fn new_file(path: PathBuf, root: &Path, scoped: &str) -> Self {
        let (fetch, write_fetch) = fetch_of(&Value::Null, root);
        let fetch_member = if write_fetch {
            ",\n  \"fetch\": \"direct\""
        } else {
            ""
        };
        Self {
            file: CONFIG_FILE,
            fetch,
            text: format!("{{\n  \"registries\": {{ {scoped} }}{fetch_member}\n}}\n"),
            path,
        }
    }

    /// Writes the change to the disk.
    ///
    /// # Errors
    ///
    /// The file system's, when the file can't be written.
    pub(crate) fn write(&self) -> io::Result<()> {
        fs::write(&self.path, &self.text)
    }

    /// The question asked when a document first imports one of CompMD's own packs its site can't load: what adding
    /// the registry does, and who then fetches the packs.
    pub(crate) fn question(&self) -> String {
        let fetched = match self.fetch {
            Fetch::Host => "your site's host then fetches them for its readers (`fetch: \"host\"`)",
            Fetch::Direct => {
                "readers' browsers then fetch them from npm, which sees their addresses (`fetch: \"direct\"`)"
            }
        };
        format!(
            "Your site loads packs from npm at runtime only if {} names it. Add npm for `{SCOPE}`? {fetched}.",
            self.file
        )
    }

    /// The quick fix's title.
    pub(crate) fn title(&self) -> String {
        format!("Add npm for `{SCOPE}` to {}", self.file)
    }

    /// What the writer is told once it is written: the file.
    pub(crate) fn written(&self) -> String {
        format!("Added npm for `{SCOPE}` to {}", self.path.display())
    }
}

#[cfg(test)]
mod tests;
