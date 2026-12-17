//! Block nodes, and CompMD's containers, slots and leaves built from the component lines among one parent's
//! children (spec §4, §10.3). A container opens and closes among the children of one CommonMark parent, so it nests
//! with lists and quotes (spec §4.1).

mod component_lines;

use super::Converter;
use super::definitions::CODE;
use super::nesting;
use super::params;
use super::source::right;
use crate::diagnostic::{Code, Diagnostic, Location};
use crate::render::Render;
use crate::tree::{
    Alert, Align, Blockquote, Code as CodeBlock, Container, FootnoteDefinition, Heading, Info,
    Interpolation, Leaf, LinkDefinition, List as ListNode, ListItem, Literal, Math, Node, Param,
    ParamValue, Parent, Point, Position, StringPart, Table, Void, Yaml, start_of,
};
use markdown::mdast;
use std::collections::HashSet;

/// The text alternative a rendered code block takes (spec §7.7).
const ALT: &str = "alt";
/// What a rendered code block shows (spec §7.7).
const RENDER: &str = "render";

/// Where a param starts.
fn param_start(param: &Param) -> Location {
    start_of(param.position)
}

/// A container open around a nested parent, as that parent sees it.
#[derive(Clone)]
pub(super) struct OuterContainer {
    name: String,
    opener: Point,
    /// Whether it opened past the nesting limit (F038), so what is too deep inside it is reported with it.
    too_deep: bool,
}

/// Which containers of the outer parents a closer in a nested parent closed (F032).
type ClosedOuterContainers = HashSet<usize>;

/// A container being built.
struct OpenContainer {
    container: Container,
    opener: Point,
    /// Where each named slot's line is.
    slot_lines: Vec<Point>,
    /// The named slot content goes to now, or the default slot.
    current: Option<usize>,
    /// A closer in a nested list item or quote named it (F032): it closes at its parent's end without F004.
    closed_inside: bool,
    /// For a container opened past the nesting limit (F038), its opener line: it is shown as that text, its content
    /// in its parent, and nests nothing (spec §10.3).
    too_deep: Option<String>,
}

impl OpenContainer {
    fn content(&mut self) -> &mut Vec<Node> {
        match self.current {
            Some(slot) => &mut self.container.slots[slot].children,
            None => &mut self.container.children,
        }
    }
}

/// Who takes the params of a continuation line: the opener or leaf right before it.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Owner {
    Nobody,
    Opener,
    Leaf,
}

/// What building one parent's children keeps track of.
struct Scope<'o> {
    /// The containers open around this parent, outermost first.
    outer: &'o [OuterContainer],
    /// The containers open in this parent, innermost last.
    open: Vec<OpenContainer>,
    out: Vec<Node>,
    closed_outer: ClosedOuterContainers,
    owner: Owner,
    /// The line the previous child ends on, when it is a paragraph (W108).
    paragraph_end: Option<usize>,
}

impl Scope<'_> {
    fn push(&mut self, node: Node) {
        match self.open.last_mut() {
            Some(open) => open.content().push(node),
            None => self.out.push(node),
        }
    }

    fn last_leaf(&mut self) -> Option<&mut Leaf> {
        let last = match self.open.last_mut() {
            Some(open) => open.content().last_mut(),
            None => self.out.last_mut(),
        };
        match last {
            Some(Node::ComponentLeaf(leaf)) => Some(leaf),
            _ => None,
        }
    }

    fn close(&mut self, open: OpenContainer) {
        let mut container = open.container;
        let Some(opener) = open.too_deep else {
            container.auto_closed = container.close_position.is_none();
            return self.push(Node::ComponentContainer(container));
        };
        self.push(text_line(opener, container.position));
        let slots = container.slots.into_iter().flat_map(|slot| slot.children);
        for node in container.children.into_iter().chain(slots) {
            self.push(node);
        }
        if let Some(position) = container.close_position {
            self.push(text_line(
                format!("::: /{}", container.name),
                Some(position),
            ));
        }
    }

    /// The containers open around a parent nested in this one.
    fn nested(&self) -> Vec<OuterContainer> {
        let own = self.open.iter().map(|open| OuterContainer {
            name: open.container.name.clone(),
            opener: open.opener,
            too_deep: open.too_deep.is_some(),
        });
        self.outer.iter().cloned().chain(own).collect()
    }

    /// How deep a block in this parent is nested by containers: those open around the parent and in it.
    fn containers(&self) -> usize {
        self.outer.len() + self.open.len()
    }

    /// Whether a container around this parent, or in it, opened past the nesting limit.
    fn in_too_deep(&self) -> bool {
        self.outer.iter().any(|outer| outer.too_deep)
            || self.open.iter().any(|open| open.too_deep.is_some())
    }
}

