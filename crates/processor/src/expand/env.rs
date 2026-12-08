//! What a piece of a document sees while it is expanded: the names validating knows there, their values, a
//! definition's slots and breakpoint values, how its headings are leveled, and the origin of what it makes.

use super::Expander;
use crate::cel::{Program, Type, Value, Values};
use crate::context::key;
use crate::expanded::Origin;
use crate::resolve::DocumentId;
use crate::tree::{Node, ParamValue, Slot, StringPart};
use crate::validate::scope::Scope;
use std::collections::HashMap;
use std::rc::Rc;

/// What a piece of a document sees.
#[derive(Clone)]
pub(super) struct Env<'r> {
    /// The document it is written in.
    pub(super) document: DocumentId,
    /// The names it knows, as validating checked them.
    pub(super) scope: Scope<'r>,
    /// The values of its variables: `md`, a definition's params, `as` names.
    pub(super) values: Values,
    /// In a `compmd` definition's body: the invocation's slots.
    pub(super) slots: Option<Rc<Slots<'r>>>,
    /// In a body whose params have breakpoint values: the variables at `sm`, `md` and `lg` (spec §9.3).
    pub(super) breakpoints: Option<Rc<[Values; 3]>>,
    /// In a body with relative headings: the depth of the heading the invocation is under (spec §7.2).
    pub(super) shift: Option<u8>,
    /// In a body: the range of the invocation in the processed document that led to it, every node's origin.
    pub(super) origin: Option<Origin>,
    /// The names whose values came from a caller, each with the document whose relative paths its value follows
    /// (spec §8.6): a body's params its caller gave, and `each` names over one of them.
    pub(super) bases: Rc<HashMap<String, DocumentId>>,
}

/// The slots of a `compmd` component's invocation, expanded where its body places them.
pub(super) struct Slots<'r> {
    /// The default slot's content, in parts: its own, then that of each named slot the signature doesn't declare.
    pub(super) default: Vec<&'r [Node]>,
    /// The named slots.
    pub(super) named: &'r [Slot],
    /// What `md.fallback` places (spec §7.2).
    pub(super) fallback: FallbackContent<'r>,
    /// The caller's environment, which slot content is expanded in.
    pub(super) env: Env<'r>,
    /// The template slots: each one's elements and the name each is bound to (spec §7.5).
    pub(super) templates: Vec<Template>,
}

/// What `md.fallback` places in a definition's body (spec §7.2).
pub(super) enum FallbackContent<'r> {
    /// A leaf's or an inline invocation's fallback, expanded in the caller's environment; empty for a container.
    Written(&'r [Node]),
    /// A rendered code block's `alt`, its interpolations filled in, else its code (spec §7.7).
    Text(String),
}

/// A template slot of an invocation.
pub(super) struct Template {
    pub(super) slot: String,
    pub(super) items: Rc<Vec<Value>>,
    pub(super) name: String,
}

impl<'r> Env<'r> {
    /// The body of the document `id`.
    pub(super) fn document(expander: &Expander<'r>, id: DocumentId) -> Self {
        Self {
            document: id,
            scope: expander.scope(id),
            values: expander.values(id),
            slots: None,
            breakpoints: None,
            shift: None,
            origin: None,
            bases: Rc::default(),
        }
    }

    /// The document a value read from `name` (a variable, or a path's first name) resolves its relative paths
    /// against: the caller's that gave it, or this one's.
    pub(super) fn base_of_name(&self, name: &str) -> DocumentId {
        let root = name.split(['.', '[']).next().unwrap_or(name);
        self.bases.get(root).copied().unwrap_or(self.document)
    }

    /// The document a param's value resolves its relative paths against (spec §8.6): the base of the first name it
    /// reads that came from a caller, when it starts with an interpolation or is an expression; this one's otherwise.
    pub(super) fn base_of(&self, value: &ParamValue) -> DocumentId {
        match value {
            ParamValue::String(parts) => match parts.first() {
                Some(StringPart::Interpolation(interpolation)) => {
                    self.base_of_name(&interpolation.path)
                }
                _ => self.document,
            },
            ParamValue::Expr(source) => Program::parse(source)
                .map(|program| program.variables())
                .unwrap_or_default()
                .iter()
                .find(|name| self.bases.contains_key(*name))
                .map_or(self.document, |name| self.base_of_name(name)),
            _ => self.document,
        }
    }

    /// This environment with `name`'s value resolving its relative paths against the document `base`.
    pub(super) fn based(mut self, name: &str, base: DocumentId) -> Self {
        Rc::make_mut(&mut self.bases).insert(name.to_string(), base);
        self
    }

    /// The current value of the input `name`: `null` where inputs aren't seen.
    pub(super) fn input(&self, name: &str) -> Value {
        let Some(Value::Map(md)) = self.values.get("md") else {
            return Value::Null;
        };
        match md.get(&key("input")) {
            Some(Value::Map(inputs)) => inputs.get(&key(name)).cloned().unwrap_or(Value::Null),
            _ => Value::Null,
        }
    }

    /// This environment inside a template: `name` bound to element `index` of `items`, and `md.loop` (spec §8.3).
    pub(super) fn iteration(&self, name: &str, items: &[Value], index: usize) -> Self {
        let count = items.len();
        let int = |n: usize| Value::Int(i64::try_from(n).unwrap_or(i64::MAX));
        let looped = Value::Map(Rc::new(
            [
                (key("index"), int(index)),
                (key("number"), int(index + 1)),
                (key("count"), int(count)),
                (key("first"), Value::Bool(index == 0)),
                (key("last"), Value::Bool(index + 1 == count)),
            ]
            .into_iter()
            .collect(),
        ));
        let mut inner = self.clone();
        inner.scope = self.scope.template(name, Type::Dyn);
        inner.values = with_loop(&self.values, &looped).with(name, items[index].clone());
        inner.breakpoints = self.breakpoints.as_ref().map(|values| {
            Rc::new(
                values
                    .as_ref()
                    .clone()
                    .map(|values| with_loop(&values, &looped).with(name, items[index].clone())),
            )
        });
        inner
    }
}

/// `values` with `md.loop` set to `looped`.
fn with_loop(values: &Values, looped: &Value) -> Values {
    with_md(values, "loop", looped.clone())
}

/// `values` with the field `field` of `md` set to `value`.
pub(super) fn with_md(values: &Values, field: &str, value: Value) -> Values {
    let md = match values.get("md") {
        Some(Value::Map(fields)) => {
            let mut fields = fields.as_ref().clone();
            fields.insert(key(field), value);
            Value::Map(Rc::new(fields))
        }
        _ => Value::Null,
    };
    values.clone().with("md", md)
}

#[cfg(test)]
mod tests;
