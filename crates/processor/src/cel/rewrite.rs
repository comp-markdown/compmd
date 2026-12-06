//! The fix for a call of a removed `md.` function (spec §8.2): the call as written, and its CEL form, built from its
//! arguments' text.

use super::Program;
use super::ast::Expr;
use super::lexer::{self, Token};
use crate::md::RemovedFunction;

/// A call's text and what replaces it: `md.sort(xs)` and `xs.sort()`. `at` is the code point the call starts at, from
/// the start of the expression.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Rewrite {
    pub(crate) at: usize,
    pub(crate) written: String,
    pub(crate) text: String,
}

impl Program {
    /// The rewrite of the removed `md.` function called with its name at `at`, where the checker reports it; `None`
    /// when there is no such call or its CEL form can't be written from its arguments alone.
    pub(crate) fn rewrite_at(&self, at: usize) -> Option<Rewrite> {
        let (removed, target, args) = removed_call(&self.expr, at)?;
        let chars: Vec<char> = self.source.chars().collect();
        let (texts, end) = argument_texts(&self.source, &chars, at)?;
        let args: Vec<(&Expr, String)> = args
            .iter()
            .zip(texts)
            .enumerate()
            .map(|(index, (arg, text))| {
                let receiver = index == 0 && removed.takes_receiver();
                let text = if receiver && needs_parentheses(arg) {
                    format!("({text})")
                } else {
                    text
                };
                (arg, text)
            })
            .collect();
        let text = removed.rewrite(&args)?;
        let start = target.start();
        Some(Rewrite {
            at: start,
            written: chars[start..end].iter().collect(),
            text,
        })
    }
}

/// The call of a removed `md.` function whose name is at `at`: which one, its `md` and its arguments.
fn removed_call(expr: &Expr, at: usize) -> Option<(RemovedFunction, &Expr, &[Expr])> {
    if let Expr::Call {
        target: Some(target),
        name,
        args,
        at: name_at,
    } = expr
        && *name_at == at
        && matches!(target.as_ref(), Expr::Ident(md, _) if md == "md")
        && let Some(removed) = RemovedFunction::from_name(name)
    {
        return Some((removed, target, args));
    }
    expr.children()
        .into_iter()
        .find_map(|child| removed_call(child, at))
}

/// The text of each argument of the call, parsed from `source`, whose name is at `at`, trimmed, and the code point
/// after its `)`.
fn argument_texts(source: &str, chars: &[char], at: usize) -> Option<(Vec<String>, usize)> {
    let tokens = lexer::tokens(source).ok()?;
    // The token after a call's name is its `(`.
    let mut tokens = tokens.iter().skip_while(|(_, start)| *start <= at);
    let (_, open) = tokens.next()?;
    let text = |from: usize, to: usize| {
        chars[from..to]
            .iter()
            .collect::<String>()
            .trim()
            .to_string()
    };
    let (mut texts, mut from, mut depth, mut close) = (Vec::new(), open + 1, 0_usize, chars.len());
    for (token, start) in tokens {
        match token {
            Token::Punct("(" | "[" | "{") => depth += 1,
            Token::Punct(")") if depth == 0 => {
                close = *start;
                break;
            }
            Token::Punct(")" | "]" | "}") => depth = depth.saturating_sub(1),
            Token::Punct(",") if depth == 0 => {
                texts.push(text(from, *start));
                from = start + 1;
            }
            _ => {}
        }
    }
    let last = text(from, close);
    if !last.is_empty() || !texts.is_empty() {
        texts.push(last);
    }
    Some((texts, close + 1))
}

/// Whether `expr`, as a method's receiver, needs parentheses: an operator's operands would take the method otherwise.
fn needs_parentheses(expr: &Expr) -> bool {
    matches!(
        expr,
        Expr::Unary(..) | Expr::Binary(..) | Expr::And(..) | Expr::Or(..) | Expr::Conditional(..)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rewrite(source: &str) -> Option<(usize, String, String)> {
        let program = Program::parse(source).expect("an expression");
        let at = source.find("md.").expect("an md. call") + 3;
        let at = source[..at].chars().count();
        program
            .rewrite_at(at)
            .map(|rewrite| (rewrite.at, rewrite.written, rewrite.text))
    }

    #[test]
    fn a_call_is_rewritten_from_its_arguments_text() {
        assert_eq!(
            rewrite("size(md.sort(md.doc.tags))"),
            Some((
                5,
                "md.sort(md.doc.tags)".into(),
                "md.doc.tags.sort()".into()
            ))
        );
        assert_eq!(
            rewrite("md.slice( md.data.games , 0, f(1, [2, 3]) )"),
            Some((
                0,
                "md.slice( md.data.games , 0, f(1, [2, 3]) )".into(),
                "md.data.games.slice(0, f(1, [2, 3]))".into()
            ))
        );
        assert_eq!(
            rewrite("md.reverse(a + b)"),
            Some((0, "md.reverse(a + b)".into(), "(a + b).reverse()".into()))
        );
        assert_eq!(
            rewrite("md.max(a + b)"),
            Some((0, "md.max(a + b)".into(), "math.greatest(a + b)".into()))
        );
        assert_eq!(
            rewrite("'é' + md.sortBy(xs, \"n\")[0]"),
            Some((6, "md.sortBy(xs, \"n\")".into(), "xs.sortBy(x, x.n)".into()))
        );
    }

    #[test]
    fn a_call_it_cant_rewrite_has_none() {
        assert_eq!(rewrite("md.sort()"), None);
        assert_eq!(rewrite("md.sortBy(xs, field)"), None);
        assert_eq!(rewrite("md.date(xs)"), None);
        assert_eq!(
            Program::parse("md.sort(x)").expect("parsed").rewrite_at(0),
            None
        );
    }
}
