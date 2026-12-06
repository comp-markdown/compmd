//! The evaluator: CEL's semantics for the profile, with errors at their node's column and a work budget.

use super::ast::{Entry, Expr, Macro};
use super::functions::Function;
use super::library;
use super::lists;
use super::namespaces::Namespace;
use super::object_reader::FieldRead;
use super::object_value::Object;
use super::value::{Key, Value};
use super::{Error, FunctionScope, Functions, Values};
use indexmap::IndexMap;
use std::rc::Rc;

/// The steps an evaluation may take: one for each node evaluated, one for each character of a string literal, one for
/// each character or element of a string or list it builds, spent before building it where it can be far larger than
/// what it is built of, and one for each pair of values `==`, `!=` and `in` compare. A document's expressions take far
/// fewer (a filter takes about six steps a record), and a runaway one is stopped before it allocates much.
pub const BUDGET: u64 = 100_000;

/// Evaluates `expr` within `budget` steps, calling the document's functions `functions` has.
pub(crate) fn evaluate(
    expr: &Expr,
    values: &Values,
    functions: &dyn Functions,
    budget: u64,
) -> Result<Value, Error> {
    Evaluator {
        values,
        functions,
        defined: functions.defined(),
        locals: Vec::new(),
        budget,
    }
    .eval(expr)
}

/// Evaluates `expr`, a function's body, within `budget` steps, calling the functions of `calls`: its value, and the
/// steps left.
pub(super) fn evaluate_calling(
    expr: &Expr,
    values: &Values,
    functions: &dyn Functions,
    calls: &FunctionScope,
    budget: u64,
) -> (Result<Value, Error>, u64) {
    let mut evaluator = Evaluator {
        values,
        functions,
        defined: Some(calls),
        locals: Vec::new(),
        budget,
    };
    let value = evaluator.eval(expr);
    (value, evaluator.budget)
}

struct Evaluator<'a> {
    values: &'a Values,
    functions: &'a dyn Functions,
    /// The document's functions an expression calls besides the profile's.
    defined: Option<&'a FunctionScope>,
    /// Comprehension variables, innermost last.
    locals: Vec<(&'a str, Value)>,
    budget: u64,
}

impl<'a> Evaluator<'a> {
    fn spend(&mut self, at: usize, steps: usize) -> Result<(), Error> {
        let steps = u64::try_from(steps).unwrap_or(u64::MAX);
        let Some(rest) = self.budget.checked_sub(steps) else {
            self.budget = 0;
            return Err(Error::Budget { at });
        };
        self.budget = rest;
        Ok(())
    }

    /// Spends a step for each character or element of a string or list that was built.
    fn built(&mut self, at: usize, value: Value) -> Result<Value, Error> {
        match &value {
            Value::String(s) => self.spend(at, s.chars().count())?,
            Value::List(items) => self.spend(at, items.len())?,
            _ => {}
        }
        Ok(value)
    }

    /// The value `build` gives: spent for before it is built when its `size` is known, and once built otherwise.
    fn built_by(
        &mut self,
        at: usize,
        size: Option<usize>,
        build: impl FnOnce() -> Result<Value, String>,
    ) -> Result<Value, Error> {
        if let Some(size) = size {
            self.spend(at, size)?;
        }
        let value = build().map_err(|message| Error::evaluation(at, message))?;
        match size {
            Some(_) => Ok(value),
            None => self.built(at, value),
        }
    }

