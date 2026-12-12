//! The expression tree. Every node knows where it is, in code points from the start of the expression.

use super::ops::{BinaryOp, UnaryOp};
use crate::named::named;

/// Where a node is: the code point its errors are reported at (an operator, a call's name, a `[`, a `.`), 0-based.
pub(crate) type At = usize;

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Literal {
    Int(i64),
    Uint(u64),
    Double(f64),
    String(String),
    Bool(bool),
    Null,
}

named! {
    /// The comprehension macros of the profile: those on a list or a map, with one variable or two (CEL's
    /// two-variable comprehensions), the lists extension's `sortBy`, and those on an optional.
    pub(crate) enum Macro {
        All = "all",
        Exists = "exists",
        ExistsOne = "exists_one",
        Filter = "filter",
        Map = "map",
        SortBy = "sortBy",
        TransformList = "transformList",
        TransformMap = "transformMap",
        TransformMapEntry = "transformMapEntry",
        OptMap = "optMap",
        OptFlatMap = "optFlatMap",
    }
}

impl Macro {
    /// Whether it is called on an optional, `opt.optMap(x, e)`, rather than on a list or a map.
    pub(crate) fn on_optional(self) -> bool {
        matches!(self, Self::OptMap | Self::OptFlatMap)
    }

    /// Whether it takes two variables, an index or a key and a value, `l.all(i, v, …)`: always, or never.
    pub(crate) fn variables(self) -> MacroVariables {
        match self {
            Self::All | Self::Exists | Self::ExistsOne => MacroVariables::OneOrTwo,
            Self::TransformList | Self::TransformMap | Self::TransformMapEntry => {
                MacroVariables::Two
            }
            Self::Filter | Self::Map | Self::SortBy | Self::OptMap | Self::OptFlatMap => {
                MacroVariables::One
            }
        }
    }

    /// Whether it takes a filter before its expression, `l.map(x, filter, e)`: with one variable for `map`, with two
    /// for the transforms.
    pub(crate) fn takes_filter(self, two: bool) -> bool {
        match self {
            Self::Map => !two,
            Self::TransformList | Self::TransformMap | Self::TransformMapEntry => two,
            _ => false,
        }
    }
}

/// How many variables a comprehension macro names.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum MacroVariables {
    One,
    Two,
    /// One, or two (CEL's two-variable form).
    OneOrTwo,
}

/// The namespace of CEL's bindings extension: `cel.bind(name, value, expr)`.
pub(crate) const CEL: &str = "cel";

/// An element of a list literal: `x`, or `?x`, an optional left out when it is none (CEL's optional entries).
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Element {
    pub(crate) expr: Expr,
    pub(crate) optional: bool,
}

