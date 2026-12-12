//! CEL's regex extension (spec §8.2, cel-go's `ext.Regex`): replacing and extracting what a pattern matches. Each
//! pattern is a string literal in RE2's syntax, checked and compiled when the expression is, as `matches`' is
//! (`super::patterns`).

use super::ast::Expr;
use super::functions::Call;
use super::library::text_arg;
use super::patterns;
use super::value::Value;
use super::{Error, Functions};
use compmd_macros::library;
use regex::{Captures, Regex};

/// The functions of the `regex.` namespace.
#[library(prefix = "regex.", call = Call)]
pub(crate) enum RegexFunction {
    /// The text with each part the pattern matches replaced; in the replacement, `\1` to `\9` write a group's text
    /// and `\\` a backslash.
    ///
    /// ```cel
    /// regex.replace("hello world hello", "hello", "hi") // "hi world hi"
    /// regex.replace("foo bar", r"(fo)o (ba)r", r"\2 \1") // "ba fo"
    /// ```
    #[overload(fn(text: String, pattern: String, replacement: String) -> String = replace, size = replace_size)]
    Replace,

    /// The first part of the text the pattern matches, or its one group's text, as an optional: none when nothing
    /// matches or the group takes no part. The pattern has one group at most.
    ///
    /// ```cel
    /// regex.extract("item-A, item-B", r"item-(\w+)").value() // "A"
    /// regex.extract("HELLO", "hello").hasValue() // false
    /// ```
    #[overload(fn(text: String, pattern: String) -> OptionalString = extract, size = extract_size)]
    Extract,

    /// Each part of the text the pattern matches, or its one group's text where the group takes part. The pattern
    /// has one group at most.
    ///
    /// ```cel
    /// regex.extractAll("id:123, id:456", r"id:\d+") // ["id:123", "id:456"]
    /// regex.extractAll("id:123, id:456", r"id:(\d+)") // ["123", "456"]
    /// ```
    #[overload(fn(text: String, pattern: String) -> Strings = extract_all, size = extract_all_size)]
    ExtractAll,
}

/// Checks the pattern of a call of `regex.<name>`, its second argument: a string literal in RE2's syntax, with one
/// group at most for `extract` and `extractAll`. Compiling it there keeps it for the evaluation.
///
/// # Errors
///
/// A type error at the pattern when it isn't a string literal, isn't RE2's, or has more groups than the function
/// takes.
pub(super) fn check_pattern(name: &str, args: &[Expr]) -> Result<(), Error> {
    let written = format!("regex.{name}");
    let regex = patterns::checked(&written, args.get(1), false)?;
    if name != "replace" && regex.captures_len() > 2 {
        return Err(Error::type_error(
            args.get(1).map_or(0, Expr::start),
            format!("{written}()'s pattern has more than one group"),
        ));
    }
    Ok(())
}

/// The pattern argument, compiled: checked with the expression, so found among those kept.
fn pattern(args: &[Value]) -> Result<std::rc::Rc<Regex>, String> {
    patterns::compiled(text_arg(args, 1), false)
}

fn replace(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    replaced(args).map(|replaced| Value::string(&replaced))
}

fn replaced(args: &[Value]) -> Result<String, String> {
    let mut result = String::new();
    each_replaced_piece(args, |piece| result.push_str(piece))?;
    Ok(result)
}

/// Each piece of the replaced text, in order, to `write`: the text between the parts the pattern matches, and each
/// replacement written for its part.
fn each_replaced_piece(args: &[Value], mut write: impl FnMut(&str)) -> Result<(), String> {
    let (target, replacement) = (text_arg(args, 0), text_arg(args, 2));
    let regex = pattern(args)?;
    let mut last = 0;
    for found in regex.captures_iter(target) {
        let whole = found.get(0).map_or(last..last, |whole| whole.range());
        write(&target[last..whole.start]);
        with_groups(replacement, &found, &mut write)?;
        last = whole.end;
    }
    write(&target[last..]);
    Ok(())
}