/// A line of the document shown as its text: a paragraph.
fn text_line(value: String, position: Option<Position>) -> Node {
    Node::Paragraph(Parent {
        children: vec![Node::Text(Literal { value, position })],
        position,
    })
}

/// Where a unit of the document's blocks starts (incremental processing): the blocks and diagnostics before it.
pub(super) struct Mark {
    pub(super) nodes: usize,
    pub(super) diagnostics: usize,
    pub(super) start: Point,
    /// Where the block before it ends.
    pub(super) after: Point,
}

/// Where the units of the document's blocks start, and where its last block ends.
#[derive(Default)]
pub(super) struct Marks {
    pub(super) starts: Vec<Mark>,
    pub(super) end: Point,
}

/// A component line, as the fork found it.
struct ComponentLine {
    text: Vec<char>,
    position: Option<Position>,
    start: Point,
}

impl Converter<'_, '_> {
    /// The children of one parent, which ends at `end`, with the containers in `outer` open around it. Returns them
    /// and which of `outer` a closer in them closed. With `marks`, notes where each unit of them starts: a unit ends
    /// where a blank line follows and no container is open, unless a continuation line comes next.
    pub(super) fn blocks(
        &mut self,
        nodes: Vec<mdast::Node>,
        end: Point,
        outer: &[OuterContainer],
        mut marks: Option<&mut Marks>,
    ) -> (Vec<Node>, ClosedOuterContainers) {
        let mut scope = Scope {
            outer,
            open: Vec::new(),
            out: Vec::new(),
            closed_outer: ClosedOuterContainers::new(),
            owner: Owner::Nobody,
            paragraph_end: None,
        };
        let mut before: Option<&markdown::unist::Point> = None;
        let positions: Vec<Option<markdown::unist::Position>> =
            nodes.iter().map(|node| node.position().cloned()).collect();
        for (node, position) in nodes.into_iter().zip(&positions) {
            if let (Some(marks), Some(position)) = (marks.as_deref_mut(), position) {
                let starts = before.is_none_or(|before| {
                    scope.open.is_empty()
                        && blank_between(self.source.text(), before.offset, position.start.offset)
                        && !is_continuation(&node)
                });
                if starts {
                    let start = self.source.point(position.start.offset);
                    marks.starts.push(Mark {
                        nodes: scope.out.len(),
                        diagnostics: self.diagnostics.len(),
                        start,
                        after: before.map_or(start, |before| self.source.point(before.offset)),
                    });
                }
                marks.end = self.source.point(position.end.offset);
                before = Some(&position.end);
            }
            if let mdast::Node::CompmdRaw(raw) = node {
                let position = self.source.position(raw.position.as_ref());
                let line = ComponentLine {
                    text: raw.value.chars().collect(),
                    start: position.map_or(end, |position| position.start),
                    position,
                };
                scope.owner = self.component_line(&line, &mut scope);
                scope.paragraph_end = None;
                continue;
            }
            let paragraph_end = matches!(node, mdast::Node::Paragraph(_))
                .then(|| {
                    node.position()
                        .map(|position| self.source.point(position.end.offset).line)
                })
                .flatten();
            let nested = scope.nested();
            let (converted, closed) = self.block(node, &nested);
            for index in closed {
                match index.checked_sub(outer.len()) {
                    Some(own) => scope.open[own].closed_inside = true,
                    None => {
                        scope.closed_outer.insert(index);
                    }
                }
            }
            if let Some(converted) = converted {
                scope.push(converted);
            }
            scope.owner = Owner::Nobody;
            scope.paragraph_end = paragraph_end;
        }
        while let Some(open) = scope.open.pop() {
            if !open.closed_inside {
                self.diagnostics.push(
                    Diagnostic::new(
                        Code::F004,
                        open.opener.into(),
                        format!("`::: {}` isn't closed", open.container.name),
                    )
                    .with_related(Location::from(end), "closed here"),
                );
            }
            scope.close(open);
        }
        (scope.out, scope.closed_outer)
    }

