//! Component lines written in their canonical form ([the formatter's rules], decisions 2, 3 and 5), from the
//! processor's tree: each line made again of its marker, its name, its fallback and its params as written, one space
//! where the syntax takes space. A list item's or a block quote's indentation is kept; elsewhere a line loses its own.
//! A line that recovery made (a param list that broke) is left as written.
//!
//! [the formatter's rules]: https://github.com/comp-markdown/compmd/blob/main/docs/formatting.md

use std::collections::BTreeMap;

use compmd::tree::{Container, Definition, Leaf, Node, Param};

use crate::features::code_actions::leaf_container::{bracketed, name_end, opener_lines};

/// A document's lines, from 1, and each line's canonical text where the formatter writes one.
pub(super) struct RewrittenLines<'a> {
    lines: Vec<&'a str>,
    text: &'a str,
    /// The new text of a line (from 1).
    pub(super) lines_written: BTreeMap<usize, String>,
    /// The new text of a part of a line: an inline component's param list, by its code point span.
    pub(super) spans_written: Vec<((usize, usize), String)>,
}

impl<'a> RewrittenLines<'a> {
    /// The component lines of `nodes`, the children of a document whose text is `text`, written again.
    pub(super) fn of(nodes: &[Node], text: &'a str) -> Self {
        let mut rewritten = Self {
            lines: text.split('\n').collect(),
            text,
            lines_written: BTreeMap::new(),
            spans_written: Vec::new(),
        };
        rewritten.walk(nodes, false);
        // An inline component in a line written whole (a leaf's fallback) is written with it.
        let spans = std::mem::take(&mut rewritten.spans_written);
        rewritten.spans_written = spans
            .into_iter()
            .filter(|((start, _), _)| {
                !rewritten
                    .lines_written
                    .contains_key(&rewritten.line_of(*start))
            })
            .collect();
        rewritten
    }

    fn walk(&mut self, nodes: &[Node], nested: bool) {
        for node in nodes {
            match node {
                Node::ComponentContainer(container) => self.container(container, nested),
                Node::ComponentLeaf(leaf) => {
                    self.leaf(leaf, nested);
                }
                Node::ComponentInline(inline) => {
                    self.inline(inline);
                }
                Node::ComponentDefinition(definition) => {
                    self.definition(definition);
                }
                Node::ListItem(_) | Node::Blockquote(_) => self.walk(node.children(), true),
                other => self.walk(other.children(), nested),
            }
        }
    }