/// `replacement` to `write`, with each `\N` written as the group's text, and `\\` as a backslash.
fn with_groups(
    replacement: &str,
    found: &Captures,
    write: &mut impl FnMut(&str),
) -> Result<(), String> {
    let groups = found.len() - 1;
    let mut chars = replacement.char_indices();
    let mut literal_start = 0;
    while let Some((at, c)) = chars.next() {
        if c != '\\' {
            continue;
        }
        write(&replacement[literal_start..at]);
        let next = chars.next().map(|(_, next)| next);
        literal_start = at + 1 + next.map_or(0, char::len_utf8);
        let group = next
            .and_then(|next| next.to_digit(10))
            .and_then(|group| usize::try_from(group).ok());
        match (next, group) {
            (Some('\\'), _) => write("\\"),
            (_, Some(group)) if group <= groups => {
                write(found.get(group).map_or("", |text| text.as_str()));
            }
            (_, Some(group)) => {
                return Err(format!(
                    "the replacement '{replacement}' writes group {group}, but the pattern has {groups}"
                ));
            }
            _ => {
                return Err(format!(
                    "in the replacement '{replacement}', a \\ comes before a digit or a \\, not anything else"
                ));
            }
        }
    }
    write(&replacement[literal_start..]);
    Ok(())
}

fn extract(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let regex = pattern(args)?;
    let found = regex
        .captures(text_arg(args, 0))
        .and_then(|found| match found.get(1) {
            Some(group) if !group.as_str().is_empty() => Some(group.as_str().to_string()),
            Some(_) => None,
            None if regex.captures_len() > 1 => None,
            None => found.get(0).map(|whole| whole.as_str().to_string()),
        });
    Ok(Value::optional(found.map(|found| Value::string(&found))))
}

fn extract_all(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    all_parts(args).map(Value::list)
}

/// Each part of the text the pattern matches, or its group's text where the group takes part and isn't empty.
fn all_parts(args: &[Value]) -> Result<Vec<Value>, String> {
    let regex = pattern(args)?;
    let grouped = regex.captures_len() > 1;
    Ok(regex
        .captures_iter(text_arg(args, 0))
        .filter_map(|found| {
            let part = if grouped { found.get(1) } else { found.get(0) };
            part.map(|part| part.as_str())
                .filter(|part| !grouped || !part.is_empty())
                .map(Value::string)
        })
        .collect())
}

/// A step for each character of the text the pattern reads.
fn extract_size(args: &[Value]) -> usize {
    text_arg(args, 0).chars().count()
}

/// A step for each character the pattern reads, and for each character of the text it gives, counted without
/// building it.
fn replace_size(args: &[Value]) -> usize {
    let mut given = 0_usize;
    // A replacement that fails is reported by the call, which isn't reached when its size is past the bound.
    let _ = each_replaced_piece(args, |piece| {
        given = given.saturating_add(piece.chars().count());
    });
    extract_size(args).saturating_add(given)
}

/// A step for each character the pattern reads, and for each part it gives and each of its characters.
fn extract_all_size(args: &[Value]) -> usize {
    let parts = all_parts(args).unwrap_or_default();
    parts.iter().map(|part| part.text().chars().count()).fold(
        extract_size(args).saturating_add(parts.len()),
        usize::saturating_add,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(text: &str, pattern: &str, replacement: &str) -> [Value; 3] {
        [
            Value::string(text),
            Value::string(pattern),
            Value::string(replacement),
        ]
    }

    #[test]
    fn a_replacement_writes_groups_and_backslashes() {
        let replaced = |text, pattern, replacement| replaced(&args(text, pattern, replacement));
        assert_eq!(
            replaced("ab", "(a)(b)", r"\2\1\\é"),
            Ok(r"ba\é".to_string())
        );
        assert_eq!(
            replaced("ab", "x", r"\"),
            Ok("ab".to_string()),
            "nothing matched"
        );
        assert_eq!(
            replaced("ab", "a", r"x\"),
            Err(
                r"in the replacement 'x\', a \ comes before a digit or a \, not anything else"
                    .to_string()
            )
        );
        assert_eq!(
            replaced("ab", "a", r"\n"),
            Err(
                r"in the replacement '\n', a \ comes before a digit or a \, not anything else"
                    .to_string()
            )
        );
        assert_eq!(
            replaced("ab", "(a)", r"\2"),
            Err(r"the replacement '\2' writes group 2, but the pattern has 1".to_string())
        );
    }

    #[test]
    fn sizes_count_what_is_read_and_given() {
        assert_eq!(replace_size(&args("aXa", "a", "bb")), 3 + 5);
        assert_eq!(
            replace_size(&args("a", "a", r"\")),
            1,
            "a failing replacement gives nothing"
        );
        assert_eq!(extract_all_size(&args("a1b22", r"\d+", "")[..2]), 5 + 2 + 3);
    }
}