    fn eval(&mut self, expr: &'a Expr) -> Result<Value, Error> {
        self.spend(expr.at(), 1)?;
        match expr {
            Expr::Literal(literal, at) => self.built(*at, Value::from(literal)),
            Expr::Ident(name, at) => self
                .lookup(name)
                .ok_or_else(|| Error::evaluation(*at, format!("unknown name '{name}'"))),
            Expr::Select(operand, field, at) => {
                let operand = self.eval(operand)?;
                within(&operand, |value| match value {
                    Value::Object(object) => self.object_field(object, field, *at),
                    value => select(value, field, *at)?
                        .ok_or_else(|| Error::evaluation(*at, format!("no field '{field}'"))),
                })
            }
            Expr::Index(operand, index, at) => {
                let (operand, index) = (self.eval(operand)?, self.eval(index)?);
                within(&operand, |value| self::index(value, &index, *at))
            }
            Expr::OptSelect(operand, field, at) => self.optional_field(operand, field, *at),
            Expr::OptIndex(operand, index, at) => self.optional_element(operand, index, *at),
            Expr::Unary(op, operand, at) => {
                let operand = self.eval(operand)?;
                op.apply(&operand)
                    .map_err(|message| Error::evaluation(*at, message))
            }
            Expr::Binary(op, left, right, at) => {
                let (left, right) = (self.eval(left)?, self.eval(right)?);
                if let Some(size) = op.result_size(&left, &right) {
                    self.spend(*at, size)?;
                }
                let mut visited = 0;
                let value = op
                    .apply(&left, &right, &mut visited)
                    .map_err(|message| Error::evaluation(*at, message))?;
                self.spend(*at, visited)?;
                Ok(value)
            }
            Expr::Call {
                target,
                name,
                args,
                at,
            } => self.call(target.as_deref(), name, args, *at),
            Expr::And(left, right, at) => self.logic(left, right, false, *at),
            Expr::Or(left, right, at) => self.logic(left, right, true, *at),
            Expr::Conditional(condition, then, otherwise, at) => {
                if self.boolean(condition, *at)? {
                    self.eval(then)
                } else {
                    self.eval(otherwise)
                }
            }
            Expr::List(items, at) => {
                let mut values = Vec::with_capacity(items.len());
                for item in items {
                    if let Some(value) = self.entry(&item.expr, item.optional)? {
                        values.push(value);
                    }
                }
                self.built(*at, Value::list(values))
            }
            Expr::Map(entries, _) => self.map(entries),
            Expr::Has(operand, field, at, field_at) => self.has(operand, field, *at, *field_at),
            Expr::Comprehension {
                kind,
                range,
                var,
                second,
                filter,
                body,
                at,
            } => self.comprehension(&Comprehension {
                kind: *kind,
                range,
                var,
                second: second.as_deref(),
                filter: filter.as_deref(),
                body,
                at: *at,
            }),
            Expr::Bind {
                name, value, body, ..
            } => self.bind(name, value, body),
        }
    }

    /// A map literal's map; an error for a key a map can't have, or has twice.
    fn map(&mut self, entries: &'a [Entry]) -> Result<Value, Error> {
        let mut map = IndexMap::new();
        for entry in entries {
            let key_value = self.eval(&entry.key)?;
            let Some(map_key) = Key::of(&key_value) else {
                return Err(Error::evaluation(
                    entry.key.at(),
                    format!("a map key can't be a {}", key_value.kind()),
                ));
            };
            let Some(value) = self.entry(&entry.value, entry.optional)? else {
                continue;
            };
            if map.insert(map_key, value).is_some() {
                return Err(Error::evaluation(entry.key.at(), "the same key twice"));
            }
        }
        Ok(Value::Map(Rc::new(map)))
    }

    /// `cel.bind(name, value, body)`: the body, with `name` bound to the value, evaluated once.
    fn bind(&mut self, name: &'a str, value: &'a Expr, body: &'a Expr) -> Result<Value, Error> {
        let value = self.eval(value)?;
        self.locals.push((name, value));
        let result = self.eval(body);
        self.locals.pop();
        result
    }

    /// `operand.?field`: the field as an optional, none when the map has no such field.
    fn optional_field(
        &mut self,
        operand: &'a Expr,
        field: &str,
        at: usize,
    ) -> Result<Value, Error> {
        let operand = self.eval(operand)?;
        let object = match &operand {
            Value::Object(object) => Some(object),
            Value::Optional(Some(value)) => match &**value {
                Value::Object(object) => Some(object),
                _ => None,
            },
            _ => None,
        };
        match object {
            Some(object) => self.optional_object_field(&Rc::clone(object), field, at),
            None => found(&operand, |value| select(value, field, at)),
        }
    }