    /// One block, with the containers in `outer` open around it; shown as its text, F038, when they and the blocks
    /// around it nest it too deep (spec §8.5).
    fn block(
        &mut self,
        node: mdast::Node,
        outer: &[OuterContainer],
    ) -> (Option<Node>, ClosedOuterContainers) {
        if nesting::too_deep(&node, self.depth + outer.len()) {
            let range = node
                .position()
                .map(|position| position.start.offset..position.end.offset);
            if let Some(range) = range {
                self.cut.retain(|offset| !range.contains(offset));
                if !outer.iter().any(|outer| outer.too_deep) {
                    let at = self.source.point(range.start);
                    self.too_deep(at);
                }
            }
            return (
                self.leaf_block(nesting::plain(node)),
                ClosedOuterContainers::new(),
            );
        }
        let nests = nesting::nests(&node);
        self.depth += usize::from(nests);
        let converted = self.nested_block(node, outer);
        self.depth -= usize::from(nests);
        converted
    }

    /// One block within the nesting limit, with the containers in `outer` open around it.
    fn nested_block(
        &mut self,
        node: mdast::Node,
        outer: &[OuterContainer],
    ) -> (Option<Node>, ClosedOuterContainers) {
        let mut closed = ClosedOuterContainers::new();
        let mut children =
            |this: &mut Self, nodes: Vec<mdast::Node>, position: Option<Position>| {
                let end = position.map_or(super::START, |position| position.end);
                let (children, inner) = this.blocks(nodes, end, outer, None);
                closed.extend(inner);
                children
            };
        let node = match node {
            mdast::Node::Blockquote(quote) => {
                let position = self.source.position(quote.position.as_ref());
                let mut blockquote = Blockquote {
                    children: children(self, quote.children, position),
                    alert: None,
                    position,
                };
                if !self.syntax.plain_markdown {
                    mark_alert(&mut blockquote);
                }
                Node::Blockquote(blockquote)
            }
            mdast::Node::List(list) => {
                let mut items = Vec::new();
                for item in list.children {
                    let (item, inner) = self.block(item, outer);
                    closed.extend(inner);
                    items.extend(item);
                }
                Node::List(ListNode {
                    ordered: list.ordered,
                    start: list.start,
                    spread: list.spread,
                    children: items,
                    position: self.source.position(list.position.as_ref()),
                })
            }
            mdast::Node::ListItem(item) => {
                let position = self.source.position(item.position.as_ref());
                Node::ListItem(ListItem {
                    spread: item.spread,
                    checked: item.checked,
                    children: children(self, item.children, position),
                    position,
                })
            }
            mdast::Node::FootnoteDefinition(footnote) => {
                let position = self.source.position(footnote.position.as_ref());
                Node::FootnoteDefinition(FootnoteDefinition {
                    identifier: footnote.identifier,
                    label: footnote.label,
                    children: children(self, footnote.children, position),
                    position,
                })
            }
            other => return (self.leaf_block(other), closed),
        };
        (Some(node), closed)
    }

    /// A block that holds no blocks.
    fn leaf_block(&mut self, node: mdast::Node) -> Option<Node> {
        Some(match node {
            mdast::Node::Paragraph(paragraph) => {
                let position = self.source.position(paragraph.position.as_ref());
                let children = self.inlines(paragraph.children, false);
                match &children[..] {
                    [Node::Interpolation(only)] if !self.syntax.plain_markdown => {
                        Node::Interpolation(Interpolation {
                            path: only.path.clone(),
                            block: true,
                            position,
                        })
                    }
                    _ => Node::Paragraph(Parent { children, position }),
                }
            }
            mdast::Node::Heading(heading) => Node::Heading(Heading {
                depth: heading.depth,
                children: self.inlines(heading.children, false),
                position: self.source.position(heading.position.as_ref()),
            }),
            mdast::Node::Code(code) => return Some(self.code(code)),
            mdast::Node::Math(math) => Node::Math(Math {
                meta: math.meta,
                value: math.value,
                position: self.source.position(math.position.as_ref()),
            }),
            mdast::Node::Html(html) => {
                let position = self.source.position(html.position.as_ref());
                if !self.syntax.plain_markdown {
                    self.component_lines_in_html(&html.value, position);
                }
                Node::Html(Literal {
                    value: html.value,
                    position,
                })
            }
            mdast::Node::Table(table) => Node::Table(Table {
                align: table.align.into_iter().map(align).collect(),
                children: self.leaf_blocks(table.children),
                position: self.source.position(table.position.as_ref()),
            }),
            mdast::Node::TableRow(row) => Node::TableRow(Parent {
                children: self.leaf_blocks(row.children),
                position: self.source.position(row.position.as_ref()),
            }),
            mdast::Node::TableCell(cell) => Node::TableCell(Parent {
                children: self.inlines(cell.children, true),
                position: self.source.position(cell.position.as_ref()),
            }),
            mdast::Node::Definition(definition) => Node::Definition(LinkDefinition {
                url_parts: self.url_parts(&definition.url),
                identifier: definition.identifier,
                label: definition.label,
                url: definition.url,
                title: definition.title,
                position: self.source.position(definition.position.as_ref()),
            }),
            mdast::Node::ThematicBreak(rule) => Node::ThematicBreak(Void {
                position: self.source.position(rule.position.as_ref()),
            }),
            mdast::Node::Yaml(yaml) => Node::Yaml(Yaml {
                value: yaml.value,
                parsed: self.frontmatter.take(),
                position: self.source.position(yaml.position.as_ref()),
            }),
            mdast::Node::Toml(toml) => Node::Toml(Yaml {
                value: toml.value,
                parsed: self.frontmatter.take(),
                position: self.source.position(toml.position.as_ref()),
            }),
            other => return self.inline(other, false),
        })
    }

