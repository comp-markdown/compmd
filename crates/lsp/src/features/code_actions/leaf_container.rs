//! `refactor.rewrite`: a leaf into a container and back ([refactorings], decision 3). `:: card[Text] {title="A"}`
//! becomes `::: card {title="A"}`, `Text` and `::: /card`, the fallback the default slot's content, where the
//! component takes a default slot (or has no signature to say). A container whose slots hold one paragraph, all in
//! the default slot, becomes a leaf with that paragraph as its fallback, so nothing written is lost. Params, their
//! continuation lines and `::: +` lines stay as written.
//!
//! [refactorings]: https://github.com/comp-markdown/compmd/blob/main/docs/refactorings.md

use compmd::tree::{Container, Leaf, Node, Param, Position, Signature};
use lsp_types::{CodeAction, CodeActionKind, Range, TextEdit};

use super::{RequestContext, editing};
use crate::features::drawing::Source;

/// The rewrite of the leaf or the container whose component line `range` starts on.
pub(super) fn leaf_container(range: Range, asked: &RequestContext) -> Option<CodeAction> {
    let processor = asked.processor?;
    let line = range.start.line as usize + 1;
    let lines = Lines::new(asked.text);
    let components = processor.components();
    let signature = |name: &str| {
        components
            .groups
            .iter()
            .flat_map(|group| &group.components)
            .find(|component| component.name == name)
            .map(|component| component.signature.clone())
    };
    let (title, (first, last), new_text) = match component_at(&processor.tree().children, line)? {
        Component::Leaf(leaf) => {
            let signature = signature(&leaf.name)?;
            if !takes_default_slot(signature.as_ref()) {
                return None;
            }
            (
                "Turn into a container",
                leaf_lines(leaf)?,
                as_container(leaf, &lines)?,
            )
        }
        Component::Container(container) => (
            "Turn into a leaf",
            container_lines(container)?,
            as_leaf(container, &lines)?,
        ),
    };
    let source = Source::new(asked.text, asked.encoding);
    let edit = TextEdit {
        range: source.to_end((first - 1, 0), last - 1),
        new_text: new_text.join(lines.ending),
    };
    Some(CodeAction {
        title: title.to_owned(),
        kind: Some(CodeActionKind::REFACTOR_REWRITE),
        edit: Some(editing(asked, vec![edit])),
        ..CodeAction::default()
    })
}

/// A leaf or a container, at a line.
pub(super) enum Component<'a> {
    Leaf(&'a Leaf),
    Container(&'a Container),
}

/// The innermost leaf whose lines hold `line` (from 1), or container whose opener or closer is on it.
pub(super) fn component_at(nodes: &[Node], line: usize) -> Option<Component<'_>> {
    nodes.iter().find_map(|node| match node {
        Node::ComponentLeaf(leaf) => leaf_lines(leaf)
            .is_some_and(|(first, last)| (first..=last).contains(&line))
            .then_some(Component::Leaf(leaf)),
        Node::ComponentContainer(container) => {
            let on_its_lines = opener_lines(container.position, &container.params)
                .is_some_and(|(first, last)| (first..=last).contains(&line))
                || container
                    .close_position
                    .is_some_and(|closer| closer.start.line == line);
            if on_its_lines {
                return Some(Component::Container(container));
            }
            component_at(&container.children, line).or_else(|| {
                container
                    .slots
                    .iter()
                    .find_map(|slot| component_at(&slot.children, line))
            })
        }
        other => component_at(other.children(), line),
    })
}

/// Whether a use may have a body: a signature with a default slot, or none, which doesn't say.
fn takes_default_slot(signature: Option<&Signature>) -> bool {
    signature.is_none_or(|signature| {
        signature
            .slots
            .as_ref()
            .is_some_and(|slots| slots.iter().any(|slot| slot.name == "default"))
    })
}

/// The first and last line (from 1) of a component line at `position` with `params`: its continuation lines, which
/// only its params' positions reach, with it.
pub(crate) fn opener_lines(position: Option<Position>, params: &[Param]) -> Option<(usize, usize)> {
    let position = position?;
    let last = params
        .iter()
        .filter_map(|param| param.position)
        .map(|param| param.end.line)
        .fold(position.end.line, usize::max);
    Some((position.start.line, last))
}

/// A leaf's first and last line (from 1), its continuation lines with it.
pub(super) fn leaf_lines(leaf: &Leaf) -> Option<(usize, usize)> {
    opener_lines(leaf.position, &leaf.params)
}

/// A container's lines (from 1), from its opener to its closer; `None` when recovery closed it.
pub(super) fn container_lines(container: &Container) -> Option<(usize, usize)> {
    Some((
        container.position?.start.line,
        container.close_position?.end.line,
    ))
}

