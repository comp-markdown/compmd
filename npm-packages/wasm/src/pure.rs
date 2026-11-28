//! A pure expression (spec §8.2) for a host's own value types: compiled once against its variables, each named with
//! a type of spec §7.3, and evaluated with their values as JSON.

use compmd::cel::{Pure, Scope, Type, Value, Values};
use compmd::diagnostic::Diagnostic;
use compmd::tree::{DeclaredType, TypeName};
use serde_json::Value as Json;
use std::collections::BTreeMap;

/// Why the variables of a pure expression can't be read: a mistake of the host's, not of the expression.
#[derive(Debug, thiserror::Error)]
pub(crate) enum Error {
    /// The text isn't JSON of that shape.
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    /// A variable's type isn't a type name of spec §7.3.
    #[error("`{0}` isn't a type of spec §7.3")]
    Type(String),
}

/// An expression compiled as a pure expression, or the F024 that says why it isn't one.
pub(crate) struct Expression {
    source: String,
    compiled: Result<Pure, Diagnostic>,
}

impl Expression {
    /// Compiles `source` against `variables`, JSON text from each variable's name to its type name
    /// (`{"value": "number"}`).
    pub(crate) fn compile(source: &str, variables: &str) -> Result<Self, Error> {
        let names: BTreeMap<String, String> = serde_json::from_str(variables)?;
        let mut scope = Scope::default();
        for (name, type_name) in names {
            let declared = TypeName::from_name(&type_name).ok_or(Error::Type(type_name))?;
            scope = scope.with(name, Type::declared(&DeclaredType::Name(declared)));
        }
        Ok(Self {
            source: source.to_string(),
            compiled: Pure::compile(source, &scope).map_err(|error| error.diagnostic(source)),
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

    /// What it gives for `values`, JSON text from each variable's name to its value: `{value}`, an optional none as
    /// `null`; or `{error}`, its F024 at its line and column in the expression.
    pub(crate) fn evaluate(&self, values: &str) -> Result<String, Error> {
        let given: BTreeMap<String, Json> = serde_json::from_str(values)?;
        let values = given
            .iter()
            .fold(Values::default(), |values, (name, value)| {
                values.with(name, Value::from_json(value))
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
        serde_json::from_str(&expression.evaluate(values).expect("values")).expect("JSON")
    }

    #[test]
    fn a_pure_expression_is_compiled_then_evaluated() {
        let show = Expression::compile(r#""%.1f mi".format([value])"#, r#"{"value": "number"}"#)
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
        let refused = Expression::compile("md.today()", "{}").expect("variables");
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
            Expression::compile("1", r#"{"value": "decimal"}"#),
            Err(Error::Type(name)) if name == "decimal"
        ));
        assert!(matches!(
            Expression::compile("1", "[]"),
            Err(Error::Json(_))
        ));
        let one = Expression::compile("1", "{}").expect("variables");
        assert!(matches!(one.evaluate("[]"), Err(Error::Json(_))));
    }
}
