//! The paths an expression reads under a root (`md.doc`), as deep as they are written, through comprehension variables
//! and `filter` too ([read paths](../../../../docs/read-paths.md)): for a host that renames the fields an expression
//! reads, reads only what it reads, or types records only along it.

use super::ast::{At, Expr, Literal, Macro};
use super::lexer;
use std::ops::Range;

/// A path an expression reads under a root: its segments, from the root down, as written.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct ReadPath {
    /// Each step from the root; none when the root itself is read whole.
    pub segments: Vec<Segment>,
}

/// One step of a [`ReadPath`].
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum Segment {
    /// A field, by its name: `.title`, `.?title`, `has(x.title)`, or a string literal index, `["title"]`.
    Field {
        /// The field's name.
        name: String,
        /// Where it is written, in code points from the start of the expression: the name after the dot, or the
        /// whole literal, its prefix and quotes with it.
        range: Range<usize>,
        /// Whether it is written after a dot or as an index.
        by: FieldBy,
    },
    /// An index that isn't a string literal, a number (`[0]`) or computed (`[i]`): a list's element, or a map's value.
    Index {
        /// Where the `[` is.
        at: usize,
    },
    /// What a comprehension binds its variable to: a list's elements, or a map's keys. Also an element of a
    /// `filter`'s result, which is one of its range's, whatever its index.
    Each {
        /// Where the macro's name is, or the `[` of an index of a `filter`'s result.
        at: usize,
    },
}

/// How a [`Segment::Field`] is written.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum FieldBy {
    /// After a dot: `.title`, `.?title`, `has(x.title)`.
    Dot,
    /// As a string literal index: `["title"]`, `[?'title']`.
    Index,
}

/// Each path `expr` reads under `root` (`["md", "doc"]`), in the order they end in `source`.
pub(super) fn paths(expr: &Expr, root: &[&str], source: &str) -> Vec<ReadPath> {
    let source: Vec<char> = source.chars().collect();
    let mut walk = Walk {
        root,
        source: &source,
        scopes: Vec::new(),
        found: Vec::new(),
    };
    walk.walk(expr);
    walk.found.sort_by_key(|(ends, _)| *ends);
    walk.found.into_iter().map(|(_, path)| path).collect()
}

/// A comprehension's variable, in its scope: the path it stands for, when its range has one, and whether it is read.
struct Binding {
    name: String,
    path: Option<Vec<Segment>>,
    read: bool,
}

/// What a path expression stands for: its segments, and whether it is a `filter`'s result, whose elements are its
/// range's.
struct PathMeaning {
    segments: Vec<Segment>,
    filtered: bool,
}

impl PathMeaning {
    fn plain(segments: Vec<Segment>) -> Self {
        Self {
            segments,
            filtered: false,
        }
    }

    fn then(mut self, segment: Segment) -> Self {
        self.segments.push(segment);
        self.filtered = false;
        self
    }
}

struct Walk<'a> {
    root: &'a [&'a str],
    source: &'a [char],
    scopes: Vec<Binding>,
    /// Each path found, with where it ends, to put them in written order.
    found: Vec<(usize, ReadPath)>,
}

/// A comprehension's parts: `range.kind(var, second, filter, body)`, at the macro's name.
#[derive(Clone, Copy)]
struct Comprehension<'e> {
    kind: Macro,
    range: &'e Expr,
    var: &'e str,
    second: Option<&'e str>,
    filter: Option<&'e Expr>,
    body: &'e Expr,
    at: At,
}

/// Whether `expr` may stand for a path: a name, a field, an index, `has` or a `filter`.
fn is_step(expr: &Expr) -> bool {
    matches!(
        expr,
        Expr::Ident(..)
            | Expr::Select(..)
            | Expr::OptSelect(..)
            | Expr::Has(..)
            | Expr::Index(..)
            | Expr::OptIndex(..)
            | Expr::Comprehension {
                kind: Macro::Filter,
                ..
            }
    )
}