    /// `has(operand.field)`: whether a map has the key, or a host's record a value for the field (at `field_at` when
    /// the host couldn't read it).
    fn has(
        &mut self,
        operand: &'a Expr,
        field: &str,
        at: usize,
        field_at: usize,
    ) -> Result<Value, Error> {
        match self.eval(operand)? {
            Value::Map(entries) => Ok(Value::Bool(
                entries.contains_key(&Key::String(Rc::from(field))),
            )),
            Value::Object(object) => {
                let read = object.reader().has(&object, field);
                self.answer(read, field_at)
            }
            other => Err(Error::evaluation(
                at,
                format!("has() needs a map, not {}", other.kind()),
            )),
        }
    }

    /// `object.?field`: the field when the record has a value for it, none otherwise; an optional field's own
    /// optional, not nested (spec §8.6).
    fn optional_object_field(
        &mut self,
        object: &Rc<Object>,
        field: &str,
        at: usize,
    ) -> Result<Value, Error> {
        let has = object.reader().has(object, field);
        let set = matches!(self.answer(has, at)?, Value::Bool(true));
        let value = self.object_field(object, field, at)?;
        Ok(match value {
            Value::Optional(_) => value,
            value if set => Value::optional(Some(value)),
            _ => Value::optional(None),
        })
    }

    /// `object.field`, read through its reader, the budget spent for what the host gave when this read asked it.
    fn object_field(
        &mut self,
        object: &Rc<Object>,
        field: &str,
        at: usize,
    ) -> Result<Value, Error> {
        let read = object.reader().field(object, field);
        self.answer(read, at)
    }

    /// A read's value, or its error at `at`, with the budget spent for what the host gave.
    fn answer(&mut self, read: FieldRead, at: usize) -> Result<Value, Error> {
        self.spend(at, read.asked)?;
        read.value.map_err(|message| Error::evaluation(at, message))
    }

    /// `operand[?index]`: the element or the key's value as an optional, none when there is none.
    fn optional_element(
        &mut self,
        operand: &'a Expr,
        index: &'a Expr,
        at: usize,
    ) -> Result<Value, Error> {
        let (operand, index) = (self.eval(operand)?, self.eval(index)?);
        found(&operand, |value| match self::index(value, &index, at) {
            Ok(value) => Ok(Some(value)),
            Err(_) if matches!(value, Value::Map(_)) => Ok(None),
            Err(_) if matches!((value, &index), (Value::List(_), Value::Int(_))) => Ok(None),
            Err(error) => Err(error),
        })
    }

    fn lookup(&self, name: &str) -> Option<Value> {
        let local = self
            .locals
            .iter()
            .rev()
            .find(|(n, _)| *n == name)
            .map(|(_, v)| v);
        local.or_else(|| self.values.get(name)).cloned()
    }

    /// A literal's element, or a map entry's value: `expr`'s value, or for an `optional` one (`?x`), the optional's
    /// value, `None` when it is none and the entry is left out.
    fn entry(&mut self, expr: &'a Expr, optional: bool) -> Result<Option<Value>, Error> {
        let value = self.eval(expr)?;
        if !optional {
            return Ok(Some(value));
        }
        match value {
            Value::Optional(inner) => Ok(inner.map(|inner| (*inner).clone())),
            other => Err(Error::evaluation(
                expr.at(),
                format!("an optional entry needs an optional, not {}", other.kind()),
            )),
        }
    }

    fn boolean(&mut self, expr: &'a Expr, at: usize) -> Result<bool, Error> {
        match self.eval(expr)? {
            Value::Bool(b) => Ok(b),
            other => Err(Error::evaluation(
                at,
                format!("expected a bool, not {}", other.kind()),
            )),
        }
    }

