//! A pure expression (spec §8.2) for a host's own value types: compiled once against its variables, each named with
//! a type of spec §7.3 or one of the host's object types (spec §8.6), and evaluated with their values as JSON, an
//! object's read through the host's objects.

use compmd::cel::{ObjectReader, ObjectRef, Pure, Scope, Type, Value, Values};
use compmd::diagnostic::Diagnostic;
use compmd::host::{DeclarationError, ObjectTypes, Objects, TypeDeclaration};
use compmd::tree::{DeclaredType, TypeName};
use serde_json::Value as Json;
use std::collections::BTreeMap;
use std::rc::Rc;

/// Why the variables of a pure expression can't be read: a mistake of the host's, not of the expression.
#[derive(Debug, thiserror::Error)]
pub(crate) enum Error {
    /// The text isn't JSON of that shape.
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    /// A variable's type is neither a type name of spec §7.3 nor one of the host's object types.
    #[error("`{0}` isn't a type of spec §7.3 or one of the host's object types")]
    Type(String),
    /// The host's declarations of object types, with their mistakes (spec §8.6).
    #[error("the host's object types are refused: {}", .0.iter().map(ToString::to_string).collect::<Vec<_>>().join("; "))]
    Declarations(Vec<DeclarationError>),
}

/// An expression compiled as a pure expression, or the F024 that says why it isn't one, with the host's object types
/// its variables may have.
pub(crate) struct Expression {
    source: String,
    compiled: Result<Pure, Diagnostic>,
    types: Option<Rc<ObjectTypes>>,
}

impl Expression {
    /// Compiles `source` against `variables`, JSON text from each variable's name to its type name
    /// (`{"value": "number"}`) or the identifier of one of the object types `types` declares, JSON text of the host's
    /// declarations (`{"row": "Task"}`).
    pub(crate) fn compile(
        source: &str,
        variables: &str,
        types: Option<&str>,
    ) -> Result<Self, Error> {
        let names: BTreeMap<String, String> = serde_json::from_str(variables)?;
        let types = types
            .map(|types| {
                let declared: Vec<TypeDeclaration> = serde_json::from_str(types)?;
                ObjectTypes::new(&declared)
                    .map(Rc::new)
                    .map_err(Error::Declarations)
            })
            .transpose()?;
        let mut scope = Scope::default();
        for (name, type_name) in names {
            let object = types
                .as_ref()
                .and_then(|types| ObjectRef::new(types, &type_name));
            let ty = match (object, TypeName::from_name(&type_name)) {
                (Some(object), _) => Type::Object(object),
                (None, Some(declared)) => Type::declared(&DeclaredType::Name(declared)),
                (None, None) => return Err(Error::Type(type_name)),
            };
            scope = scope.with(name, ty);
        }
        Ok(Self {
            source: source.to_string(),
            compiled: Pure::compile(source, &scope).map_err(|error| error.diagnostic(source)),
            types,
        })
    }

    /// The F024 that says why it isn't pure, as JSON text; `None` when it compiled.
    pub(crate) fn diagnostic(&self) -> Result<Option<String>, Error> {
        Ok(match &self.compiled {
            Ok(_) => None,
            Err(diagnostic) => Some(serde_json::to_string(diagnostic)?),
        })
    }

    /// The type it gives, as the checker writes it (`optional(double)`); `None` when it didn't compile.
    pub(crate) fn result_type(&self) -> Option<String> {
        self.compiled
            .as_ref()
            .ok()
            .map(|pure| pure.result_type().to_string())
    }

