//! The type-checker: every expression is checked before it is evaluated (spec §8.2), each branch of `&&`, `||` and
//! `?:` too, so an error in a branch that isn't taken is still found.

use super::ast::{Entry, Expr, Literal, Macro};
use super::functions::{Function, LEFT_OUT};
use super::library::{self, INT_HINT};
use super::namespaces::Namespace;
use super::object_type::ObjectRef;
use super::ops::BinaryOp;
use super::patterns;
use super::types::Type;
use super::{Error, FunctionTypes, Scope};
use crate::md::RemovedFunction;
use crate::nearest::nearest;

/// What an expression is checked as: one of a document, a pure expression (spec §8.2), or a function's body (spec
/// §7.9), which is pure too: the last two read no `md` and name a timestamp's time zone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Profile {
    Document,
    Pure,
    Function,
}

impl Profile {
    /// What its messages call an expression checked as it.
    pub(crate) fn reader(self) -> &'static str {
        match self {
            Self::Document => "a document's expression",
            Self::Pure => "a pure expression",
            Self::Function => "a function's body",
        }
    }
}

/// Checks `expr` as `profile` against the types of the variables in `scope`, and gives its type.
pub(crate) fn check_expr(
    expr: &Expr,
    scope: &Scope,
    functions: &dyn FunctionTypes,
    profile: Profile,
) -> Result<Type, Error> {
    Checker {
        scope,
        functions,
        profile,
        locals: Vec::new(),
        guarded: Vec::new(),
    }
    .check(expr)
}

/// The names of a field path such as `md.doc.title`, or `None` for any other expression.
fn path(expr: &Expr) -> Option<Vec<&str>> {
    match expr {
        Expr::Ident(name, _) => Some(vec![name]),
        Expr::Select(operand, field, _) => {
            let mut names = path(operand)?;
            names.push(field);
            Some(names)
        }
        _ => None,
    }
}

/// The fields `condition` proves present when it is true: `has(a.b)`, and those of either side of `&&`.
fn proven(condition: &Expr) -> Vec<Vec<&str>> {
    match condition {
        Expr::Has(operand, field, ..) => path(operand)
            .map(|mut names| {
                names.push(field);
                names
            })
            .into_iter()
            .collect(),
        Expr::And(left, right, _) => proven(left).into_iter().chain(proven(right)).collect(),
        _ => Vec::new(),
    }
}

struct Checker<'a> {
    scope: &'a Scope,
    functions: &'a dyn FunctionTypes,
    profile: Profile,
    /// Comprehension variables, innermost last.
    locals: Vec<(&'a str, Type)>,
    /// Fields a `has()` proves present where they are checked, so a field a record may lack can be read there.
    guarded: Vec<Vec<&'a str>>,
}

