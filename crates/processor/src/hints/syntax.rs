//! The hint on an operator or a literal in an expression (spec §8.2), from the token under the caret as the profile's
//! lexer reads it: its entry in [`crate::syntax`]. What a token is can depend on the token before it: a `-` after a
//! value subtracts and one before a value negates, a `?` after `.` or `[` is optional selection or indexing and
//! another is the conditional, a `[` after a value indexes and another opens a list.

use super::{Completion, HintMatch, Subject};
use crate::cel::lexer::{Token, tokens};
use crate::syntax::{self, SyntaxKind};

/// The hint on the operator or literal at `at` of the expression `source`; `None` on a name, or in an expression the
/// lexer can't read yet.
pub(super) fn syntax_at(source: &[char], at: usize) -> Option<HintMatch> {
    let text: String = source.iter().collect();
    let tokens = tokens(&text).ok()?;
    let ends: Vec<usize> = tokens
        .iter()
        .enumerate()
        .map(|(index, (token, start))| {
            end_of(
                token,
                *start,
                tokens.get(index + 1).map(|(_, next)| *next),
                source,
            )
        })
        .collect();
    let index = (0..tokens.len()).find(|&index| tokens[index].1 <= at && at < ends[index])?;
    let id = id_of(&tokens, index, source)?;
    Some(HintMatch {
        start: tokens[index].1,
        end: ends[index],
        subject: Subject::Syntax {
            syntax: syntax::named(id)?,
        },
        completions: completions(),
    })
}

/// Where the token at `start` ends: past its text for a punctuation or a word; for a literal, before the spaces
/// before the token after it, at `next`.
fn end_of(token: &Token, start: usize, next: Option<usize>, source: &[char]) -> usize {
    match token {
        Token::Punct(punct) => start + punct.chars().count(),
        Token::Ident(word) => start + word.chars().count(),
        Token::End => start,
        _ => {
            let next = next.unwrap_or(source.len());
            next - source[start..next]
                .iter()
                .rev()
                .take_while(|c| c.is_whitespace())
                .count()
        }
    }
}

/// Whether `token` ends a value, so that what follows it is an operator on it.
fn ends_value(token: Option<&Token>) -> bool {
    match token {
        Some(Token::Ident(word)) => word != "in",
        Some(Token::Punct(punct)) => matches!(*punct, ")" | "]" | "}"),
        Some(Token::End) | None => false,
        Some(_) => true,
    }
}

/// The entry the token at `index` stands for.
fn id_of(tokens: &[(Token, usize)], index: usize, source: &[char]) -> Option<&'static str> {
    let token = |offset: isize| {
        tokens
            .get(index.checked_add_signed(offset)?)
            .map(|(token, _)| token)
    };
    Some(match &tokens[index].0 {
        Token::Punct(punct) => match *punct {
            "-" if ends_value(token(-1)) => "-",
            "-" => "negate",
            "?" => match token(-1) {
                Some(Token::Punct(".")) => ".?",
                Some(Token::Punct("[")) => "[?",
                _ => "?:",
            },
            "." if token(1) == Some(&Token::Punct("?")) => ".?",
            "[" if token(1) == Some(&Token::Punct("?")) => "[?",
            "[" if ends_value(token(-1)) => "[]",
            "[" => "list",
            "]" => id_of(tokens, opening(tokens, index)?, source)?,
            ":" if in_conditional(tokens, index) => "?:",
            "{" | "}" | ":" => "map",
            known @ ("+" | "*" | "/" | "%" | "==" | "!=" | "<" | "<=" | ">" | ">=" | "!" | "&&"
            | "||") => known,
            _ => return None,
        },
        Token::Ident(word) => match word.as_str() {
            "in" => "in",
            "true" | "false" => "bool",
            "null" => "null",
            _ => return None,
        },
        Token::Int(_) | Token::MinIntMagnitude => "int",
        Token::Uint(_) => "uint",
        Token::Double(_) => "double",
        Token::String(_) => {
            let start = tokens[index].1;
            let quote = start + usize::from(matches!(source[start], 'r' | 'R'));
            if quote > start {
                "raw string"
            } else if source
                .get(quote..quote + 3)
                .is_some_and(|three| three.iter().all(|c| *c == source[quote]))
            {
                "triple-quoted string"
            } else {
                "string"
            }
        }
        Token::End => return None,
    })
}

/// The index of the `[` that the `]` at `index` closes.
fn opening(tokens: &[(Token, usize)], index: usize) -> Option<usize> {
    let mut depth = 0usize;
    (0..index).rev().find(|&before| match tokens[before].0 {
        Token::Punct("]") => {
            depth += 1;
            false
        }
        Token::Punct("[") if depth == 0 => true,
        Token::Punct("[") => {
            depth -= 1;
            false
        }
        _ => false,
    })
}

/// Whether the `:` at `index` is a conditional's: a `?` that isn't optional's comes before it at the same depth.
fn in_conditional(tokens: &[(Token, usize)], index: usize) -> bool {
    let mut depth = 0isize;
    for before in (0..index).rev() {
        match &tokens[before].0 {
            Token::Punct(")" | "]" | "}") => depth += 1,
            Token::Punct("(" | "[" | "{") if depth == 0 => return false,
            Token::Punct("(" | "[" | "{") => depth -= 1,
            Token::Punct("?") if depth == 0 => {
                let optional = before
                    .checked_sub(1)
                    .is_some_and(|previous| matches!(tokens[previous].0, Token::Punct("." | "[")));
                if !optional {
                    return true;
                }
            }
            _ => {}
        }
    }
    false
}

/// A completion for each operator and literal form: what it inserts, with what it is as its detail; the prefix `-` is
/// left out, which `-` already offers.
pub(super) fn completions() -> Vec<Completion> {
    syntax::all()
        .into_iter()
        .filter(|entry| entry.id != "negate")
        .map(|entry| {
            let label = match entry.kind {
                SyntaxKind::Operator => entry.id.clone(),
                SyntaxKind::Literal => entry.written[0].clone(),
            };
            Completion {
                label,
                text: entry.inserted.clone(),
                ..Completion::new("", Some(entry.description.clone()))
            }
        })
        .collect()
}

#[cfg(test)]
mod tests;