    /// The line `line` (from 1).
    fn line(&self, line: usize) -> &'a str {
        self.lines
            .get(line.wrapping_sub(1))
            .copied()
            .unwrap_or_default()
    }

    /// The line (from 1) the code point `offset` is on.
    fn line_of(&self, offset: usize) -> usize {
        self.text
            .chars()
            .take(offset)
            .filter(|c| *c == '\n')
            .count()
            + 1
    }

    /// What comes before a component line at `column` (from 1) of `line`: kept in a list item or a quote, dropped
    /// elsewhere, where it is at most three spaces.
    fn prefix(&self, line: usize, column: usize, nested: bool) -> String {
        if nested {
            self.line(line).chars().take(column - 1).collect()
        } else {
            String::new()
        }
    }

    /// What comes before the colons of `line` (from 1), as `prefix` keeps it: each line its own, since an opener on a
    /// list item's first line has the item's marker before it, and its closer only the item's indentation.
    fn own_prefix(&self, line: usize, nested: bool) -> String {
        let column = self.line(line).chars().position(|c| c == ':').unwrap_or(0) + 1;
        self.prefix(line, column, nested)
    }

    /// The params of `params` written on `line` (from 1), each as written, one space between them.
    fn params_on(&self, params: &[Param], line: usize) -> String {
        params
            .iter()
            .filter_map(|param| param.position)
            .filter(|at| at.start.line == line)
            .map(|at| {
                self.text
                    .chars()
                    .skip(at.start.offset)
                    .take(at.end.offset - at.start.offset)
                    .collect::<String>()
            })
            .collect::<Vec<_>>()
            .join(" ")
    }

    /// An opener's or a leaf's first line, from its colons to its params: `marker name`, the leaf's fallback right
    /// after the name, and ` {params}` when the line has braces.
    fn first_line(
        &self,
        line: usize,
        column: usize,
        marker: &str,
        name: &str,
        params: &[Param],
        prefix: &str,
    ) -> Option<String> {
        let written = self.line(line);
        let after_name = name_end(written, column - 1 + marker.len(), name)?;
        let (fallback, after) = if marker == "::" {
            bracketed(written, after_name).map_or((String::new(), after_name), |(inside, after)| {
                (format!("[{inside}]"), after)
            })
        } else {
            (String::new(), after_name)
        };
        let rest: String = written.chars().skip(after).collect();
        let braces = if rest.trim_start().starts_with('{') {
            format!(" {{{}}}", self.params_on(params, line))
        } else if rest.trim().is_empty() {
            String::new()
        } else {
            // Something the forms don't have: the line is left alone.
            return None;
        };
        Some(format!("{prefix}{marker} {name}{fallback}{braces}"))
    }

    /// An opener's or a leaf's continuation lines, each `::: + params`.
    fn continuations(&mut self, first: usize, last: usize, params: &[Param], nested: bool) {
        for line in first + 1..=last {
            let prefix = self.own_prefix(line, nested);
            let params = self.params_on(params, line);
            self.lines_written
                .insert(line, format!("{prefix}::: + {params}"));
        }
    }

    fn container(&mut self, container: &Container, nested: bool) {
        self.container_lines(container, nested);
        self.walk(&container.children, nested);
        for slot in &container.slots {
            self.walk(&slot.children, nested);
        }
    }

    /// A container's own lines: its opener and continuations, its closer and its slot lines; none when recovery made
    /// or closed it, or its opener holds what the forms don't.
    fn container_lines(&mut self, container: &Container, nested: bool) -> Option<()> {
        let opener = container
            .position
            .filter(|_| !container.recovered && !container.auto_closed)?;
        let closer = container.close_position?;
        let (first, last) = opener_lines(container.position, &container.params)?;
        let prefix = self.prefix(first, opener.start.column, nested);
        let written = self.first_line(
            first,
            opener.start.column,
            ":::",
            &container.name,
            &container.params,
            &prefix,
        )?;
        self.lines_written.insert(first, written);
        self.continuations(first, last, &container.params, nested);
        let prefix = self.prefix(closer.start.line, closer.start.column, nested);
        self.lines_written.insert(
            closer.start.line,
            format!("{prefix}::: /{}", container.name),
        );
        for (at, name) in container
            .slots
            .iter()
            .filter_map(|slot| Some((slot.position?, &slot.name)))
        {
            let prefix = self.prefix(at.start.line, at.start.column, nested);
            self.lines_written
                .insert(at.start.line, format!("{prefix}:: #{name}"));
        }
        Some(())
    }

    fn leaf(&mut self, leaf: &Leaf, nested: bool) -> Option<()> {
        let at = leaf.position.filter(|_| !leaf.recovered)?;
        let (first, last) = opener_lines(leaf.position, &leaf.params)?;
        let prefix = self.prefix(first, at.start.column, nested);
        let written = self.first_line(
            first,
            at.start.column,
            "::",
            &leaf.name,
            &leaf.params,
            &prefix,
        )?;
        self.lines_written.insert(first, written);
        self.continuations(first, last, &leaf.params, nested);
        Some(())
    }

    /// An inline component's param list, `{params}` with no space inside it, right after its fallback, when its params
    /// are all on its line.
    fn inline(&mut self, inline: &Leaf) -> Option<()> {
        let at = inline.position.filter(|_| !inline.recovered)?;
        let first_param = inline.params.first()?.position?;
        let on_its_line = inline.params.iter().all(|param| {
            param
                .position
                .is_some_and(|p| p.start.line == at.start.line)
        });
        let written: Vec<char> = self
            .text
            .chars()
            .skip(at.start.offset)
            .take(at.end.offset - at.start.offset)
            .collect();
        let open = (0..first_param.start.offset - at.start.offset)
            .rev()
            .find(|&index| written[index] == '{')
            .filter(|_| on_its_line && written.last() == Some(&'}'))?;
        let params = self.params_on(&inline.params, at.start.line);
        self.spans_written.push((
            (at.start.offset + open, at.end.offset),
            format!("{{{params}}}"),
        ));
        Some(())
    }

    /// A definition fence's info string: its words one space apart, and its param list as a block line's.
    fn definition(&mut self, definition: &Definition) -> Option<()> {
        let at = definition.position?;
        let line = self.line(at.start.line);
        let fence: String = line
            .trim_start()
            .chars()
            .take_while(|c| matches!(c, '`' | '~'))
            .collect();
        let indent: String = line.chars().take_while(|c| *c == ' ').collect();
        let info: String = line
            .trim_start()
            .chars()
            .skip(fence.chars().count())
            .collect();
        let (words, params) = match info.find('{') {
            Some(brace) => (
                &info[..brace],
                format!(" {{{}}}", self.params_on(&definition.params, at.start.line)),
            ),
            None => (info.as_str(), String::new()),
        };
        let words = words.split_whitespace().collect::<Vec<_>>().join(" ");
        self.lines_written
            .insert(at.start.line, format!("{indent}{fence}{words}{params}"));
        Some(())
    }
}