    fn leaf_blocks(&mut self, nodes: Vec<mdast::Node>) -> Vec<Node> {
        nodes
            .into_iter()
            .filter_map(|node| self.leaf_block(node))
            .collect()
    }

    /// A fenced code block: a component definition when its info string has `component=` (spec §7), display math
    /// when its language is `math` (spec §2.3).
    fn code(&mut self, code: mdast::Code) -> Node {
        let position = self.source.position(code.position.as_ref());
        let mut info = None;
        if !self.syntax.plain_markdown {
            if let Some(definition) = self.definition(&code, position) {
                return definition;
            }
            if code.lang.as_deref() == Some("math") {
                return Node::Math(Math {
                    meta: None,
                    value: code.value,
                    position,
                });
            }
            if let Some(lang) = code.lang.as_deref() {
                // A ` ```compmd ` block is source unless it says otherwise; a code renderer draws its blocks.
                let default = if lang == "compmd" {
                    Render::Source
                } else {
                    Render::Output
                };
                info = Some(self.info(&code.value, position, default));
            }
        }
        Node::Code(CodeBlock {
            lang: code.lang,
            meta: code.meta,
            value: code.value,
            position,
            info,
        })
    }

    /// The block at `position`, whose text is `text`, as a code renderer's invocation (spec §7.7): its text as `code`,
    /// the param list after its language, `alt` and `render`, which is `default` when it doesn't say. What is wrong with
    /// them is kept, not reported: the block is content unless a code renderer renders it, or it is an example.
    fn info(&mut self, text: &str, position: Option<Position>, default: Render) -> Info {
        let before = self.diagnostics.len();
        let mut params = Vec::new();
        let start = position.map_or(super::START, |position| position.start);
        let (line, line_start) = self.source.line(start.line).unwrap_or(("", start));
        let chars: Vec<char> = line.chars().collect();
        if let Some(brace) = chars.iter().position(|c| *c == '{') {
            let list = params::braced(&chars, brace);
            self.add_params_at(&mut params, list, |index| right(line_start, index));
        }
        let mut problems = self.diagnostics.split_off(before);
        let mut alt = None;
        let mut render = default;
        params.retain(|param| match param.key.as_deref() {
            Some(CODE) => {
                problems.push(Diagnostic::new(
                    Code::F017,
                    param_start(param),
                    "`code` is the block's text, so it can't be given here; ignored",
                ));
                false
            }
            Some(ALT) => {
                match param.value {
                    ParamValue::Bare(_) | ParamValue::String(_) => alt = Some(param.clone()),
                    _ => problems.push(Diagnostic::new(
                        Code::F009,
                        param_start(param),
                        "`alt` is text: write it bare or quoted; ignored",
                    )),
                }
                false
            }
            Some(RENDER) => {
                match &param.value {
                    ParamValue::Bare(name) if let Some(value) = Render::from_name(name) => {
                        render = value;
                    }
                    _ => problems.push(Diagnostic::new(
                        Code::F009,
                        param_start(param),
                        "`render` is `output`, `source` or `both`, written bare; ignored",
                    )),
                }
                false
            }
            _ => true,
        });
        params.insert(
            0,
            Param {
                key: Some(CODE.to_string()),
                breakpoint: None,
                value: ParamValue::String(vec![StringPart::Text(Literal {
                    value: text.to_string(),
                    position: None,
                })]),
                position: None,
            },
        );
        Info {
            params,
            alt,
            render,
            problems,
        }
    }