    /// What it gives for `values`, JSON text from each variable's name to its value, an object
    /// `{"$object": "Task", "id": "t1"}` read from `objects`: `{value}`, an optional none as `null`; or `{error}`,
    /// its F024 at its line and column in the expression.
    pub(crate) fn evaluate(
        &self,
        values: &str,
        objects: Option<Rc<dyn Objects>>,
    ) -> Result<String, Error> {
        let given: BTreeMap<String, Json> = serde_json::from_str(values)?;
        let reader = self
            .types
            .clone()
            .zip(objects)
            .map(|(types, objects)| ObjectReader::new(types, objects));
        let values = given
            .iter()
            .fold(Values::default(), |values, (name, value)| {
                let value = reader
                    .as_ref()
                    .and_then(|reader| reader.value(value))
                    .unwrap_or_else(|| Value::from_json(value));
                values.with(name, value)
            });
        let evaluated = match &self.compiled {
            Ok(pure) => match pure.evaluate(&values) {
                Ok(value) => serde_json::json!({ "value": value.to_json() }),
                Err(error) => serde_json::json!({ "error": error.diagnostic(&self.source) }),
            },
            Err(diagnostic) => serde_json::json!({ "error": diagnostic }),
        };
        Ok(serde_json::to_string(&evaluated)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn evaluated(expression: &Expression, values: &str) -> Json {
        serde_json::from_str(&expression.evaluate(values, None).expect("values")).expect("JSON")
    }

    #[test]
    fn a_pure_expression_is_compiled_then_evaluated() {
        let show = Expression::compile(
            r#""%.1f mi".format([value])"#,
            r#"{"value": "number"}"#,
            None,
        )
        .expect("variables");
        assert_eq!(show.diagnostic().expect("JSON"), None);
        assert_eq!(show.result_type().as_deref(), Some("string"));
        assert_eq!(
            evaluated(&show, r#"{"value": 7.46}"#),
            json!({ "value": "7.5 mi" })
        );
        let error = evaluated(&show, "{}");
        assert_eq!(error["error"]["code"], "F024");
    }

    #[test]
    fn what_isn_t_pure_has_its_diagnostic() {
        let refused = Expression::compile("md.today()", "{}", None).expect("variables");
        let diagnostic: Json =
            serde_json::from_str(&refused.diagnostic().expect("JSON").expect("a diagnostic"))
                .expect("JSON");
        assert_eq!(
            (&diagnostic["code"], &diagnostic["range"]["start"]["column"]),
            (&json!("F024"), &json!(4))
        );
        assert_eq!(refused.result_type(), None);
        assert_eq!(evaluated(&refused, "{}")["error"], diagnostic);
    }

    #[test]
    fn variables_and_values_are_the_host_s_to_get_right() {
        assert!(matches!(
            Expression::compile("1", r#"{"value": "decimal"}"#, None),
            Err(Error::Type(name)) if name == "decimal"
        ));
        assert!(matches!(
            Expression::compile("1", "[]", None),
            Err(Error::Json(_))
        ));
        let one = Expression::compile("1", "{}", None).expect("variables");
        assert!(matches!(one.evaluate("[]", None), Err(Error::Json(_))));
        let refused = Expression::compile(
            "1",
            "{}",
            Some(r#"[{ "id": "map", "label": "Map", "fields": [] }]"#),
        );
        assert!(matches!(&refused, Err(Error::Declarations(_))));
        let refusal = refused.err().map(|error| error.to_string());
        assert!(
            refusal
                .as_deref()
                .is_some_and(|said| said.contains("`map`")),
            "{refusal:?}"
        );
    }

    #[test]
    fn a_variable_may_be_one_of_the_host_s_objects() {
        use compmd::host::ReadError;

        struct Tasks;
        impl Objects for Tasks {
            fn field(&self, _ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError> {
                match (id, field) {
                    ("t1", "name") => Ok(Some(json!("Paint"))),
                    ("t2", _) => Err(ReadError("the list is offline".into())),
                    _ => Ok(None),
                }
            }
        }
        let types = r#"[{ "id": "Task", "label": "Task", "fields": [{ "id": "name", "label": "Name", "type": "string" }] }]"#;
        let name =
            Expression::compile("row.name", r#"{"row": "Task"}"#, Some(types)).expect("variables");
        assert_eq!(name.result_type().as_deref(), Some("string"));
        let read = |id: &str| -> Json {
            let values = json!({ "row": { "$object": "Task", "id": id } }).to_string();
            serde_json::from_str(
                &name
                    .evaluate(&values, Some(Rc::new(Tasks)))
                    .expect("values"),
            )
            .expect("JSON")
        };
        assert_eq!(read("t1"), json!({ "value": "Paint" }));
        assert_eq!(read("t3"), json!({ "value": "" }), "unset, its zero value");
        assert_eq!(read("t2")["error"]["code"], "F024");
        let unknown =
            Expression::compile("row.autor", r#"{"row": "Task"}"#, Some(types)).expect("variables");
        assert!(unknown.diagnostic().expect("JSON").is_some());
    }
}