    /// `&&` (`decisive` false) and `||` (true): either side alone can decide, so an error on one side is absorbed
    /// when the other decides, as in CEL.
    fn logic(
        &mut self,
        left: &'a Expr,
        right: &'a Expr,
        decisive: bool,
        at: usize,
    ) -> Result<Value, Error> {
        let left = self.boolean(left, at);
        if left == Ok(decisive) {
            return Ok(Value::Bool(decisive));
        }
        match (left, self.boolean(right, at)) {
            (_, Ok(b)) if b == decisive => Ok(Value::Bool(decisive)),
            (Err(error), _) | (_, Err(error)) => Err(error),
            _ => Ok(Value::Bool(!decisive)),
        }
    }

    fn comprehension(&mut self, comprehension: &Comprehension<'a>) -> Result<Value, Error> {
        let Comprehension {
            kind,
            range,
            var,
            second,
            filter,
            body,
            at,
        } = *comprehension;
        let range = self.eval(range)?;
        if kind.on_optional() {
            return self.on_optional(kind, &range, var, body, at);
        }
        let (pairs, of_list) = ranged_pairs(kind, range, at)?;
        let mut accumulator = Accumulator::default();
        let mut error = None;
        for (first, value) in pairs {
            let element = if second.is_none() && of_list {
                value.clone()
            } else {
                first.to_value()
            };
            let count = self.locals.len();
            self.locals.push((var, element.clone()));
            if let Some(second) = second {
                self.locals.push((second, value));
            }
            let outcome = self.iteration(kind, filter, body, at);
            self.locals.truncate(count);
            match (kind, outcome) {
                (Macro::Map | Macro::TransformList, Ok(Some(value))) => {
                    accumulator.list.push(value);
                }
                (Macro::Filter, Ok(Some(Value::Bool(true)))) => accumulator.list.push(element),
                (Macro::SortBy, Ok(Some(key))) => {
                    accumulator.list.push(element);
                    accumulator.keys.push(key);
                }
                (Macro::TransformMap, Ok(Some(value))) => {
                    accumulator.map.insert(first, value);
                }
                (Macro::TransformMapEntry, Ok(Some(entry))) => {
                    accumulator.insert_entry(&entry, at)?;
                }
                (Macro::All, Ok(Some(Value::Bool(false)))) => return Ok(Value::Bool(false)),
                (Macro::Exists, Ok(Some(Value::Bool(true)))) => return Ok(Value::Bool(true)),
                (Macro::ExistsOne, Ok(Some(Value::Bool(true)))) => accumulator.count += 1,
                // `all` and `exists` absorb an error when another element decides, as `&&` and `||` do.
                (Macro::All | Macro::Exists, Err(e)) => {
                    error.get_or_insert(e);
                }
                (_, Err(e)) => return Err(e),
                _ => {}
            }
        }
        if let Some(error) = error {
            return Err(error);
        }
        match kind {
            Macro::All => Ok(Value::Bool(true)),
            Macro::Exists => Ok(Value::Bool(false)),
            Macro::ExistsOne => Ok(Value::Bool(accumulator.count == 1)),
            Macro::SortBy => {
                self.spend(at, accumulator.list.len())?;
                let sorted = lists::sorted_by_keys(&accumulator.list, &accumulator.keys)
                    .map_err(|message| Error::evaluation(at, message))?;
                self.built(at, Value::list(sorted))
            }
            Macro::TransformMap | Macro::TransformMapEntry => {
                self.spend(at, accumulator.map.len())?;
                Ok(Value::Map(Rc::new(accumulator.map)))
            }
            // `optMap` and `optFlatMap` were answered by `on_optional`.
            Macro::Filter
            | Macro::Map
            | Macro::TransformList
            | Macro::OptMap
            | Macro::OptFlatMap => self.built(at, Value::list(accumulator.list)),
        }
    }