    /// W116: a line inside an HTML block that starts with `::` is HTML, not a component line (spec §3.2).
    fn component_lines_in_html(&mut self, html: &str, position: Option<Position>) {
        let start = position.map_or(super::START, |position| position.start);
        for (i, line) in html.split('\n').enumerate().skip(1) {
            let indent = line.bytes().take_while(|b| *b == b' ').count();
            if indent <= 3 && line[indent..].starts_with("::") {
                self.diagnose(
                    Code::W116,
                    Location::new(start.line + i, indent + 1),
                    "this line is part of the HTML block above it, not a component line; put a blank line before it",
                );
            }
        }
    }
}

/// Whether the text between byte `from` and byte `to` is white space with a blank line in it.
fn blank_between(text: &str, from: usize, to: usize) -> bool {
    let gap = &text[from..to];
    let endings =
        gap.matches('\n').count() + gap.matches('\r').count() - gap.matches("\r\n").count();
    endings >= 2 && gap.chars().all(char::is_whitespace)
}

/// Whether `node` is a continuation line, `::: + params`, which belongs with the component line before it.
fn is_continuation(node: &mdast::Node) -> bool {
    matches!(node, mdast::Node::CompmdRaw(raw) if raw.value.strip_prefix(":::").is_some_and(|rest| rest.trim_start_matches([' ', '\t']).starts_with('+')))
}

fn align(kind: mdast::AlignKind) -> Option<Align> {
    match kind {
        mdast::AlignKind::Left => Some(Align::Left),
        mdast::AlignKind::Right => Some(Align::Right),
        mdast::AlignKind::Center => Some(Align::Center),
        mdast::AlignKind::None => None,
    }
}

/// `> [!NOTE]` on a quote's first line makes it an alert, without that line (spec §2.3).
fn mark_alert(quote: &mut Blockquote) {
    let Some(Node::Paragraph(first)) = quote.children.first_mut() else {
        return;
    };
    let Some(Node::Text(text)) = first.children.first_mut() else {
        return;
    };
    let Some((alert, marker_len)) = alert_marker(&text.value) else {
        return;
    };
    let rest = &text.value[marker_len..];
    if rest.is_empty() {
        first.children.remove(0);
    } else {
        if let Some(position) = &mut text.position {
            position.start = Point {
                line: position.start.line + 1,
                column: 1,
                offset: position.start.offset + text.value[..marker_len].chars().count(),
            };
        }
        text.value = rest.to_string();
    }
    if first.children.is_empty() {
        quote.children.remove(0);
    }
    quote.alert = Some(alert);
}

/// The byte offset of each alert's marker in `node`, at any depth: the text `[!TYPE]` that [`mark_alert`] takes from a
/// quote's first line, as the fork's mdast has it.
pub(super) fn alert_markers(node: &mdast::Node, found: &mut Vec<usize>) {
    if let mdast::Node::Blockquote(quote) = node
        && let Some(mdast::Node::Paragraph(first)) = quote.children.first()
        && let Some(mdast::Node::Text(text)) = first.children.first()
        && alert_marker(&text.value).is_some()
        && let Some(position) = &text.position
    {
        found.push(position.start.offset);
    }
    for child in node.children().into_iter().flatten() {
        alert_markers(child, found);
    }
}

/// The alert `[!TYPE]` that starts `text` alone on its line, and the bytes it takes with its line ending: `\n`, `\r\n`
/// or `\r`, each a line ending in CommonMark.
fn alert_marker(text: &str) -> Option<(Alert, usize)> {
    let name_end = text.strip_prefix("[!")?.find(']')? + 2;
    let alert = match text[2..name_end].to_ascii_lowercase().as_str() {
        "note" => Alert::Note,
        "tip" => Alert::Tip,
        "important" => Alert::Important,
        "warning" => Alert::Warning,
        "caution" => Alert::Caution,
        _ => return None,
    };
    let after = &text[name_end + 1..];
    let spaces = after.len() - after.trim_start_matches([' ', '\t']).len();
    let rest = &after[spaces..];
    let ending = match rest.as_bytes() {
        [] => 0,
        [b'\r', b'\n', ..] => 2,
        [b'\n' | b'\r', ..] => 1,
        _ => return None,
    };
    Some((alert, name_end + 1 + spaces + ending))
}

#[cfg(test)]
mod tests;
