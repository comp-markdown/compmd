//! The editor's settings ([the language server], decision 12), in one namespace, `compmd`: the suggested scopes and
//! the network switch (decision 7), the preview's browser and port (decision 13), the trace level, and the drawing's and the
//! tables' ([a document drawn in the editor], decisions 6 and 7). How a document renders comes from its `compmd.config.json`, never
//! from settings.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

mod links;
mod render;
mod tables;

pub(crate) use links::LinkSettings;
pub(crate) use render::{GlyphSet, LanguagePlace, RenderSettings, Reveal};
pub(crate) use tables::TableSettings;

use serde::Deserialize;
use serde_json::Value;

/// How much the server says in the editor's log (`window/logMessage`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Trace {
    /// Its errors only.
    #[default]
    Off,
    /// What it does with each document, too.
    Messages,
    /// Everything, timings included.
    Verbose,
}

/// What the known packs come from (decision 7).
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub(crate) struct PackSettings {
    /// The writer's own suggested scopes, besides CompMD's and the project's.
    pub(crate) suggest: Vec<String>,
    /// Whether the server may reach registries, and the pack index, at all.
    pub(crate) network: bool,
    /// The root of the pack index the known packs come from (`https://index.compmd.dev/v1/`, CompMD's, when absent);
    /// an empty one for none.
    pub(crate) index: Option<String>,
}

impl Default for PackSettings {
    fn default() -> Self {
        Self {
            suggest: Vec::new(),
            network: true,
            index: None,
        }
    }
}

/// The preview's settings (decision 13).
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub(crate) struct PreviewSettings {
    /// The browser to open it in; the system's when absent.
    pub(crate) browser: Option<String>,
    /// The pages' port, the frames' the next one; ports the system chooses when absent or 0.
    pub(crate) port: Option<u16>,
}

/// Markdown files' settings ([a document drawn in the editor], decision 13; read by the Markdown files' task).
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub(crate) struct MarkdownSettings {
    /// Whether `.md` files are served at all.
    pub(crate) enabled: bool,
    /// Whether a `.md` file that isn't CompMD has wiki links (`[[Page]]`), which a CompMD document opts in to with
    /// `md.syntax` (Q11).
    pub(crate) wiki_links: bool,
}

impl Default for MarkdownSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            wiki_links: false,
        }
    }
}

/// The `compmd` settings, every default filled in; what isn't a setting is ignored.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub(crate) struct Settings {
    pub(crate) packs: PackSettings,
    pub(crate) preview: PreviewSettings,
    pub(crate) trace: Trace,
    pub(crate) render: RenderSettings,
    pub(crate) markdown: MarkdownSettings,
    pub(crate) tables: TableSettings,
    pub(crate) links: LinkSettings,
    /// The host's object types (`object_types::ObjectTypeDeclarations`), as the client sends them: read on their own, so declarations
    /// of the wrong shape are said and leave the other settings as they are.
    pub(crate) object_types: Option<serde_json::Value>,
}

impl Settings {
    /// The settings in `value`: the `compmd` object a client sends (`initializationOptions`, or
    /// `workspace/didChangeConfiguration`'s `settings`, which may hold it under `compmd`); the defaults for what is
    /// missing or wrong.
    pub(crate) fn from_value(value: &Value) -> Self {
        let settings = value.get("compmd").unwrap_or(value);
        serde_json::from_value(settings.clone()).unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn settings_have_defaults_and_come_under_compmd_or_alone() {
        assert_eq!(Settings::from_value(&json!(null)), Settings::default());
        assert!(Settings::default().packs.network);
        let given = json!({ "compmd": { "packs": { "suggest": ["@acme"], "network": false, "index": "" }, "preview": { "browser": "firefox", "port": 4173 }, "trace": "verbose", "other": 1 } });
        let settings = Settings::from_value(&given);
        assert_eq!(
            settings.packs,
            PackSettings {
                suggest: vec!["@acme".into()],
                network: false,
                index: Some(String::new()),
            }
        );
        assert_eq!(
            Settings::default().packs.index,
            None,
            "CompMD's, by default"
        );
        assert_eq!(settings.preview.browser.as_deref(), Some("firefox"));
        assert_eq!(settings.preview.port, Some(4173));
        assert_eq!(settings.trace, Trace::Verbose);
        assert_eq!(
            Settings::from_value(&given["compmd"]),
            settings,
            "the object alone"
        );
        assert_eq!(
            Settings::from_value(&json!({ "trace": "messages" })).trace,
            Trace::Messages
        );
        assert_eq!(
            Settings::from_value(&json!({ "trace": "loud" })),
            Settings::default(),
            "a wrong value"
        );
    }

    #[test]
    fn markdown_files_are_served_and_drawn_by_default() {
        let settings = Settings::default();
        assert!(settings.markdown.enabled && settings.render.markdown_files);
        let off = Settings::from_value(
            &json!({ "markdown": { "enabled": false }, "render": { "markdownFiles": false } }),
        );
        assert!(!off.markdown.enabled && !off.render.markdown_files);
    }

    #[test]
    fn links_are_the_servers_unless_switched_off() {
        assert!(Settings::default().links.completes() && Settings::default().links.warns());
        let off = Settings::from_value(&json!({ "links": { "enabled": false } }));
        assert!(
            !off.links.enabled && !off.links.completes() && !off.links.warns(),
            "off altogether"
        );
        let quiet = Settings::from_value(&json!({ "links": { "diagnostics": false } }));
        assert!(quiet.links.completes() && !quiet.links.warns());
        let kept = Settings::from_value(&json!({ "links": { "rename": false } }));
        assert!(Settings::default().links.renames() && kept.links.warns() && !kept.links.renames());
        let completion = Settings::from_value(&json!({ "links": { "completion": false } }));
        assert!(completion.links.enabled && !completion.links.completes());
        assert!(Settings::default().links.follows_wiki());
        let wiki = Settings::from_value(&json!({ "links": { "wiki": false } }));
        assert!(wiki.links.completes() && !wiki.links.follows_wiki());
    }

    #[test]
    fn the_host_s_object_types_come_as_they_are_sent() {
        assert_eq!(Settings::default().object_types, None);
        let sent = json!({ "objectTypes": { "types": [], "sources": {} }, "trace": "messages" });
        let settings = Settings::from_value(&sent);
        assert_eq!(
            settings.object_types,
            Some(json!({ "types": [], "sources": {} }))
        );
        assert_eq!(settings.trace, Trace::Messages);
        let wrong = Settings::from_value(&json!({ "objectTypes": 3, "trace": "messages" }));
        assert_eq!(
            (wrong.object_types, wrong.trace),
            (Some(json!(3)), Trace::Messages),
            "read on their own, the others kept"
        );
    }

    #[test]
    fn markdown_files_have_wiki_links_when_switched_on() {
        assert!(!Settings::default().markdown.wiki_links);
        let on = Settings::from_value(&json!({ "markdown": { "wikiLinks": true } }));
        assert!(on.markdown.enabled && on.markdown.wiki_links);
    }

    #[test]
    fn tables_are_aligned_on_type_and_on_format_by_default() {
        let tables = Settings::default().tables;
        assert!(tables.align_on_type && tables.align_on_format);
        let off = Settings::from_value(
            &json!({ "compmd": { "tables": { "alignOnType": false, "alignOnFormat": false } } }),
        );
        assert_eq!(
            off.tables,
            TableSettings {
                align_on_type: false,
                align_on_format: false
            }
        );
        assert!(
            Settings::from_value(&json!({ "tables": { "alignOnType": false } }))
                .tables
                .align_on_format,
            "each on its own"
        );
    }
}