/// An entry of a map literal: `key: value`, or `?key: value`, whose optional value leaves the entry out when it is
/// none (CEL's optional entries).
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Entry {
    pub(crate) key: Expr,
    pub(crate) value: Expr,
    pub(crate) optional: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Expr {
    Literal(Literal, At),
    Ident(String, At),
    /// `operand.field`, at the field's name.
    Select(Box<Expr>, String, At),
    /// `operand[index]`, at the `[`.
    Index(Box<Expr>, Box<Expr>, At),
    /// `operand.?field`, an optional: the field when the map has it, none otherwise; at the field's name.
    OptSelect(Box<Expr>, String, At),
    /// `operand[?index]`, an optional: the element or the key's value when there is one, none otherwise; at the `[`.
    OptIndex(Box<Expr>, Box<Expr>, At),
    /// `!operand` or `-operand`, at the operator.
    Unary(UnaryOp, Box<Expr>, At),
    /// `left op right`, at the operator.
    Binary(BinaryOp, Box<Expr>, Box<Expr>, At),
    /// A function: `target.name(args)` or `name(args)`, at the name.
    Call {
        target: Option<Box<Expr>>,
        name: String,
        args: Vec<Expr>,
        at: At,
    },
    And(Box<Expr>, Box<Expr>, At),
    Or(Box<Expr>, Box<Expr>, At),
    Conditional(Box<Expr>, Box<Expr>, Box<Expr>, At),
    List(Vec<Element>, At),
    Map(Vec<Entry>, At),
    /// `has(operand.field)`, at `has`, with where the field's name is.
    Has(Box<Expr>, String, At, At),
    /// `range.macro(var, body)`, `range.map(var, filter, body)`, or with two variables `range.macro(var, second,
    /// body)` and `range.transformList(var, second, filter, body)`: `var` then names a list's index or a map's key,
    /// and `second` its element or value.
    Comprehension {
        kind: Macro,
        range: Box<Expr>,
        var: String,
        second: Option<String>,
        filter: Option<Box<Expr>>,
        body: Box<Expr>,
        at: At,
    },
    /// `cel.bind(name, value, body)`: `body` with `name` bound to `value`, evaluated once; at `bind`.
    Bind {
        name: String,
        value: Box<Expr>,
        body: Box<Expr>,
        at: At,
    },
}

impl Expr {
    pub(crate) fn at(&self) -> At {
        match self {
            Self::Literal(_, at)
            | Self::Ident(_, at)
            | Self::Select(_, _, at)
            | Self::Index(_, _, at)
            | Self::OptSelect(_, _, at)
            | Self::OptIndex(_, _, at)
            | Self::Unary(_, _, at)
            | Self::Binary(_, _, _, at)
            | Self::Call { at, .. }
            | Self::And(_, _, at)
            | Self::Or(_, _, at)
            | Self::Conditional(_, _, _, at)
            | Self::List(_, at)
            | Self::Map(_, at)
            | Self::Has(_, _, at, _)
            | Self::Comprehension { at, .. }
            | Self::Bind { at, .. } => *at,
        }
    }

    /// Where the expression's text starts: at its leftmost operand, for an operator, a field, an index or a method.
    pub(crate) fn start(&self) -> At {
        match self {
            Self::Select(operand, ..)
            | Self::Index(operand, ..)
            | Self::OptSelect(operand, ..)
            | Self::OptIndex(operand, ..)
            | Self::Binary(_, operand, ..)
            | Self::And(operand, ..)
            | Self::Or(operand, ..)
            | Self::Conditional(operand, ..)
            | Self::Call {
                target: Some(operand),
                ..
            } => operand.start(),
            _ => self.at(),
        }
    }

    /// The expressions it is made of, in the order they are written.
    pub(crate) fn children(&self) -> Vec<&Self> {
        match self {
            Self::Literal(..) | Self::Ident(..) => Vec::new(),
            Self::Select(operand, ..)
            | Self::OptSelect(operand, ..)
            | Self::Unary(_, operand, _)
            | Self::Has(operand, ..) => vec![operand],
            Self::Index(left, right, _)
            | Self::OptIndex(left, right, _)
            | Self::Binary(_, left, right, _)
            | Self::And(left, right, _)
            | Self::Or(left, right, _) => vec![left, right],
            Self::Conditional(condition, then, otherwise, _) => vec![condition, then, otherwise],
            Self::Call { target, args, .. } => {
                target.iter().map(AsRef::as_ref).chain(args).collect()
            }
            Self::List(items, _) => items.iter().map(|item| &item.expr).collect(),
            Self::Map(entries, _) => entries
                .iter()
                .flat_map(|entry| [&entry.key, &entry.value])
                .collect(),
            Self::Comprehension {
                range,
                filter,
                body,
                ..
            } => [range.as_ref()]
                .into_iter()
                .chain(filter.as_deref())
                .chain([body.as_ref()])
                .collect(),
            Self::Bind { value, body, .. } => vec![value, body],
        }
    }

    /// Whether this is `md.<name>(…)`, a function of the `md.` namespace rather than a method on the `md` variable.
    pub(crate) fn is_md_call(target: Option<&Self>, name: &str, names: &[&str]) -> bool {
        matches!(target, Some(Self::Ident(namespace, _)) if namespace == "md")
            && names.contains(&name)
    }
}

#[cfg(test)]
mod tests {
    use super::Expr;
    use crate::cel::parser::parse_expr;

    /// The nodes of `expr`: itself and those it is made of, all the way down.
    fn nodes(expr: &Expr) -> usize {
        1 + expr.children().into_iter().map(nodes).sum::<usize>()
    }

    #[test]
    fn an_expression_is_made_of_its_children() {
        for (source, count) in [
            ("a", 1),
            ("a.b", 2),
            ("a.?b", 2),
            ("a[0]", 3),
            ("a[?0]", 3),
            ("-a", 2),
            ("a + 1", 3),
            ("a && b || c", 5),
            ("a ? b : c", 4),
            ("f(a, b)", 3),
            ("a.f(b)", 3),
            ("[a, ?b]", 3),
            ("{a: b}", 3),
            ("has(a.b)", 2),
            ("l.map(x, x > 0, x)", 6),
            ("cel.bind(x, 1, x)", 3),
        ] {
            let expr = parse_expr(source).expect("an expression");
            assert_eq!(nodes(&expr), count, "{source}");
        }
    }
}