impl<'a> Checker<'a> {
    fn check(&mut self, expr: &'a Expr) -> Result<Type, Error> {
        match expr {
            Expr::Literal(literal, _) => Ok(literal_type(literal)),
            Expr::Ident(name, at) => self.variable(name, *at),
            Expr::Select(operand, field, at) | Expr::OptSelect(operand, field, at) => {
                let (operand_type, optional) = unwrapped(self.check(operand)?);
                let selected = self.select(expr, &operand_type, field, *at);
                read_type(expr, selected, &operand_type, optional)
            }
            Expr::Index(operand, index, at) | Expr::OptIndex(operand, index, at) => {
                let (operand, optional) = unwrapped(self.check(operand)?);
                let index_type = self.check(index)?;
                let found = self::index(&operand, &index_type, index, *at);
                read_type(expr, found, &operand, optional)
            }
            Expr::Unary(op, operand, at) => {
                let operand = self.check(operand)?;
                op.result_type(&operand).ok_or_else(|| {
                    Error::type_error(
                        *at,
                        format!("'{}' can't be applied to {operand}", op.name()),
                    )
                })
            }
            Expr::Binary(op, left, right, _) => self.binary(*op, left, right),
            Expr::Call {
                target,
                name,
                args,
                at,
            } => self.call(target.as_deref(), name, args, *at),
            Expr::And(left, right, at) => {
                self.boolean(left, *at, "&&")?;
                self.guarded_by(proven(left), |checker| checker.boolean(right, *at, "&&"))?;
                Ok(Type::Bool)
            }
            Expr::Or(left, right, at) => {
                self.boolean(left, *at, "||")?;
                self.boolean(right, *at, "||")?;
                Ok(Type::Bool)
            }
            Expr::Conditional(condition, then, otherwise, at) => {
                let condition_type = self.check(condition)?;
                if !condition_type.fits(&Type::Bool) {
                    return Err(Error::type_error(
                        *at,
                        format!("the condition of '?:' must be a bool, not {condition_type}"),
                    ));
                }
                let then = self.guarded_by(proven(condition), |checker| checker.check(then))?;
                Ok(then.join(self.check(otherwise)?))
            }
            Expr::List(items, _) => {
                let types = items
                    .iter()
                    .map(|item| self.entry(&item.expr, item.optional))
                    .collect::<Result<Vec<_>, _>>()?;
                Ok(Type::list(Type::joined(types)))
            }
            Expr::Map(entries, _) => self.map(entries),
            Expr::Has(operand, field, at, field_at) => match self.check(operand)? {
                Type::Record(_) | Type::Map(..) | Type::Dyn => Ok(Type::Bool),
                Type::Object(object) => object_field(&object, field, *field_at).map(|_| Type::Bool),
                other => Err(Error::type_error(
                    *at,
                    format!("has() needs a map, not {other}"),
                )),
            },
            Expr::Comprehension {
                kind,
                range,
                var,
                second,
                filter,
                body,
                at,
            } => {
                let (first, value) = self.variables(*kind, range, second.is_some(), *at)?;
                self.within(
                    var,
                    first.clone(),
                    second.as_deref().zip(value),
                    |checker| checker.comprehension(*kind, first, filter.as_deref(), body, *at),
                )
            }
            Expr::Bind {
                name, value, body, ..
            } => {
                let value = self.check(value)?;
                self.within(name, value, None, |checker| checker.check(body))
            }
        }
    }

    /// The type of the variable `name`, written at `at`; an unknown name with the nearest known one.
    fn variable(&self, name: &str, at: usize) -> Result<Type, Error> {
        self.lookup(name).ok_or_else(|| {
            if self.profile != Profile::Document && name == "md" {
                let own = match self.profile {
                    Profile::Function => "params",
                    _ => "own variables",
                };
                return Error::type_error(
                    at,
                    format!("{} reads only its {own}, not md", self.profile.reader()),
                );
            }
            let names = self
                .locals
                .iter()
                .map(|(n, _)| *n)
                .chain(self.scope.names());
            unknown(at, "name", name, names)
        })
    }