/// Where `segment` is written.
fn written_at(segment: &Segment) -> usize {
    match segment {
        Segment::Field { range, .. } => range.start,
        Segment::Index { at } | Segment::Each { at } => *at,
    }
}

impl Walk<'_> {
    fn binding(&self, name: &str) -> Option<&Binding> {
        self.scopes
            .iter()
            .rev()
            .find(|binding| binding.name == name)
    }

    /// Whether `expr` is the root, its first name not one a comprehension binds.
    fn is_root(&self, expr: &Expr) -> bool {
        fn written(expr: &Expr, path: &[&str]) -> bool {
            match (expr, path.split_last()) {
                (Expr::Ident(name, _), Some((last, []))) => name == last,
                (Expr::Select(operand, field, _), Some((last, rest))) if !rest.is_empty() => {
                    field == last && written(operand, rest)
                }
                _ => false,
            }
        }
        written(expr, self.root)
            && self
                .root
                .first()
                .is_some_and(|first| self.binding(first).is_none())
    }

    /// The path `expr` stands for, when it stands for one.
    fn path_of(&self, expr: &Expr) -> Option<PathMeaning> {
        if self.is_root(expr) {
            return Some(PathMeaning::plain(Vec::new()));
        }
        match expr {
            Expr::Ident(name, _) => self.binding(name)?.path.clone().map(PathMeaning::plain),
            Expr::Select(operand, field, at)
            | Expr::OptSelect(operand, field, at)
            | Expr::Has(operand, field, _, at) => {
                Some(self.path_of(operand)?.then(Segment::Field {
                    name: field.clone(),
                    range: *at..*at + field.chars().count(),
                    by: FieldBy::Dot,
                }))
            }
            Expr::Index(operand, index, at) | Expr::OptIndex(operand, index, at) => {
                let operand = self.path_of(operand)?;
                let segment = if operand.filtered {
                    Segment::Each { at: *at }
                } else {
                    self.index(index, *at)
                };
                Some(operand.then(segment))
            }
            Expr::Comprehension {
                kind: Macro::Filter,
                range,
                ..
            } => Some(PathMeaning {
                segments: self.path_of(range)?.segments,
                filtered: true,
            }),
            _ => None,
        }
    }

    /// The segment an index `[index]` at `at` is: a field for a string literal, an index otherwise.
    fn index(&self, index: &Expr, at: At) -> Segment {
        match index {
            Expr::Literal(Literal::String(name), start) => Segment::Field {
                name: name.clone(),
                range: *start..lexer::string_end(self.source, *start).unwrap_or(*start),
                by: FieldBy::Index,
            },
            _ => Segment::Index { at },
        }
    }

    fn report(&mut self, start: At, segments: Vec<Segment>) {
        let ends = segments.last().map_or(start, written_at);
        self.found.push((ends, ReadPath { segments }));
    }

    fn walk(&mut self, expr: &Expr) {
        if is_step(expr)
            && let Some(denoted) = self.path_of(expr)
        {
            self.report(expr.start(), denoted.segments);
            self.within(expr);
            return;
        }
        match expr {
            Expr::Literal(..) => {}
            Expr::Ident(name, _) => self.mark_read(name),
            Expr::Select(operand, ..)
            | Expr::OptSelect(operand, ..)
            | Expr::Has(operand, ..)
            | Expr::Unary(_, operand, _) => self.walk(operand),
            Expr::Index(left, right, _)
            | Expr::OptIndex(left, right, _)
            | Expr::Binary(_, left, right, _)
            | Expr::And(left, right, _)
            | Expr::Or(left, right, _) => {
                self.walk(left);
                self.walk(right);
            }
            Expr::Conditional(condition, then, otherwise, _) => {
                for expr in [condition, then, otherwise] {
                    self.walk(expr);
                }
            }
            Expr::Call { target, args, .. } => {
                for expr in target.iter().map(AsRef::as_ref).chain(args) {
                    self.walk(expr);
                }
            }
            Expr::List(items, _) => {
                for item in items {
                    self.walk(&item.expr);
                }
            }
            Expr::Map(entries, _) => {
                for entry in entries {
                    self.walk(&entry.key);
                    self.walk(&entry.value);
                }
            }
            Expr::Comprehension {
                kind,
                range,
                var,
                second,
                filter,
                body,
                at,
            } => self.comprehension(
                &Comprehension {
                    kind: *kind,
                    range,
                    var,
                    second: second.as_deref(),
                    filter: filter.as_deref(),
                    body,
                    at: *at,
                },
                true,
            ),
            Expr::Bind {
                name, value, body, ..
            } => self.bind(name, value, body),
        }
    }

    /// `cel.bind(name, value, body)`: its body with `name` bound to the value's path, when it has one, which is a path
    /// of its own when the body doesn't read `name`.
    fn bind(&mut self, name: &str, value: &Expr, body: &Expr) {
        let path = self.path_of(value).filter(|_| is_step(value));
        match path {
            Some(_) => self.within(value),
            None => self.walk(value),
        }
        let path = path.map(|denoted| denoted.segments);
        self.scopes.push(Binding {
            name: name.to_string(),
            path: path.clone(),
            read: false,
        });
        self.walk(body);
        let read = self.scopes.pop().is_some_and(|binding| binding.read);
        if !read && let Some(segments) = path {
            self.report(value.start(), segments);
        }
    }

    /// What a path expression `expr` holds besides its path: the indexes it computes, and a `filter`'s predicate.
    fn within(&mut self, expr: &Expr) {
        if self.is_root(expr) {
            return;
        }
        match expr {
            Expr::Select(operand, ..) | Expr::OptSelect(operand, ..) | Expr::Has(operand, ..) => {
                self.within(operand);
            }
            Expr::Index(operand, index, _) | Expr::OptIndex(operand, index, _) => {
                self.within(operand);
                self.walk(index);
            }
            Expr::Comprehension {
                kind,
                range,
                var,
                second,
                filter,
                body,
                at,
            } => self.comprehension(
                &Comprehension {
                    kind: *kind,
                    range,
                    var,
                    second: second.as_deref(),
                    filter: filter.as_deref(),
                    body,
                    at: *at,
                },
                false,
            ),
            // A name, the only other step.
            other => {
                if let Expr::Ident(name, _) = other {
                    self.mark_read(name);
                }
            }
        }
    }

    /// A comprehension: its range, then its body with its variable bound to the range's path and `Each`, or to the
    /// range's own path for one over an optional; with two variables, the second is bound so, and the first, an index
    /// or a key, to no path. When that variable isn't read and `whole`, the comprehension reads its range's elements,
    /// which is a path of its own; a `filter` read as a path has given it already.
    fn comprehension(&mut self, comprehension: &Comprehension<'_>, whole: bool) {
        let Comprehension {
            kind,
            range,
            var,
            second,
            filter,
            body,
            at,
        } = *comprehension;
        let range_path = self.path_of(range);
        if range_path.is_some() && is_step(range) {
            self.within(range);
        } else {
            self.walk(range);
        }
        let path = range_path.map(|denoted| {
            let mut segments = denoted.segments;
            if !kind.on_optional() {
                segments.push(Segment::Each { at });
            }
            segments
        });
        if let Some(second) = second {
            self.scopes.push(Binding {
                name: var.to_string(),
                path: None,
                read: false,
            });
            self.scopes.push(Binding {
                name: second.to_string(),
                path: path.clone(),
                read: false,
            });
        } else {
            self.scopes.push(Binding {
                name: var.to_string(),
                path: path.clone(),
                read: false,
            });
        }
        for expr in filter.into_iter().chain([body]) {
            self.walk(expr);
        }
        let read = self.scopes.pop().is_some_and(|binding| binding.read);
        if second.is_some() {
            self.scopes.pop();
        }
        if whole
            && !read
            && let Some(segments) = path
        {
            self.report(range.start(), segments);
        }
    }

    fn mark_read(&mut self, name: &str) {
        if let Some(binding) = self
            .scopes
            .iter_mut()
            .rev()
            .find(|binding| binding.name == name)
        {
            binding.read = true;
        }
    }
}

#[cfg(test)]
mod tests;
