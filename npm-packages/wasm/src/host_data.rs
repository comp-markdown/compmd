//! A request's `host:` data with the host's objects (spec §8.6): its declarations, `types` and each source's type in
//! `sources`, checked, and its objects read through the host's `objectField`, whose answer crosses as JSON text.

use compmd::host::{
    Data, DeclarationError, ObjectTypes, Objects, ReadError, TypeDeclaration, WithPending,
};
use serde::Deserialize;
use serde_json::Value as Json;
use std::collections::{BTreeMap, HashMap};
use std::rc::Rc;

/// The host's `host:` data, and its objects when it gives any.
pub(crate) struct HostData {
    /// The data by source, with the sources it is still getting.
    pub(crate) data: WithPending<HashMap<String, Json>>,
    /// Its objects, read through its `objectField`.
    pub(crate) objects: Option<Rc<dyn Objects>>,
}

impl Data for HostData {
    fn data(&self, source: &str) -> Option<Json> {
        self.data.data(source)
    }

    fn pending(&self, source: &str) -> bool {
        Data::pending(&self.data, source)
    }

    fn objects(&self) -> Option<Rc<dyn Objects>> {
        self.objects.clone()
    }
}

/// The declarations a request gives, `types` and `sources`, checked; `None` without `types`.
///
/// # Errors
///
/// Each mistake in them, as the processing refuses them.
pub(crate) fn declared(
    types: Option<&[TypeDeclaration]>,
    sources: &BTreeMap<String, String>,
) -> Result<Option<Rc<ObjectTypes>>, Vec<DeclarationError>> {
    let Some(types) = types else {
        return Ok(None);
    };
    let checked = ObjectTypes::new(types)?.with_sources(sources)?;
    Ok(Some(Rc::new(checked)))
}

/// What the host's `objectField` answered for a field, as its wrapper writes it: `{"value": …}` the field's value,
/// `{}` when it is unset, `{"error": "…"}` when the host couldn't read it.
#[derive(Deserialize)]
struct Answer {
    #[serde(default)]
    value: Option<Json>,
    #[serde(default)]
    error: Option<String>,
}

/// The field `answer`, the JSON text of what the host's `objectField` gave, stands for. Text that isn't an answer is
/// a failed read too, saying so.
pub(crate) fn field_of(answer: &str) -> Result<Option<Json>, ReadError> {
    match serde_json::from_str::<Answer>(answer) {
        Ok(Answer {
            error: Some(error), ..
        }) => Err(ReadError(error)),
        Ok(Answer { value, .. }) => Ok(value),
        Err(error) => Err(ReadError(format!(
            "the host's objectField gave no answer: {error}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn an_answer_is_a_value_unset_or_a_failed_read() {
        assert_eq!(field_of(r#"{"value": "Dune"}"#), Ok(Some(json!("Dune"))));
        assert_eq!(field_of("{}"), Ok(None));
        assert_eq!(
            field_of(r#"{"error": "the library is offline"}"#),
            Err(ReadError("the library is offline".into()))
        );
        let broken = field_of("undefined").expect_err("not an answer");
        assert!(
            broken
                .0
                .starts_with("the host's objectField gave no answer"),
            "{}",
            broken.0
        );
    }

    #[test]
    fn declarations_are_checked_with_the_sources_types() {
        let types: Vec<TypeDeclaration> = serde_json::from_value(json!([
            { "id": "Book", "label": "Book", "fields": [{ "id": "title", "label": "Title", "type": "string" }] }
        ]))
        .expect("declarations");
        let sources = BTreeMap::from([("book".to_string(), "Book".to_string())]);
        let checked = declared(Some(&types), &sources)
            .expect("well declared")
            .expect("types");
        assert!(checked.source("book").is_some());
        assert!(declared(None, &sources).expect("none").is_none());
        let wrong = BTreeMap::from([("book".to_string(), "Shelf".to_string())]);
        let refused = declared(Some(&types), &wrong).expect_err("refused");
        assert_eq!(
            refused[0].to_string(),
            "`host:book`: `Shelf` names no declared type"
        );
    }

    #[test]
    fn host_data_gives_its_data_pending_and_objects() {
        struct NoFields;
        impl Objects for NoFields {
            fn field(&self, _: &str, _: &str, _: &str) -> Result<Option<Json>, ReadError> {
                Ok(None)
            }
        }
        let host = HostData {
            data: WithPending {
                held: HashMap::from([(
                    "book".to_string(),
                    json!({ "$object": "Book", "id": "b1" }),
                )]),
                pending: ["later".to_string()].into(),
            },
            objects: Some(Rc::new(NoFields)),
        };
        assert!(host.data("book").is_some());
        assert!(Data::pending(&host, "later"));
        let objects = host.objects().expect("the host's objects");
        assert_eq!(objects.field("Book", "b1", "title"), Ok(None));
    }
}