    /// `optMap` and `optFlatMap`: none stays none; a value is named `var` for the body, whose value is made optional
    /// (`optMap`) or must be one (`optFlatMap`).
    fn on_optional(
        &mut self,
        kind: Macro,
        range: &Value,
        var: &'a str,
        body: &'a Expr,
        at: usize,
    ) -> Result<Value, Error> {
        let value = match range {
            Value::Optional(None) => return Ok(Value::optional(None)),
            Value::Optional(Some(value)) => (**value).clone(),
            other => {
                return Err(Error::evaluation(
                    at,
                    format!("{}() needs an optional, not {}", kind.name(), other.kind()),
                ));
            }
        };
        self.locals.push((var, value));
        let result = self.eval(body);
        self.locals.pop();
        match (kind, result?) {
            (Macro::OptMap, value) => Ok(Value::optional(Some(value))),
            (_, optional @ Value::Optional(_)) => Ok(optional),
            (_, other) => Err(Error::evaluation(
                at,
                format!(
                    "optFlatMap() needs an optional expression, not {}",
                    other.kind()
                ),
            )),
        }
    }

    /// One element: the body's value, or `None` when `map`'s filter leaves the element out.
    fn iteration(
        &mut self,
        kind: Macro,
        filter: Option<&'a Expr>,
        body: &'a Expr,
        at: usize,
    ) -> Result<Option<Value>, Error> {
        if let Some(filter) = filter
            && !self.boolean(filter, at)?
        {
            return Ok(None);
        }
        match kind {
            Macro::All | Macro::Exists | Macro::ExistsOne | Macro::Filter => {
                self.boolean(body, at).map(|b| Some(Value::Bool(b)))
            }
            _ => self.eval(body).map(Some),
        }
    }

    fn call(
        &mut self,
        target: Option<&'a Expr>,
        name: &'a str,
        args: &'a [Expr],
        at: usize,
    ) -> Result<Value, Error> {
        if let Some(called) = self
            .defined
            .and_then(|defined| defined.called(target, name))
        {
            let function = called.map_err(|message| Error::evaluation(at, message))?;
            let args = args
                .iter()
                .map(|a| self.eval(a))
                .collect::<Result<Vec<_>, _>>()?;
            return function.call(args, &mut self.budget, at);
        }
        let md = Expr::is_md_call(target, name, self.functions.names());
        let namespace = Namespace::of(target);
        let receiver = if md || namespace.is_some() {
            None
        } else {
            target.map(|t| self.eval(t)).transpose()?
        };
        let args = args
            .iter()
            .map(|a| self.eval(a))
            .collect::<Result<Vec<_>, _>>()?;
        let functions = self.functions;
        if md {
            let size = functions.result_size(name, &args);
            return self.built_by(at, size, || functions.call(name, &args));
        }
        if let Some(namespace) = namespace {
            let overload = namespace
                .select(name, &args)
                .map_err(|message| Error::evaluation(at, message))?;
            return self.built_by(at, overload.result_size(&args), || {
                (overload.call)(functions, &args)
            });
        }
        // One of the profile's functions from CEL, by the overload its arguments' values select.
        let overload = library::select::<Function>(name, receiver.as_ref(), &args)
            .map_err(|message| Error::evaluation(at, message))?;
        let all: Vec<Value> = receiver.into_iter().chain(args).collect();
        self.built_by(at, overload.result_size(&all), || {
            (overload.call)(functions, &all)
        })
    }
}

/// What a comprehension `kind` at `at` ranges over: each element's index or key, and its element or value; and whether
/// `range` is a list. An error for anything else.
fn ranged_pairs(kind: Macro, range: Value, at: usize) -> Result<(Vec<(Key, Value)>, bool), Error> {
    match range {
        Value::List(items) => Ok((
            items
                .iter()
                .enumerate()
                .map(|(i, item)| (Key::Int(i64::try_from(i).unwrap_or(i64::MAX)), item.clone()))
                .collect(),
            true,
        )),
        Value::Map(entries) => Ok((
            entries
                .iter()
                .map(|(key, value)| (key.clone(), value.clone()))
                .collect(),
            false,
        )),
        other => Err(Error::evaluation(
            at,
            format!(
                "{}() needs a list or a map, not {}",
                kind.name(),
                other.kind()
            ),
        )),
    }
}

