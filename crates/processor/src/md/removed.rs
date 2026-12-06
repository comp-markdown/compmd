//! The `md.` functions CEL's extensions replaced (spec §8.2): a call of one is F024, an unknown function, whose message
//! names the CEL form and whose fix writes it where it can be written from the call alone.

use crate::cel::ast::{Expr, Literal};
use crate::named::named;

named! {
    /// An `md.` function the spec removed for one of CEL's extensions, by its name without `md.`.
    pub(crate) enum RemovedFunction {
        Sort = "sort",
        SortBy = "sortBy",
        Reverse = "reverse",
        Slice = "slice",
        Unique = "unique",
        Min = "min",
        Max = "max",
    }
}

impl RemovedFunction {
    /// The CEL form that replaces it, as a call of it reads.
    fn cel_form(self) -> &'static str {
        match self {
            Self::Sort => "list.sort()",
            Self::SortBy => "list.sortBy(x, x.field)",
            Self::Reverse => "list.reverse()",
            Self::Slice => "list.slice(start, end)",
            Self::Unique => "list.distinct()",
            Self::Min => "math.least(list)",
            Self::Max => "math.greatest(list)",
        }
    }

    /// Whether its CEL form is a method of its first argument, `xs.sort()`, rather than a function of it.
    pub(crate) fn takes_receiver(self) -> bool {
        !matches!(self, Self::Min | Self::Max)
    }

    /// What a call of it is told: that it is unknown, and the CEL form.
    pub(crate) fn message(self) -> String {
        format!(
            "unknown function 'md.{}': write CEL's {} instead",
            self.name(),
            self.cel_form()
        )
    }

    /// The CEL form of a call of it with these arguments, each its expression and its text as written (a receiver's
    /// in parentheses when it needs them); `None` when the call can't be rewritten from them alone: arguments it
    /// doesn't take, or `md.sortBy`'s field not a string literal.
    pub(crate) fn rewrite(self, args: &[(&Expr, String)]) -> Option<String> {
        let texts: Vec<&str> = args.iter().map(|(_, text)| text.as_str()).collect();
        Some(match (self, texts.as_slice()) {
            (Self::Sort, [list]) => format!("{list}.sort()"),
            (Self::Reverse, [list]) => format!("{list}.reverse()"),
            (Self::Unique, [list]) => format!("{list}.distinct()"),
            (Self::Slice, [list, start, end]) => format!("{list}.slice({start}, {end})"),
            (Self::Min, [list]) => format!("math.least({list})"),
            (Self::Max, [list]) => format!("math.greatest({list})"),
            (Self::SortBy, [list, field]) => {
                let Expr::Literal(Literal::String(name), _) = args[1].0 else {
                    return None;
                };
                let identifier = name.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
                    && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
                if identifier {
                    format!("{list}.sortBy(x, x.{name})")
                } else {
                    format!("{list}.sortBy(x, x[{field}])")
                }
            }
            _ => return None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The rewrite of a call with arguments written so: a quoted one is a string literal, any other a name.
    fn rewritten(removed: RemovedFunction, args: &[&str]) -> Option<String> {
        let exprs: Vec<Expr> = args
            .iter()
            .map(|arg| match arg.strip_prefix(['"', '\'']) {
                Some(quoted) => {
                    Expr::Literal(Literal::String(quoted[..quoted.len() - 1].into()), 0)
                }
                None => Expr::Ident((*arg).to_string(), 0),
            })
            .collect();
        let args: Vec<(&Expr, String)> = exprs
            .iter()
            .zip(args)
            .map(|(expr, text)| (expr, (*text).to_string()))
            .collect();
        removed.rewrite(&args)
    }

    #[test]
    fn each_is_rewritten_to_its_cel_form() {
        use RemovedFunction::{Max, Min, Reverse, Slice, Sort, SortBy, Unique};
        assert_eq!(rewritten(Sort, &["xs"]).as_deref(), Some("xs.sort()"));
        assert_eq!(rewritten(Reverse, &["xs"]).as_deref(), Some("xs.reverse()"));
        assert_eq!(rewritten(Unique, &["xs"]).as_deref(), Some("xs.distinct()"));
        assert_eq!(
            rewritten(Slice, &["xs", "0", "3"]).as_deref(),
            Some("xs.slice(0, 3)")
        );
        assert_eq!(rewritten(Min, &["xs"]).as_deref(), Some("math.least(xs)"));
        assert_eq!(
            rewritten(Max, &["xs"]).as_deref(),
            Some("math.greatest(xs)")
        );
        assert_eq!(
            rewritten(SortBy, &["xs", "\"amount\""]).as_deref(),
            Some("xs.sortBy(x, x.amount)")
        );
        assert_eq!(
            rewritten(SortBy, &["xs", "'the date'"]).as_deref(),
            Some("xs.sortBy(x, x['the date'])")
        );
        assert_eq!(rewritten(SortBy, &["xs", "field"]), None);
        assert_eq!(rewritten(Sort, &["xs", "ys"]), None);
        assert_eq!(
            Max.message(),
            "unknown function 'md.max': write CEL's math.greatest(list) instead"
        );
    }
}