    /// What `check` gives with `name` bound to a value of type `ty`, and `second` too when there is one.
    fn within(
        &mut self,
        name: &'a str,
        ty: Type,
        second: Option<(&'a str, Type)>,
        check: impl FnOnce(&mut Self) -> Result<Type, Error>,
    ) -> Result<Type, Error> {
        let count = self.locals.len();
        self.locals.push((name, ty));
        self.locals.extend(second);
        let result = check(self);
        self.locals.truncate(count);
        result
    }

    /// The types of the variables of a macro over `range`: with one, a list's elements or a map's keys, or an
    /// optional's value for `optMap` and `optFlatMap`; with two (`two`), a list's index (`int`) and element, or a
    /// map's key and value.
    fn variables(
        &mut self,
        kind: Macro,
        range: &'a Expr,
        two: bool,
        at: usize,
    ) -> Result<(Type, Option<Type>), Error> {
        let range = self.check(range)?;
        if kind.on_optional() {
            return match range {
                Type::Optional(value) => Ok(((*value).clone(), None)),
                Type::Dyn => Ok((Type::Dyn, None)),
                other => Err(Error::type_error(
                    at,
                    format!("{}() needs an optional, not {other}", kind.name()),
                )),
            };
        }
        let (first, value) = match range {
            Type::List(element) if two => (Type::Int, (*element).clone()),
            Type::List(element) => ((*element).clone(), Type::Dyn),
            Type::Map(key, value) => ((*key).clone(), (*value).clone()),
            Type::Record(fields) => (Type::String, Type::joined(fields.values().cloned())),
            Type::Dyn => (Type::Dyn, Type::Dyn),
            other => {
                return Err(Error::type_error(
                    at,
                    format!("{}() needs a list or a map, not {other}", kind.name()),
                ));
            }
        };
        Ok((first, two.then_some(value)))
    }

    /// An operator's type, or an error at the start of the expression it makes.
    fn binary(&mut self, op: BinaryOp, left: &'a Expr, right: &'a Expr) -> Result<Type, Error> {
        let at = left.start();
        let (left, right) = (self.check(left)?, self.check(right)?);
        op.result_type(&left, &right).ok_or_else(|| {
            let hint = if op == BinaryOp::Remainder {
                int_hint(&[left.clone(), right.clone()])
            } else {
                ""
            };
            Error::type_error(
                at,
                format!(
                    "'{}' can't be applied to {left} and {right}{hint}",
                    op.name()
                ),
            )
        })
    }

    /// A literal's element, or a map entry's value: its type, or for an optional entry (`?x`), which must be an
    /// optional, its value's.
    fn entry(&mut self, expr: &'a Expr, optional: bool) -> Result<Type, Error> {
        let ty = self.check(expr)?;
        if !optional {
            return Ok(ty);
        }
        match ty {
            Type::Optional(value) => Ok(value.bound().clone()),
            Type::Dyn => Ok(Type::Dyn),
            other => Err(Error::type_error(
                expr.at(),
                format!("an optional entry needs an optional, not {other}"),
            )),
        }
    }

    /// A map literal: CEL's map keys are `int`, `uint`, `bool` and `string`.
    fn map(&mut self, entries: &'a [Entry]) -> Result<Type, Error> {
        let (mut keys, mut values) = (Vec::new(), Vec::new());
        for Entry {
            key,
            value,
            optional,
        } in entries
        {
            let key_type = self.check(key)?;
            if !matches!(
                key_type.cel(),
                Type::Int | Type::Uint | Type::Bool | Type::String | Type::Dyn
            ) {
                return Err(Error::type_error(
                    key.at(),
                    format!("a map key must be an int, uint, bool or string, not {key_type}"),
                ));
            }
            keys.push(key_type);
            values.push(self.entry(value, *optional)?);
        }
        Ok(Type::map(Type::joined(keys), Type::joined(values)))
    }

    fn lookup(&self, name: &str) -> Option<Type> {
        let local = self
            .locals
            .iter()
            .rev()
            .find(|(n, _)| *n == name)
            .map(|(_, t)| t);
        local.or_else(|| self.scope.get(name)).cloned()
    }

    /// Checks `check` with the fields in `guards` proven present.
    fn guarded_by<T>(
        &mut self,
        guards: Vec<Vec<&'a str>>,
        check: impl FnOnce(&mut Self) -> T,
    ) -> T {
        let count = guards.len();
        self.guarded.extend(guards);
        let result = check(self);
        self.guarded.truncate(self.guarded.len() - count);
        result
    }

    fn boolean(&mut self, side: &'a Expr, at: usize, operator: &str) -> Result<(), Error> {
        let side = self.check(side)?;
        if side.fits(&Type::Bool) {
            Ok(())
        } else {
            Err(Error::type_error(
                at,
                format!("'{operator}' takes bools, not {side}"),
            ))
        }
    }

    fn select(&self, expr: &Expr, operand: &Type, field: &str, at: usize) -> Result<Type, Error> {
        match operand {
            Type::Record(fields) => match fields.get(field) {
                Some(ty) => Ok(ty.clone()),
                None if path(expr).is_some_and(|path| self.guarded.contains(&path)) => {
                    Ok(Type::Dyn)
                }
                None => Err(unknown(
                    at,
                    "field",
                    field,
                    fields.keys().map(String::as_str),
                )),
            },
            Type::Map(key, value) if Type::String.fits(key) => Ok((**value).clone()),
            Type::Object(object) => object_field(object, field, at),
            Type::Dyn => Ok(Type::Dyn),
            other => Err(Error::type_error(at, format!("{other} has no fields"))),
        }
    }

    fn comprehension(
        &mut self,
        kind: Macro,
        element: Type,
        filter: Option<&'a Expr>,
        body: &'a Expr,
        at: usize,
    ) -> Result<Type, Error> {
        let predicate = |checker: &mut Self, expr: &'a Expr| -> Result<(), Error> {
            let ty = checker.check(expr)?;
            if ty.fits(&Type::Bool) {
                Ok(())
            } else {
                Err(Error::type_error(
                    at,
                    format!("{}() needs a bool expression, not {ty}", kind.name()),
                ))
            }
        };
        if let Some(filter) = filter {
            predicate(self, filter)?;
        }
        match kind {
            Macro::Map | Macro::TransformList => Ok(Type::list(self.check(body)?)),
            Macro::OptMap => Ok(Type::optional(self.check(body)?)),
            Macro::OptFlatMap => match self.check(body)? {
                optional @ (Type::Optional(_) | Type::Dyn) => Ok(optional),
                other => Err(Error::type_error(
                    at,
                    format!("optFlatMap() needs an optional expression, not {other}"),
                )),
            },
            Macro::Filter => {
                predicate(self, body)?;
                Ok(Type::list(element))
            }
            Macro::All | Macro::Exists | Macro::ExistsOne => {
                predicate(self, body)?;
                Ok(Type::Bool)
            }
            Macro::SortBy => match self.check(body)? {
                key if has_order(&key) => Ok(Type::list(element)),
                other => Err(Error::type_error(
                    at,
                    format!("sortBy() needs a key that has an order, not {other}"),
                )),
            },
            Macro::TransformMap => Ok(Type::map(element, self.check(body)?)),
            Macro::TransformMapEntry => match self.check(body)? {
                Type::Record(fields) => Ok(Type::map(
                    Type::String,
                    Type::joined(fields.values().cloned()),
                )),
                map @ (Type::Map(..) | Type::Dyn) => Ok(map),
                other => Err(Error::type_error(
                    at,
                    format!("transformMapEntry() needs a map expression, not {other}"),
                )),
            },
        }
    }