/// A comprehension's parts: `range.kind(var, second, filter, body)`, at the macro's name.
#[derive(Clone, Copy)]
struct Comprehension<'a> {
    kind: Macro,
    range: &'a Expr,
    var: &'a str,
    second: Option<&'a str>,
    filter: Option<&'a Expr>,
    body: &'a Expr,
    at: usize,
}

/// What a comprehension's iterations have given so far, as its kind keeps them: the list it builds (and a `sortBy`'s elements),
/// the keys a `sortBy` sorts by, the map a transform builds, and how many elements an `exists_one` found.
#[derive(Default)]
struct Accumulator {
    list: Vec<Value>,
    keys: Vec<Value>,
    map: IndexMap<Key, Value>,
    count: usize,
}

impl Accumulator {
    /// Each entry of the map `entry` in the map built, an error at `at` for a key it has already.
    fn insert_entry(&mut self, entry: &Value, at: usize) -> Result<(), Error> {
        let Value::Map(entries) = entry else {
            return Err(Error::evaluation(
                at,
                format!("transformMapEntry() needs a map, not {}", entry.kind()),
            ));
        };
        for (key, value) in entries.iter() {
            if self.map.insert(key.clone(), value.clone()).is_some() {
                return Err(Error::evaluation(
                    at,
                    format!(
                        "transformMapEntry() gives the key {} twice",
                        key.to_value().to_json()
                    ),
                ));
            }
        }
        Ok(())
    }
}

/// `read` of `operand`, or of its value when it is an optional, which the result then is too: none stays none.
fn within(
    operand: &Value,
    read: impl FnOnce(&Value) -> Result<Value, Error>,
) -> Result<Value, Error> {
    match operand {
        Value::Optional(None) => Ok(Value::optional(None)),
        Value::Optional(Some(value)) => Ok(Value::optional(Some(read(value)?))),
        value => read(value),
    }
}

/// What `find` finds in `operand`, or in its value when it is an optional, as an optional: none when it finds
/// nothing.
fn found(
    operand: &Value,
    find: impl FnOnce(&Value) -> Result<Option<Value>, Error>,
) -> Result<Value, Error> {
    match operand {
        Value::Optional(None) => Ok(Value::optional(None)),
        Value::Optional(Some(value)) => find(value).map(Value::optional),
        value => find(value).map(Value::optional),
    }
}

/// The field `field` of the map `operand`, `None` when it has none.
fn select(operand: &Value, field: &str, at: usize) -> Result<Option<Value>, Error> {
    match operand {
        Value::Map(entries) => Ok(entries.get(&Key::String(Rc::from(field))).cloned()),
        other => Err(Error::evaluation(
            at,
            format!("{} has no fields", other.kind()),
        )),
    }
}

fn index(operand: &Value, index: &Value, at: usize) -> Result<Value, Error> {
    match (operand, index) {
        (Value::List(items), Value::Int(i)) => usize::try_from(*i)
            .ok()
            .and_then(|i| items.get(i))
            .cloned()
            .ok_or_else(|| {
                Error::evaluation(
                    at,
                    format!("index {i} is out of range for a list of {}", items.len()),
                )
            }),
        (Value::List(_), other) => Err(Error::evaluation(
            at,
            format!("a list index must be an int, not {}", other.kind()),
        )),
        (Value::Map(entries), key) => Key::to_find(key)
            .and_then(|k| entries.get(&k))
            .cloned()
            .ok_or_else(|| Error::evaluation(at, format!("no key {}", key.to_json()))),
        (other, _) => Err(Error::evaluation(
            at,
            format!("{} can't be indexed", other.kind()),
        )),
    }
}