/// The lines of `leaf` as a container: its opener (with the leaf's continuation lines), the fallback as the body, and
/// the closer.
fn as_container(leaf: &Leaf, lines: &Lines) -> Option<Vec<String>> {
    let position = leaf.position?;
    let (first_line, last_line) = leaf_lines(leaf)?;
    let first = lines.line(first_line)?;
    let at = position.start.column - 1;
    let prefix: String = first.chars().take(at).collect();
    let after_name = name_end(&first, at + 2, &leaf.name)?;
    let (fallback, after) = bracketed(&first, after_name).unwrap_or((String::new(), after_name));
    let rest: String = first.chars().skip(after).collect();
    let mut written = vec![format!("{prefix}::: {}{rest}", leaf.name)];
    written.extend((first_line + 1..=last_line).filter_map(|line| lines.line(line)));
    if !fallback.trim().is_empty() {
        written.push(format!("{prefix}{fallback}"));
    }
    written.push(format!("{prefix}::: /{}", leaf.name));
    Some(written)
}

/// The lines of `container` as a leaf, when all it holds is one paragraph in its default slot: the opener with the
/// paragraph as its fallback, and its continuation lines.
fn as_leaf(container: &Container, lines: &Lines) -> Option<Vec<String>> {
    if container.slots.iter().any(|slot| !slot.children.is_empty()) {
        return None;
    }
    let [Node::Paragraph(paragraph)] = container.children.as_slice() else {
        return None;
    };
    let span = paragraph.position?;
    let fallback = (span.start.line..=span.end.line)
        .filter_map(|line| lines.line(line))
        .map(|line| line.trim().to_owned())
        .collect::<Vec<_>>()
        .join(" ");
    if !balanced(&fallback) {
        return None;
    }
    let opener = container.position?;
    let (first_line, last_line) = opener_lines(container.position, &container.params)?;
    let first = lines.line(first_line)?;
    let at = opener.start.column - 1;
    let prefix: String = first.chars().take(at).collect();
    let after_name = name_end(&first, at + 3, &container.name)?;
    let rest: String = first.chars().skip(after_name).collect();
    let mut written = vec![format!("{prefix}:: {}[{fallback}]{rest}", container.name)];
    written.extend((first_line + 1..=last_line).filter_map(|line| lines.line(line)));
    Some(written)
}

/// The column just past `name` in `line`, written after the colons that end at `from` and the spaces after them.
pub(crate) fn name_end(line: &str, from: usize, name: &str) -> Option<usize> {
    let spaces = line
        .chars()
        .skip(from)
        .take_while(|c| matches!(c, ' ' | '\t'))
        .count();
    let start = from + spaces;
    let written: String = line
        .chars()
        .skip(start)
        .take(name.chars().count())
        .collect();
    (written == name).then_some(start + name.chars().count())
}

/// The text inside the brackets that open at column `at` of `line`, and the column past them.
pub(crate) fn bracketed(line: &str, at: usize) -> Option<(String, usize)> {
    let chars: Vec<char> = line.chars().collect();
    if chars.get(at) != Some(&'[') {
        return None;
    }
    let mut depth = 0;
    let mut escaped = false;
    for (index, c) in chars.iter().enumerate().skip(at) {
        match c {
            _ if escaped => escaped = false,
            '\\' => escaped = true,
            '[' => depth += 1,
            ']' => {
                depth -= 1;
                if depth == 0 {
                    return Some((chars[at + 1..index].iter().collect(), index + 1));
                }
            }
            _ => {}
        }
    }
    None
}

/// Whether `text`'s brackets, unescaped, close as they open, so it can stand in a fallback's.
fn balanced(text: &str) -> bool {
    let mut depth = 0i32;
    let mut escaped = false;
    for c in text.chars() {
        match c {
            _ if escaped => escaped = false,
            '\\' => escaped = true,
            '[' => depth += 1,
            ']' => {
                depth -= 1;
                if depth < 0 {
                    return false;
                }
            }
            _ => {}
        }
    }
    depth == 0
}

/// A document's lines, and the line end it writes.
struct Lines<'a> {
    lines: Vec<&'a str>,
    ending: &'static str,
}

impl<'a> Lines<'a> {
    fn new(text: &'a str) -> Self {
        Self {
            lines: text.lines().collect(),
            ending: if text.contains("\r\n") { "\r\n" } else { "\n" },
        }
    }

    /// The line `line` (from 1), without its end.
    fn line(&self, line: usize) -> Option<String> {
        self.lines
            .get(line.checked_sub(1)?)
            .map(|line| (*line).to_owned())
    }
}

#[cfg(test)]
mod tests;