    fn call(
        &mut self,
        target: Option<&'a Expr>,
        name: &str,
        args: &'a [Expr],
        at: usize,
    ) -> Result<Type, Error> {
        if matches!(target, Some(Expr::Ident(namespace, _)) if namespace == "md") {
            return self.md_call(name, args, at);
        }
        if let Some(called) = self
            .functions
            .defined()
            .and_then(|defined| defined.called(target, name))
        {
            let function = called.map_err(|message| Error::type_error(at, message))?;
            let arg_types = args
                .iter()
                .map(|a| self.check(a))
                .collect::<Result<Vec<_>, _>>()?;
            return function.result_type(target.is_some(), &arg_types, at);
        }
        if let Some(namespace) = Namespace::of(target) {
            let arg_types = args
                .iter()
                .map(|a| self.check(a))
                .collect::<Result<Vec<_>, _>>()?;
            let result = namespace
                .type_of(name, &arg_types)
                .map_err(|message| Error::type_error(at, message))?;
            namespace.check_args(name, args)?;
            return Ok(result);
        }
        let receiver = target.map(|t| self.check(t)).transpose()?;
        let arg_types = args
            .iter()
            .map(|a| self.check(a))
            .collect::<Result<Vec<_>, _>>()?;
        if LEFT_OUT.contains(&name) {
            return Err(Error::type_error(
                at,
                format!("{name}() isn't in the CompMD CEL profile"),
            ));
        }
        if target.is_none()
            && <Function as library::Library>::from_name(name).is_none()
            && let Some(near) = self
                .functions
                .defined()
                .and_then(|defined| nearest(name, defined.own_names()))
        {
            return Err(Error::type_error(
                at,
                format!("unknown function '{name}'; did you mean '{near}'?"),
            ));
        }
        let result = library::type_of::<Function>(name, receiver.as_ref(), &arg_types)
            .map_err(|message| Error::type_error(at, message))?;
        // A timestamp's method without arguments is a getter in md.tz.
        if self.profile != Profile::Document
            && receiver.as_ref().map(Type::cel) == Some(&Type::Timestamp)
            && args.is_empty()
        {
            return Err(Error::type_error(
                at,
                format!(
                    "{} has no md.tz: name the time zone, an offset such as {name}(\"+00:00\")",
                    self.profile.reader()
                ),
            ));
        }
        patterns::check_pattern(name, args)?;
        Ok(result)
    }

    fn md_call(&mut self, name: &str, args: &'a [Expr], at: usize) -> Result<Type, Error> {
        if let Some(removed) = RemovedFunction::from_name(name) {
            return Err(Error::type_error(at, removed.message()));
        }
        let arg_types = args
            .iter()
            .map(|a| self.check(a))
            .collect::<Result<Vec<_>, _>>()?;
        let result = self
            .functions
            .result_type(name, &arg_types)
            .map_err(|message| Error::type_error(at, message))?;
        crate::md::check_locale(name, &arg_types, args)?;
        Ok(result)
    }
}

/// `ty`'s value's type when it is an optional, and whether it was one: a select or an index on an optional reads its
/// value, and stays optional.
fn unwrapped(ty: Type) -> (Type, bool) {
    match ty {
        // `optional.none()`'s value, of no type yet, is read as `dyn`.
        Type::Optional(value) => (value.cel().clone(), true),
        other => (other, false),
    }
}

