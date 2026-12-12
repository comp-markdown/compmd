//! The namespaces of the profile's functions from CEL (spec §8.2): `optional.`, and the extensions' `lists.`, `math.`,
//! `strings.`, `regex.` and `sets.`. A call `math.abs(x)` is the namespace's function, even where a variable has the
//! namespace's name (spec §8.2): that variable's fields can be read, its methods can't be called (W132).

use super::Error;
use super::ast::Expr;
use super::functions::Call;
use super::library::{self, Library, Overload};
use super::lists::ListsFunction;
use super::math::MathFunction;
use super::optionals::OptionalFunction;
use super::regexes::{self, RegexFunction};
use super::sets::SetsFunction;
use super::strings::StringsFunction;
use super::types::Type;
use super::value::Value;
use crate::named::named;

named! {
    /// A namespace of functions from CEL, by the name a call writes before its function's.
    pub(crate) enum Namespace {
        Optional = "optional",
        Lists = "lists",
        Math = "math",
        Strings = "strings",
        Regex = "regex",
        Sets = "sets",
    }
}

impl Namespace {
    /// The namespace a call on `target` is of, when `target` names one: `math` in `math.abs(x)`, whether or not a
    /// variable has its name.
    pub(crate) fn of(target: Option<&Expr>) -> Option<Self> {
        match target {
            Some(Expr::Ident(name, _)) => Self::from_name(name),
            _ => None,
        }
    }

    /// The type a call of its function `name` gives for arguments of these types.
    ///
    /// # Errors
    ///
    /// An unknown function, with the nearest known one, or arguments no overload takes.
    pub(crate) fn type_of(self, name: &str, args: &[Type]) -> Result<Type, String> {
        match self {
            Self::Optional => library::type_of::<OptionalFunction>(name, None, args),
            Self::Lists => library::type_of::<ListsFunction>(name, None, args),
            Self::Math => library::type_of::<MathFunction>(name, None, args),
            Self::Strings => library::type_of::<StringsFunction>(name, None, args),
            Self::Regex => library::type_of::<RegexFunction>(name, None, args),
            Self::Sets => library::type_of::<SetsFunction>(name, None, args),
        }
    }

    /// Checks what a call's arguments must be when the expression is checked: a pattern a string literal in RE2's
    /// syntax.
    ///
    /// # Errors
    ///
    /// A type error at the argument.
    pub(crate) fn check_args(self, name: &str, args: &[Expr]) -> Result<(), Error> {
        match self {
            Self::Regex => regexes::check_pattern(name, args),
            _ => Ok(()),
        }
    }

    /// The overload of its function `name` that takes these values.
    ///
    /// # Errors
    ///
    /// An unknown function, or values no overload takes.
    pub(crate) fn select(
        self,
        name: &str,
        args: &[Value],
    ) -> Result<&'static Overload<Call>, String> {
        match self {
            Self::Optional => library::select::<OptionalFunction>(name, None, args),
            Self::Lists => library::select::<ListsFunction>(name, None, args),
            Self::Math => library::select::<MathFunction>(name, None, args),
            Self::Strings => library::select::<StringsFunction>(name, None, args),
            Self::Regex => library::select::<RegexFunction>(name, None, args),
            Self::Sets => library::select::<SetsFunction>(name, None, args),
        }
    }

    /// Its functions' names, without the namespace.
    pub(crate) fn function_names(self) -> &'static [&'static str] {
        match self {
            Self::Optional => OptionalFunction::names(),
            Self::Lists => ListsFunction::names(),
            Self::Math => MathFunction::names(),
            Self::Strings => StringsFunction::names(),
            Self::Regex => RegexFunction::names(),
            Self::Sets => SetsFunction::names(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_namespace_names_its_functions() {
        let names: Vec<(&str, &[&str])> = Namespace::ALL
            .iter()
            .map(|namespace| (namespace.name(), namespace.function_names()))
            .collect();
        assert_eq!(
            names,
            [
                ("optional", &["of", "none"][..]),
                ("lists", &["range"][..]),
                (
                    "math",
                    &[
                        "round", "ceil", "floor", "trunc", "abs", "sign", "isNaN", "isInf",
                        "isFinite", "greatest", "least"
                    ][..]
                ),
                ("strings", &["quote"][..]),
                ("regex", &["replace", "extract", "extractAll"][..]),
                ("sets", &["contains", "equivalent", "intersects"][..]),
            ]
        );
        assert_eq!(
            Namespace::of(Some(&Expr::Ident("math".into(), 0))),
            Some(Namespace::Math)
        );
        assert_eq!(Namespace::of(Some(&Expr::Ident("md".into(), 0))), None);
        assert_eq!(Namespace::of(None), None);
    }
}
