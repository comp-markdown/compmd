//! A function a document defines (spec §7.9), checked when it is defined: its body against its params' types, its
//! type against `returns`, as a pure expression is (spec §8.2), calling the functions of its own document. A call
//! is checked against its params, and evaluated within the bound of the expression it is in.

use super::check::{self, Profile};
use super::eval;
use super::pure::{PureRender, pure_result_type};
use super::{Error, FunctionScope, FunctionTypes, Program, Scope, Type, Value, Values};

/// A function a document defines, its body checked. Its body calls the functions of the document it is defined in,
/// whoever calls it; those it calls were defined before it, since no function's calls lead back to it (F039).
#[derive(Debug)]
pub struct DocumentFunction {
    name: String,
    /// Its params, by name and type, in written order.
    params: Vec<(String, Type)>,
    returns: Type,
    body: Program,
    /// The functions its body calls.
    calls: FunctionScope,
}

/// The types of what a function's body calls: the `md.` functions a pure expression calls, and its document's
/// functions.
struct BodySignatures<'a> {
    calls: &'a FunctionScope,
}

impl FunctionTypes for BodySignatures<'_> {
    fn result_type(&self, name: &str, args: &[Type]) -> Result<Type, String> {
        pure_result_type(name, args, Profile::Function)
    }

    fn defined(&self) -> Option<&FunctionScope> {
        Some(self.calls)
    }
}

impl DocumentFunction {
    /// The function `name`, with `params`, returning `returns`, whose body is `program`, calling the functions of
    /// `calls`: checked as a pure expression over its params, its type against `returns`.
    ///
    /// # Errors
    ///
    /// A type error in the body, at its column; a body of a type `returns` doesn't take, at its first.
    pub(crate) fn compile(
        name: &str,
        params: Vec<(String, Type)>,
        returns: Type,
        program: Program,
        calls: FunctionScope,
    ) -> Result<Self, Error> {
        let scope = params.iter().fold(Scope::default(), |scope, (param, ty)| {
            scope.with(param.clone(), ty.clone())
        });
        let signatures = BodySignatures { calls: &calls };
        let given = check::check_expr(&program.expr, &scope, &signatures, Profile::Function)?;
        if !fits(&given, &returns) {
            return Err(Error::type_error(
                0,
                format!("the body gives {given}, but `{name}` returns {returns}"),
            ));
        }
        Ok(Self {
            name: name.to_string(),
            params,
            returns,
            body: program,
            calls,
        })
    }

    /// Its name.
    #[must_use]
    pub fn name(&self) -> &str {
        &self.name
    }

    /// The type a call of it gives, written `namespace.name(…)` when `namespaced`, with arguments of these types.
    ///
    /// # Errors
    ///
    /// Another number of arguments than it has params, or an argument of a type its param doesn't take, at `at`.
    pub(crate) fn result_type(
        &self,
        namespaced: bool,
        args: &[Type],
        at: usize,
    ) -> Result<Type, Error> {
        let called = if namespaced {
            format!("…{}()", self.name)
        } else {
            format!("{}()", self.name)
        };
        if args.len() != self.params.len() {
            let params: Vec<String> = self
                .params
                .iter()
                .map(|(name, ty)| format!("{name}: {ty}"))
                .collect();
            return Err(Error::type_error(
                at,
                format!(
                    "{called} takes ({}), not {} argument{}",
                    params.join(", "),
                    args.len(),
                    if args.len() == 1 { "" } else { "s" }
                ),
            ));
        }
        for ((param, expected), given) in self.params.iter().zip(args) {
            if !fits(given, expected) {
                return Err(Error::type_error(
                    at,
                    format!("{called}'s `{param}` takes {expected}, not {given}"),
                ));
            }
        }
        Ok(self.returns.clone())
    }

    /// Calls it with `args`, which its check made fit its params, within `budget` steps, which the call spends.
    ///
    /// # Errors
    ///
    /// An error of its body, at `at`, the call: the bound spent, or what went wrong, named with the function.
    pub(crate) fn call(
        &self,
        args: Vec<Value>,
        budget: &mut u64,
        at: usize,
    ) -> Result<Value, Error> {
        let values = self
            .params
            .iter()
            .zip(args)
            .fold(Values::default(), |values, ((name, ty), value)| {
                values.with(name.clone(), as_type(value, ty))
            });
        let render = PureRender::new();
        let (result, left) =
            eval::evaluate_calling(&self.body.expr, &values, &render, &self.calls, *budget);
        *budget = left;
        match result {
            Ok(value) => Ok(as_type(value, &self.returns)),
            Err(Error::Budget { .. }) => Err(Error::Budget { at }),
            Err(error) => Err(Error::evaluation(
                at,
                format!("{}(): {}", self.name, error.message()),
            )),
        }
    }
}

/// Whether a value of type `given` goes where `expected` is asked for: as [`Type::fits`] says, and any number where
/// a `number`, a `double`, is (spec §8.2).
fn fits(given: &Type, expected: &Type) -> bool {
    given.fits(expected) || (*expected.cel() == Type::Double && given.is_numeric())
}

/// `value` as a value of type `ty`: a whole number as a `double` where a `number` is asked for, as every number of
/// a document is one (spec §8.2).
fn as_type(value: Value, ty: &Type) -> Value {
    match (value, ty.cel()) {
        #[allow(
            clippy::cast_precision_loss,
            reason = "a whole number given for a number is a double, as CEL's double() makes it"
        )]
        (Value::Int(n), Type::Double) => Value::Double(n as f64),
        (value, _) => value,
    }
}

#[cfg(test)]
mod tests;
