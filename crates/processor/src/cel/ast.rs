//! The expression tree. Every node knows where it is, in code points from the start of the expression.

use super::ops::{BinaryOp, UnaryOp};
use crate::named::named;

/// Where a node is: the code point its errors are reported at (an operator, a call's name, a `[`, a `.`), 0-based.
pub(crate) type At = usize;

/// The namespace of CEL's optional functions: `optional.of(v)`, `optional.none()`.
pub(crate) const OPTIONAL: &str = "optional";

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
    /// The comprehension macros of the profile: those on a list or a map, and those on an optional.
    pub(crate) enum Macro {
        All = "all",
        Exists = "exists",
        ExistsOne = "exists_one",
        Filter = "filter",
        Map = "map",
        OptMap = "optMap",
        OptFlatMap = "optFlatMap",
    }
}

impl Macro {
    /// Whether it is called on an optional, `opt.optMap(x, e)`, rather than on a list or a map.
    pub(crate) fn on_optional(self) -> bool {
        matches!(self, Self::OptMap | Self::OptFlatMap)
    }
}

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
    /// `range.macro(var, body)`, or `range.map(var, filter, body)`.
    Comprehension {
        kind: Macro,
        range: Box<Expr>,
        var: String,
        filter: Option<Box<Expr>>,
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
            | Self::Comprehension { at, .. } => *at,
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

    /// Whether this is `optional.<name>(…)`, a function of the `optional.` namespace, unless a variable is named
    /// `optional`, which the caller checks.
    pub(crate) fn is_optional_call(target: Option<&Self>) -> bool {
        matches!(target, Some(Self::Ident(namespace, _)) if namespace == OPTIONAL)
    }

    /// Whether this is `md.<name>(…)`, a function of the `md.` namespace rather than a method on the `md` variable.
    pub(crate) fn is_md_call(target: Option<&Self>, name: &str, names: &[&str]) -> bool {
        matches!(target, Some(Self::Ident(namespace, _)) if namespace == "md")
            && names.contains(&name)
    }
}
