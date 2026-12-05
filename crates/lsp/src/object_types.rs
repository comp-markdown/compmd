//! The host's object types in the editor (spec §8.6; [the host's object types], decision 2): what an app gives the
//! editor so it checks a document as the app's processing does. The `objectTypes` setting, which an app that runs the
//! server sends and sends again when its types change, or the file `editor.objectTypes` names in `compmd.config.json`,
//! which an app writes out for an editor its user starts; the setting wins. Without either, a document is checked as a
//! host with no types checks it.
//!
//! [the host's object types]: https://github.com/comp-markdown/compmd/blob/main/docs/host-object-types.md

use std::collections::BTreeMap;
use std::rc::Rc;
use std::sync::{Arc, PoisonError, RwLock};

use compmd::host::{ObjectTypes, TypeDeclaration};
use serde::Deserialize;
use serde_json::Value;

/// The host's declarations as the setting or the file gives them: its types, and each `host:` source's type by name.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub(crate) struct ObjectTypeDeclarations {
    pub(crate) types: Vec<TypeDeclaration>,
    pub(crate) sources: BTreeMap<String, String>,
}

impl ObjectTypeDeclarations {
    /// The declarations in `value`, which `from` names in the message when they aren't `{types, sources}`.
    pub(crate) fn from_value(value: &Value, from: &str) -> Result<Self, String> {
        Self::deserialize(value).map_err(|error| {
            format!("{from} isn't the host's object types, `{{types, sources}}`: {error}")
        })
    }

    /// The object types documents are checked with, or every mistake in them, which `from` names.
    pub(crate) fn checked(&self, from: &str) -> Result<Rc<ObjectTypes>, String> {
        ObjectTypes::new(&self.types)
            .and_then(|types| types.with_sources(&self.sources))
            .map(Rc::new)
            .map_err(|errors| {
                let errors: Vec<String> = errors.iter().map(ToString::to_string).collect();
                format!(
                    "{from}: the host's object types are refused, so documents are checked without them: {}",
                    errors.join("; ")
                )
            })
    }
}

/// The declarations the `objectTypes` setting gives, shared by the server, which sets them, and every document's
/// worker, which processes with them.
#[derive(Clone, Debug, Default)]
pub(crate) struct SettingTypes(Arc<RwLock<Option<ObjectTypeDeclarations>>>);

impl SettingTypes {
    /// Sets them to `declared`; gives whether they changed.
    pub(crate) fn set(&self, declared: Option<ObjectTypeDeclarations>) -> bool {
        let mut held = self.0.write().unwrap_or_else(PoisonError::into_inner);
        let changed = *held != declared;
        *held = declared;
        changed
    }

    /// What they are now.
    pub(crate) fn get(&self) -> Option<ObjectTypeDeclarations> {
        self.0
            .read()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }
}

/// The declarations a document is processed with: the setting's, `setting`, else the file's, `file`, which reading
/// the project gave; and why they can't be had or are refused, for the writer, each `from` its source.
pub(crate) fn chosen(
    setting: Option<ObjectTypeDeclarations>,
    file: Option<Result<ObjectTypeDeclarations, String>>,
) -> (Option<Rc<ObjectTypes>>, Option<String>) {
    let (declared, from) = match (setting, file) {
        (Some(setting), _) => (setting, "the objectTypes setting"),
        (None, Some(Ok(file))) => (file, "editor.objectTypes in compmd.config.json"),
        (None, Some(Err(why))) => return (None, Some(why)),
        (None, None) => return (None, None),
    };
    match declared.checked(from) {
        Ok(types) => (Some(types), None),
        Err(why) => (None, Some(why)),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn book(sources: &Value) -> ObjectTypeDeclarations {
        ObjectTypeDeclarations::from_value(
            &json!({
                "types": [{ "id": "Book", "label": "Book", "fields": [{ "id": "title", "label": "Title", "type": "string" }] }],
                "sources": sources
            }),
            "test",
        )
        .expect("declarations")
    }

    #[test]
    fn the_setting_wins_over_the_file_and_neither_is_none() {
        let setting = book(&json!({ "book": "Book" }));
        let file = book(&json!({ "current": "Book" }));
        let (types, refused) = chosen(Some(setting), Some(Ok(file.clone())));
        let types = types.expect("the setting's");
        assert!(types.source("book").is_some() && types.source("current").is_none());
        assert_eq!(refused, None);
        let (types, _) = chosen(None, Some(Ok(file)));
        assert!(types.expect("the file's").source("current").is_some());
        assert!(matches!(chosen(None, None), (None, None)));
        let (types, refused) = chosen(None, Some(Err("unreadable".into())));
        assert!(types.is_none());
        assert_eq!(refused.as_deref(), Some("unreadable"));
    }

    #[test]
    fn refused_declarations_are_said_and_checked_without() {
        let (types, refused) = chosen(Some(book(&json!({ "book": "Shelf" }))), None);
        assert!(types.is_none());
        assert_eq!(
            refused.as_deref(),
            Some(
                "the objectTypes setting: the host's object types are refused, so documents are checked without them: `host:book`: `Shelf` names no declared type"
            )
        );
        let wrong =
            ObjectTypeDeclarations::from_value(&json!({ "type": [] }), "the objectTypes setting")
                .expect_err("not declarations");
        assert!(
            wrong.starts_with("the objectTypes setting isn't the host's object types"),
            "{wrong}"
        );
    }

    #[test]
    fn the_setting_is_shared_and_says_when_it_changed() {
        let setting = SettingTypes::default();
        let shared = setting.clone();
        assert!(setting.set(Some(book(&json!({})))));
        assert!(!setting.set(Some(book(&json!({})))), "the same");
        assert_eq!(shared.get(), Some(book(&json!({}))));
        assert!(setting.set(None));
        assert_eq!(shared.get(), None);
    }
}
