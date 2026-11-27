//! Drawn characters wrapped into rows of a width ([a document drawn in the editor], decision 15): at the spaces
//! between words, a word wider than the width broken at it. The spaces a row breaks at are left out; the first row
//! keeps the spaces it starts with.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use super::drawn_line::{DrawnChar, width};

/// `chars` in rows no wider than `width` (at least one cell): one empty row for no characters.
pub(crate) fn wrap<'a>(chars: &[DrawnChar<'a>], width: usize) -> Vec<Vec<DrawnChar<'a>>> {
    let width = width.max(1);
    let mut rows: Vec<Vec<DrawnChar<'a>>> = vec![Vec::new()];
    for (spaces, word) in words(chars) {
        let first = rows.len() == 1;
        let row = rows.last_mut().expect("a row");
        let used = self::width(row);
        let first = first && row.is_empty();
        let gap = if first || !row.is_empty() {
            spaces
        } else {
            &[]
        };
        if used + self::width(gap) + self::width(word) <= width {
            row.extend_from_slice(gap);
            row.extend_from_slice(word);
            continue;
        }
        if !row.is_empty() {
            rows.push(Vec::new());
        }
        for &drawn in word {
            let row = rows.last_mut().expect("a row");
            if !row.is_empty() && self::width(row) + drawn.width() > width {
                rows.push(vec![drawn]);
            } else {
                row.push(drawn);
            }
        }
    }
    rows
}

/// The width of the widest word of `chars`.
pub(crate) fn longest_word(chars: &[DrawnChar]) -> usize {
    words(chars).map(|(_, word)| width(word)).max().unwrap_or(0)
}

/// Each word of `chars` with the spaces before it; trailing spaces are a last, empty word's.
fn words<'c, 'a>(
    chars: &'c [DrawnChar<'a>],
) -> impl Iterator<Item = (&'c [DrawnChar<'a>], &'c [DrawnChar<'a>])> {
    let mut rest = chars;
    std::iter::from_fn(move || {
        if rest.is_empty() {
            return None;
        }
        let spaces = rest.iter().take_while(|drawn| drawn.is_space()).count();
        let word = rest[spaces..]
            .iter()
            .take_while(|drawn| !drawn.is_space())
            .count();
        let (gap, after) = rest.split_at(spaces);
        let (word, after) = after.split_at(word);
        rest = after;
        Some((gap, word))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::features::drawing::drawn_line::styled;

    fn rows(text: &str, width: usize) -> Vec<String> {
        wrap(&styled(text, "s"), width)
            .iter()
            .map(|row| row.iter().map(|drawn| drawn.character).collect())
            .collect()
    }

    #[test]
    fn rows_break_at_the_spaces_between_words() {
        assert_eq!(rows("the tide is low", 8), ["the tide", "is low"]);
        assert_eq!(rows("  indented text", 10), ["  indented", "text"]);
        assert_eq!(rows("fits", 10), ["fits"]);
        assert_eq!(rows("", 10), [""]);
    }

    #[test]
    fn a_word_wider_than_the_width_is_broken_at_it() {
        assert_eq!(
            rows("a harbourmaster", 4),
            ["a", "harb", "ourm", "aste", "r"]
        );
        assert_eq!(rows("ab", 0), ["a", "b"], "at least a cell");
    }

    #[test]
    fn wide_characters_count_their_cells() {
        assert_eq!(rows("潮汐 表", 4), ["潮汐", "表"]);
        assert_eq!(longest_word(&styled("a 潮汐 abc", "s")), 4);
        assert_eq!(longest_word(&[]), 0);
    }
}