/// The type of `expr`, a select or an index whose operand has type `operand` and gives `found`: optional when it is
/// `.?` or `[?…]`, or reads an optional (`on_optional`). `.?` and `[?…]` read a field a record of known fields lacks
/// as `dyn`, which is none when evaluated rather than an error; a host's object has no field it lacks.
fn read_type(
    expr: &Expr,
    found: Result<Type, Error>,
    operand: &Type,
    on_optional: bool,
) -> Result<Type, Error> {
    if !matches!(expr, Expr::OptSelect(..) | Expr::OptIndex(..)) {
        let found = found?;
        return Ok(if on_optional {
            Type::optional(found)
        } else {
            found
        });
    }
    match (found, operand) {
        (Err(_), Type::Record(_)) => Ok(Type::optional(Type::Dyn)),
        // An object's optional field is the field's own optional: `.?` doesn't nest it (spec §8.6).
        (Ok(optional @ Type::Optional(_)), Type::Object(_)) => Ok(optional),
        (found, _) => found.map(Type::optional),
    }
}

/// Whether values of type `ty` have an order, so `sortBy` can sort by them: CEL's comparable types, and `dyn`, whose
/// values are checked when sorted.
fn has_order(ty: &Type) -> bool {
    matches!(
        ty.cel(),
        Type::Int
            | Type::Uint
            | Type::Double
            | Type::String
            | Type::Bool
            | Type::Timestamp
            | Type::Duration
            | Type::Dyn
    )
}

fn int_hint(given: &[Type]) -> &'static str {
    if given.contains(&Type::Double) {
        INT_HINT
    } else {
        ""
    }
}

fn literal_type(literal: &Literal) -> Type {
    match literal {
        Literal::Int(_) => Type::Int,
        Literal::Uint(_) => Type::Uint,
        Literal::Double(_) => Type::Double,
        Literal::String(_) => Type::String,
        Literal::Bool(_) => Type::Bool,
        Literal::Null => Type::Null,
    }
}

fn index(operand: &Type, index_type: &Type, index: &Expr, at: usize) -> Result<Type, Error> {
    match operand {
        Type::List(element) if index_type.fits(&Type::Int) => Ok((**element).clone()),
        Type::List(_) => Err(Error::type_error(
            at,
            format!(
                "a list index must be an int, not {index_type}{}",
                int_hint(std::slice::from_ref(index_type))
            ),
        )),
        // Number keys match by value, so any number finds an `int` or `uint` key.
        Type::Map(key, value)
            if index_type.fits(key) || (key.is_numeric() && index_type.is_numeric()) =>
        {
            Ok((**value).clone())
        }
        Type::Record(fields) if index_type.fits(&Type::String) => match index {
            Expr::Literal(Literal::String(field), _) => fields
                .get(field)
                .cloned()
                .ok_or_else(|| unknown(at, "field", field, fields.keys().map(String::as_str))),
            _ => Ok(Type::Dyn),
        },
        Type::Dyn => Ok(Type::Dyn),
        other => Err(Error::type_error(
            at,
            format!("{other} can't be indexed with {index_type}"),
        )),
    }
}

/// The type a read of `object`'s field `field` gives, or an error at `at` naming the type and its nearest field: the
/// type says what fields there are, so an unknown one is a mistake, for `x.f`, `has(x.f)` and `x.?f` alike.
fn object_field(object: &ObjectRef, field: &str, at: usize) -> Result<Type, Error> {
    object.field(field).map(|(_, ty)| ty).ok_or_else(|| {
        let message = match nearest(field, object.field_names()) {
            Some(near) => format!("`{object}` has no field `{field}`; did you mean `{near}`?"),
            None => format!("`{object}` has no field `{field}`"),
        };
        Error::type_error(at, message)
    })
}

/// An unknown name, field or function, with the nearest known one when one is close enough.
fn unknown<'n>(
    at: usize,
    what: &str,
    name: &str,
    known: impl IntoIterator<Item = &'n str>,
) -> Error {
    match nearest(name, known) {
        Some(near) => Error::type_error(
            at,
            format!("unknown {what} '{name}'; did you mean '{near}'?"),
        ),
        None => Error::type_error(at, format!("unknown {what} '{name}'")),
    }
}

#[cfg(test)]
mod tests;
