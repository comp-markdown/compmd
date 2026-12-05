//! A document's project, read as its hosts read it (`compmd-project`; [the language server], decision 4): its folder
//! packs, its installed packs, what its configuration gives the processor, and the registries it fetches packs from.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use compmd_host::registry::{DEFAULT_MAX_PACK_SIZE, DeniedPack, Options};
use compmd_project::{Config, DiskFiles, PackFolders, TranslatedConfig, config_of, integrities};

use crate::object_types::ObjectTypeDeclarations;
use crate::own_packs::{SCOPE, site_fetches};

/// A project as its documents are processed in it.
pub(crate) struct Project {
    /// The folder packs its configuration lists.
    pub(crate) listed: PackFolders<DiskFiles>,
    /// The packs installed in its `node_modules`.
    pub(crate) installed: PackFolders<DiskFiles>,
    /// What its configuration gives the processor: its policy, its ambient packs, its allowed origins.
    pub(crate) translated: TranslatedConfig,
    /// How the editor resolves packs from registries: those its configuration names, and `own` for CompMD's own packs
    /// when it names none for them.
    pub(crate) registries: Options,
    /// Whether its configuration names a registry for CompMD's own packs, so the site can fetch them.
    pub(crate) site_fetches_own: bool,
    /// The scopes its configuration suggests packs from (`editor.suggest`), besides CompMD's own.
    pub(crate) suggest: Vec<String>,
    /// The host's object types from the file its configuration names (`editor.objectTypes`), or why it can't be read.
    pub(crate) object_types: Option<Result<ObjectTypeDeclarations, String>>,
}

/// The host's object types in the file `path` names, from `root`, or why they can't be read.
fn object_types_file(root: &Path, path: &str) -> Result<ObjectTypeDeclarations, String> {
    let from = format!("{path} (editor.objectTypes in compmd.config.json)");
    let text = fs::read_to_string(root.join(path))
        .map_err(|error| format!("{from} can't be read: {error}"))?;
    let value: serde_json::Value =
        serde_json::from_str(&text).map_err(|error| format!("{from} isn't JSON: {error}"))?;
    ObjectTypeDeclarations::from_value(&value, &from)
}

/// The registry rules' options for `config` in the editor: its registries, with `own` for CompMD's own packs when it
/// names none for them, its size cap and the packs it denies.
fn registry_options(config: &Config, own: &str) -> Options {
    let mut registries = config.registries.clone();
    if !site_fetches(&registries) {
        registries.insert(SCOPE.to_owned(), own.to_owned());
    }
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "a size in bytes, which the configuration checks is a whole, positive number"
    )]
    let max_pack_size = config
        .max_pack_size
        .map_or(DEFAULT_MAX_PACK_SIZE, |size| size as u64);
    let deny = config
        .deny
        .iter()
        .map(|deny| DeniedPack {
            pack: deny.pack.clone(),
            version: deny.version.as_ref().map(ToString::to_string),
        })
        .collect();
    Options {
        registries,
        max_pack_size,
        deny,
    }
}

impl Project {
    /// The project at `root`, CompMD's own packs resolved from `own` when its configuration names no registry for
    /// them; or why it can't be read.
    pub(crate) fn read(root: &Path, own: &str) -> Result<Self, String> {
        let config = config_of(root, &DiskFiles).map_err(|error| error.to_string())?;
        let installed = PackFolders::installed(root, DiskFiles, &integrities(root, &DiskFiles))
            .map_err(|error| error.to_string())?;
        let listed =
            PackFolders::listed(&config, root, DiskFiles).map_err(|error| error.to_string())?;
        let translated = config.translated(
            |key| listed.name_of(key).or_else(|| key.parse().ok()),
            &BTreeMap::new(),
        );
        Ok(Self {
            listed,
            installed,
            translated,
            registries: registry_options(&config, own),
            site_fetches_own: site_fetches(&config.registries),
            object_types: config
                .editor
                .object_types
                .as_deref()
                .map(|path| object_types_file(root, path)),
            suggest: config.editor.suggest,
        })
    }
}

#[cfg(test)]
mod tests {
    use compmd_project::read_config;
    use serde_json::json;

    use super::*;

    #[test]
    fn the_registries_options_come_from_the_configuration_with_compmds_own() {
        let config = |value| read_config(&value, "compmd.config.json").expect("a configuration");
        let own = "https://npm.own.example/";
        assert_eq!(
            registry_options(&config(json!({})), own).registries,
            BTreeMap::from([(SCOPE.to_owned(), own.to_owned())]),
            "CompMD's own, with no registry"
        );
        let written = json!({
            "registries": { "@kit": "https://npm.kit.example/" },
            "maxPackSize": "2 MB",
            "deny": [{ "pack": "@kit/old", "version": "<2", "reason": "unsafe" }, { "pack": "@kit/gone", "reason": "gone" }]
        });
        let options = registry_options(&config(written), own);
        assert_eq!(options.registries["@kit"], "https://npm.kit.example/");
        assert_eq!(options.registries[SCOPE], own);
        assert_eq!(options.max_pack_size, 2_000_000);
        let denied: Vec<(&str, Option<&str>)> = options
            .deny
            .iter()
            .map(|denied| (denied.pack.as_str(), denied.version.as_deref()))
            .collect();
        assert_eq!(denied, [("@kit/old", Some("<2")), ("@kit/gone", None)]);
        let every = json!({ "registries": { "*": "https://registry.npmjs.org/" } });
        let options = registry_options(&config(every), own);
        assert_eq!(options.max_pack_size, DEFAULT_MAX_PACK_SIZE);
        assert!(
            !options.registries.contains_key(SCOPE),
            "the site's own registry for every scope"
        );
    }

    #[test]
    fn the_object_types_file_is_read_or_says_why_not() {
        let root =
            std::env::temp_dir().join(format!("compmd-lsp-object-types-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).expect("a folder");
        let write = |name: &str, text: &str| fs::write(root.join(name), text).expect("written");
        write("types.json", r#"{"types": [], "sources": {}}"#);
        write("broken.json", "{");
        write("wrong.json", r#"{"type": []}"#);
        assert_eq!(
            object_types_file(&root, "./types.json"),
            Ok(ObjectTypeDeclarations::default())
        );
        let why = |path: &str| object_types_file(&root, path).expect_err("not read");
        assert!(
            why("./gone.json").starts_with(
                "./gone.json (editor.objectTypes in compmd.config.json) can't be read"
            )
        );
        assert!(why("./broken.json").contains("isn't JSON"));
        assert!(why("./wrong.json").contains("isn't the host's object types"));
    }
}
