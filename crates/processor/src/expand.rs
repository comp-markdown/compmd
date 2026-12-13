//! Stage 4b, evaluating (spec §8, §9, §11, §12.3): the expanded tree. Every `compmd` definition, `if`, `each`,
//! `value` and interpolation is replaced by what it produces; `box`, the input components and host-language
//! components stay as nodes, their params evaluated. Then the layout checks (W114, W119) run on the result.
//!
//! What validating refused is treated as absent (spec §10.3), and not reported again: a refused param is not given,
//! an unknown path is shown as written, a component that can't render renders its fallback.

mod anchors;
mod blocks;
mod components;
mod contrast;
mod controls;
mod destinations;
mod env;
mod flow;
mod fonts;
mod image_box;
mod layout;
mod limits;
mod origins;
mod params;
mod text;

use crate::cel::{Error, Program, Value, Values};
use crate::context::RenderContext;
use crate::diagnostic::{Code, Diagnostic, Location, Mode, Stage};
use crate::evaluations::{Evaluation, Evaluations};
use crate::expanded::{self, Content, Root};
use crate::lines::Lines;
use crate::load::LoadedData;
use crate::md::Md;
use crate::resolve::{DocumentId, Renderer, Resolution};
use crate::tree::{self, Move, Node};
use crate::validate::ValidationReport;
use crate::validate::scope::Scope;
use crate::validate::universal::Universal;
pub(crate) use blocks::splice;
use blocks::{Block, rooted};
use env::Env;
pub(crate) use limits::LimitUsage;
use std::collections::HashMap;
use std::ops;
use std::rc::Rc;

/// The size of the expanded tree every processor renders (spec §8.5).
pub const LIMIT: usize = 100_000;

/// The iterations and invocations every processor does in one expansion (spec §8.5).
pub const WORK: usize = 1_000_000;

/// What expanding needs besides the document, its data and the render context.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct Options {
    /// Whether every expanded node gets its `origin` (the `origins` feature, spec §12.3).
    pub origins: bool,
    /// The most nodes the expanded tree may have; beyond it, F034 (spec §8.5).
    pub limit: usize,
    /// The most iterations (of `each` and template slots) and invocations (of components, `each` and template
    /// slots among them) expanding may do; beyond it, F034 (spec §8.5).
    pub work: usize,
    /// Whether errors fail the result (spec §10.1): [`Processor::failed`](crate::Processor#method.failed).
    pub mode: Mode,
    /// Whether the examples of the processed document's definitions are in the expanded tree, each where its
    /// definition is written, as a tool shows them (spec §7.3, §12.3): a preview, the Developer Tools.
    pub definition_examples: bool,
    /// Whether the expanded root lists the examples of the components the processed document uses that other
    /// documents define, by the name it gives each (`componentExamples`, spec §12.3), as a tool's list of components
    /// shows them.
    pub component_examples: bool,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            origins: false,
            limit: LIMIT,
            work: WORK,
            mode: Mode::default(),
            definition_examples: false,
            component_examples: false,
        }
    }
}

/// The result of expanding: the expanded tree and the diagnostics of stage 4b.
#[derive(Clone, Debug)]
pub(crate) struct ExpansionResult {
    /// The expanded tree.
    pub(crate) root: Root,
    /// The diagnostics of stage 4b.
    pub(crate) diagnostics: Vec<Diagnostic>,
    /// What each top-level block of the processed document gave, so that an edit expands only the blocks it
    /// changes; `None` when text that two blocks gave was joined, which an edit can't take apart.
    pub(crate) blocks: Option<Vec<Block>>,
    /// What the expansion replaced in the expanded tree before it: `None` when it replaced all of it.
    pub(crate) replaced: Option<ReplacedNodes>,
    /// The interpolations and expressions written in the processed document that it evaluated, in written order.
    pub(crate) evaluations: Vec<Evaluation>,
    /// What it spent of its limits.
    pub(crate) used: LimitUsage,
}

/// The top-level nodes of an expanded tree that an edit replaced, how many replace them, and how far the nodes after
/// them moved.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct ReplacedNodes {
    pub(crate) nodes: ops::Range<usize>,
    pub(crate) inserted: usize,
    pub(crate) by: Move,
}

impl ReplacedNodes {
    /// It, widened through the top-level node `last` of the tree after it when that node is past what it inserted: a
    /// node an edit changed though it expanded the same, as a heading whose anchor a new heading before it took.
    fn through(self, last: Option<usize>) -> Self {
        let end = self.nodes.start + self.inserted;
        match last {
            Some(last) if last >= end => {
                let more = last + 1 - end;
                Self {
                    nodes: self.nodes.start..self.nodes.end + more,
                    inserted: self.inserted + more,
                    by: self.by,
                }
            }
            _ => self,
        }
    }
}

/// A diagnostic evaluating found, with its code, document and place when it is reported once (spec §10.4).
#[derive(Clone, Debug)]
struct Report {
    once: Option<(Code, DocumentId, Location)>,
    diagnostic: Diagnostic,
}

/// Expands a document, stage 4b of spec §11: the expanded tree of `resolved`'s processed document, with what
/// `validated` refused left out, `loaded`'s inputs and data, and `context`'s time and zone.
pub(crate) fn expand(
    resolved: &Resolution,
    validated: &ValidationReport,
    loaded: &LoadedData,
    context: &RenderContext,
    options: &Options,
) -> ExpansionResult {
    let mut expander = Expander::new(resolved, validated, loaded, context, options);
    let env = Env::document(&expander, resolved.main);
    let mut children = Vec::new();
    let mut blocks = Vec::new();
    for block in &resolved.document(resolved.main).root.children {
        let (nodes, given) = expander.block(block, &env);
        children.extend(nodes);
        blocks.push(given);
    }
    rooted(resolved, children, blocks, loaded, None, expander.used())
}

/// Expands one document.
struct Expander<'r> {
    resolved: &'r Resolution,
    validated: &'r ValidationReport,
    options: &'r Options,
    /// Each document's `md`, without `loop`, and its `md.` functions.
    md: HashMap<DocumentId, (Value, Md<'r>)>,
    /// Each document's lines, for where in it an interpolation's path is.
    lines: HashMap<DocumentId, Lines<'r>>,
    /// The programs of the paths and defaults this render evaluates; validating keeps those of expressions.
    programs: HashMap<String, Result<Rc<Program>, Error>>,
    /// The depth of the last heading expanded, in output order, which relative headings follow (spec §7.2).
    last_heading: u8,
    /// Whether `last_heading` is still the one the block being expanded started with, and whether the block read it
    /// while it was.
    heading_kept: bool,
    heading_read: bool,
    /// The nodes made so far, against the limit.
    made: usize,
    /// The iterations and invocations done so far, against the work limit.
    worked: usize,
    /// The invocations under way, against the nesting limit (spec §8.5); and whether one crossed it, so the
    /// invocations in what it renders instead aren't reported again.
    invocations: usize,
    too_deep: bool,
    /// The expansions under way (`each`, template slots, invocations), innermost last, with where each is; and,
    /// once the limit is crossed, how many were under way then.
    expanding: Vec<(DocumentId, Location)>,
    crossed: Option<usize>,
    /// What evaluating the block being expanded reported.
    reports: Vec<Report>,
    /// What the block being expanded evaluated that is written in the processed document.
    evaluations: Evaluations,
    /// The expanded roots of the processed document's examples, by where each fence starts.
    examples: &'r HashMap<usize, Root>,
}

impl<'r> Expander<'r> {
    fn new(
        resolved: &'r Resolution,
        validated: &'r ValidationReport,
        loaded: &'r LoadedData,
        context: &'r RenderContext,
        options: &'r Options,
    ) -> Self {
        let md = resolved
            .ids()
            .map(|id| {
                let document = resolved.document(id);
                let settings = &document.settings;
                let mut md = context.md(settings).data(loaded.data(id));
                if id == resolved.main {
                    md = md.input(&loaded.inputs);
                }
                let functions = context
                    .functions(settings)
                    .with_functions(Rc::clone(&document.functions));
                (id, (md.into(), functions))
            })
            .collect();
        let lines = resolved
            .ids()
            .map(|id| (id, resolved.document(id).lines()))
            .collect();
        Self {
            resolved,
            validated,
            options,
            md,
            lines,
            programs: HashMap::new(),
            last_heading: 0,
            heading_kept: true,
            heading_read: false,
            made: 0,
            worked: 0,
            invocations: 0,
            too_deep: false,
            expanding: Vec::new(),
            crossed: None,
            reports: Vec::new(),
            evaluations: Evaluations::default(),
            examples: &loaded.examples,
        }
    }

    /// The depth of the last heading, which a body with relative headings reads.
    fn heading_depth(&mut self) -> u8 {
        self.heading_read |= self.heading_kept;
        self.last_heading
    }

    /// `md` of the document `id`.
    fn md(&self, id: DocumentId) -> Value {
        self.md[&id].0.clone()
    }

    /// The variables a document's body starts with: its `md`.
    fn values(&self, id: DocumentId) -> Values {
        Values::default().with("md", self.md(id))
    }

    /// What a document's body sees.
    fn scope(&self, id: DocumentId) -> Scope<'r> {
        Scope::body(self.resolved, id)
    }

    /// Evaluates an expression written in `env`'s document, with the program validating parsed; interpolation paths
    /// and declared defaults, which validating doesn't parse, are parsed here once.
    fn evaluate(&mut self, source: &str, env: &Env) -> Result<Value, Error> {
        let program = match self.validated.program(source) {
            Some(program) => Rc::clone(program),
            None => self
                .programs
                .entry(source.to_string())
                .or_insert_with(|| Program::parse(source).map(Rc::new))
                .clone()?,
        };
        program.evaluate(&env.values, &self.md[&env.document].1)
    }

    /// Records what an interpolation or an expression written `at` in `env`'s document gave, `None` when it failed,
    /// when that document is the processed one.
    fn evaluated_at(&mut self, env: &Env, at: Location, value: Option<&Value>) {
        if env.document == self.resolved.main {
            self.evaluations.record(at, value);
        }
    }

    /// Reports a diagnostic found in `env`'s document, once per code and place.
    fn report(&mut self, code: Code, env: &Env, at: Location, message: impl Into<String>) {
        self.reports.push(Report {
            once: Some((code, env.document, at)),
            diagnostic: Diagnostic::new(code, at, message)
                .in_stage(Stage::Evaluate)
                .in_file(self.resolved.file(env.document)),
        });
    }

    /// A list of nodes expanded, adjacent text joined.
    fn list(&mut self, nodes: &'r [Node], env: &Env<'r>) -> Vec<expanded::Node> {
        let mut out = Vec::new();
        for node in nodes {
            self.node(node, env, &mut out);
        }
        text::joined(out)
    }

    /// Inline nodes expanded without joining text, as a fallback keeps them.
    fn inline(&mut self, nodes: &'r [Node], env: &Env<'r>) -> Vec<expanded::Node> {
        let mut out = Vec::new();
        for node in nodes {
            self.node(node, env, &mut out);
        }
        out
    }

    /// A node expanded into `out`: what it produces, or for an mdast node, itself with its children expanded and a
    /// heading at its computed depth.
    fn node(&mut self, node: &'r Node, env: &Env<'r>, out: &mut Vec<expanded::Node>) {
        let content = match node {
            Node::ComponentDefinition(tree::Definition { signature, .. })
            | Node::ComponentSignature(tree::SignatureFence { signature, .. }) => {
                return self.definition_examples(signature.as_ref(), node, env, out);
            }
            Node::Yaml(_)
            | Node::Toml(_)
            | Node::ComponentSlot(_)
            | Node::FunctionDefinition(_) => {
                return;
            }
            Node::Interpolation(interpolation) => {
                return self.interpolation(interpolation, env, out);
            }
            Node::ComponentContainer(container) => {
                let invocation = components::Invocation::container(node, container);
                return self.component(invocation, env, out);
            }
            Node::ComponentLeaf(leaf) => {
                return self.component(components::Invocation::leaf(node, leaf), env, out);
            }
            Node::ComponentInline(leaf) => {
                return self.component(components::Invocation::inline(node, leaf), env, out);
            }
            Node::Link(link) => return self.link(link, node, env, out),
            Node::Image(image) => return self.image(image, node, env, out),
            Node::Blockquote(quote) => Content::Blockquote(tree::Blockquote {
                children: self.list(&quote.children, env),
                alert: quote.alert,
                position: None,
            }),
            Node::Break(_) => Content::Break(tree::Void::default()),
            Node::Code(code) => match self.code(node, code, env) {
                Ok(content) => content,
                Err(invocation) => return self.component(invocation, env, out),
            },
            Node::Definition(definition) => {
                Content::Definition(self.definition(definition, node, env))
            }
            Node::Delete(delete) => Content::Delete(self.parent(&delete.children, env)),
            Node::Emphasis(emphasis) => Content::Emphasis(self.parent(&emphasis.children, env)),
            Node::FootnoteDefinition(footnote) => {
                Content::FootnoteDefinition(self.footnote(footnote, env))
            }
            Node::FootnoteReference(reference) => Content::FootnoteReference(tree::Reference {
                position: None,
                ..reference.clone()
            }),
            Node::Heading(heading) => Content::Heading(self.heading(heading, env)),
            Node::Html(html) => Content::Html(literal(&html.value)),
            Node::ImageReference(image) => Content::ImageReference(tree::ImageReference {
                position: None,
                ..image.clone()
            }),
            Node::InlineCode(code) => Content::InlineCode(literal(&code.value)),
            Node::InlineMath(math) => Content::InlineMath(literal(&math.value)),
            Node::LinkReference(link) => Content::LinkReference(tree::LinkReference {
                children: self.list(&link.children, env),
                reference_type: link.reference_type,
                identifier: link.identifier.clone(),
                label: link.label.clone(),
                position: None,
            }),
            Node::List(list) => Content::List(tree::List {
                ordered: list.ordered,
                start: list.start,
                spread: list.spread,
                children: self.list(&list.children, env),
                position: None,
            }),
            Node::ListItem(item) => Content::ListItem(tree::ListItem {
                spread: item.spread,
                checked: item.checked,
                children: self.list(&item.children, env),
                position: None,
            }),
            Node::Math(math) => Content::Math(tree::Math {
                position: None,
                ..math.clone()
            }),
            Node::Paragraph(paragraph) => Content::Paragraph(self.parent(&paragraph.children, env)),
            Node::Strong(strong) => Content::Strong(self.parent(&strong.children, env)),
            Node::Table(table) => Content::Table(tree::Table {
                align: table.align.clone(),
                children: self.list(&table.children, env),
                position: None,
            }),
            Node::TableCell(cell) => Content::TableCell(self.parent(&cell.children, env)),
            Node::TableRow(row) => Content::TableRow(self.parent(&row.children, env)),
            Node::Text(text) => Content::Text(literal(&text.value)),
            Node::ThematicBreak(_) => Content::ThematicBreak(tree::Void::default()),
            Node::WikiLink(link) => Content::WikiLink(tree::WikiLink {
                position: None,
                ..link.clone()
            }),
        };
        let made = self.made(content, origins::origin_of(node, env));
        out.push(made);
    }

    /// A footnote definition with its content expanded.
    fn footnote(
        &mut self,
        footnote: &'r tree::FootnoteDefinition,
        env: &Env<'r>,
    ) -> tree::FootnoteDefinition<expanded::Node> {
        tree::FootnoteDefinition {
            identifier: footnote.identifier.clone(),
            label: footnote.label.clone(),
            children: self.list(&footnote.children, env),
            position: None,
        }
    }

    /// A code block: as the invocation of the code renderer that draws it (spec §7.7), unless it is `render=source`;
    /// an example (spec §7.8); or a code block.
    fn code(
        &mut self,
        node: &'r Node,
        code: &'r tree::Code,
        env: &Env<'r>,
    ) -> Result<Content, components::Invocation<'r>> {
        match (self.renderer(code, env), code.info.as_ref()) {
            (Some(_), Some(info)) if !info.render.draws() => Ok(Content::Code(expanded::Code {
                render: Some(info.render),
                ..plain_code(code)
            })),
            (Some(name), _) => Err(components::Invocation::code(node, code, name)),
            (None, _) => Ok(self
                .example(code, env)
                .unwrap_or_else(|| Content::Code(plain_code(code)))),
        }
    }

    /// `code` as an example (spec §7.8), when it is one of the processed document's: what it shows, its box's params,
    /// and its expanded root.
    fn example(&mut self, code: &'r tree::Code, env: &Env<'r>) -> Option<Content> {
        let info = code.info.as_ref()?;
        if code.lang.as_deref() != Some("compmd")
            || env.document != self.resolved.main
            || !info.render.draws()
        {
            return None;
        }
        let root = self.examples.get(&code.position?.start.offset)?;
        let given: Vec<&'r tree::Param> = info
            .params
            .iter()
            .filter(|param| {
                let key = params::key_of(param);
                (key == "class" || key == "id" || Universal::from_name(key).is_some())
                    && !self.validated.refuses_param(env.document, param)
            })
            .collect();
        let evaluated = self.evaluated(&given, None, env);
        Some(Content::Code(expanded::Code {
            render: Some(info.render),
            params: params::boxed(Vec::new(), evaluated),
            document: Some(Box::new(root.clone())),
            ..plain_code(code)
        }))
    }

    /// The examples of a definition or signature fence of the processed document, `node`, each an example where the
    /// fence is, when the options ask for them (spec §7.3, §12.3); nothing otherwise, as a definition renders nothing.
    fn definition_examples(
        &mut self,
        signature: Option<&'r tree::Signature>,
        node: &'r Node,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        if !self.options.definition_examples || env.document != self.resolved.main {
            return;
        }
        let starts = &self.resolved.document(env.document).line_starts;
        for example in signature.iter().flat_map(|signature| signature.examples()) {
            let Some(root) = example
                .at
                .and_then(|at| Some(starts.start(at.line)? + at.column - 1))
                .and_then(|offset| self.examples.get(&offset))
            else {
                continue;
            };
            let content = Content::Code(expanded::Code {
                lang: Some("compmd".to_string()),
                meta: None,
                value: example.source.clone(),
                component: None,
                alt: None,
                render: Some(crate::render::Render::Both),
                params: Vec::new(),
                document: Some(Box::new(root.clone())),
            });
            let made = self.made(content, origins::origin_of(node, env));
            out.push(made);
        }
    }

    /// The name of the code renderer that renders `code` in `env`'s document, when one alone does (spec §7.7).
    fn renderer(&self, code: &tree::Code, env: &Env<'r>) -> Option<&'r str> {
        code.info.as_ref()?;
        let renderers = &self.resolved.document(env.document).renderers;
        match renderers.get(code.lang.as_deref()?)? {
            Renderer::Component(name, _) => Some(name),
            Renderer::Ambiguous(_) => None,
        }
    }

    /// A link reference definition, its URL's interpolations filled in; empty when they would give it a scheme it
    /// may not have (W109).
    fn definition(
        &mut self,
        definition: &tree::LinkDefinition,
        node: &Node,
        env: &Env<'r>,
    ) -> tree::LinkDefinition {
        tree::LinkDefinition {
            url: self
                .checked_url(&definition.url, definition.url_parts.as_deref(), node, env)
                .unwrap_or_default(),
            url_parts: None,
            position: None,
            ..definition.clone()
        }
    }

    /// A node with children and nothing else, its children expanded.
    fn parent(&mut self, children: &'r [Node], env: &Env<'r>) -> tree::Parent<expanded::Node> {
        tree::Parent {
            children: self.list(children, env),
            position: None,
        }
    }

    /// A heading at its computed depth: in a body with relative headings, below the heading the invocation is under
    /// (spec §7.2). Relative headings after it follow it. Its anchor is given once its root is whole, since it
    /// depends on the headings before it ([`anchors`]).
    fn heading(&mut self, heading: &'r tree::Heading, env: &Env<'r>) -> expanded::Heading {
        let depth = env
            .shift
            .map_or(heading.depth, |base| (base + heading.depth).min(6));
        let children = self.list(&heading.children, env);
        self.last_heading = depth;
        self.heading_kept = false;
        expanded::Heading {
            depth,
            anchor: String::new(),
            children,
        }
    }
}

/// A text-only node.
fn literal(value: &str) -> tree::Literal {
    tree::Literal {
        value: value.to_string(),
        position: None,
    }
}

/// A code block as content, as no code renderer renders it.
fn plain_code(code: &tree::Code) -> expanded::Code {
    expanded::Code {
        lang: code.lang.clone(),
        meta: code.meta.clone(),
        value: code.value.clone(),
        component: None,
        alt: None,
        render: None,
        params: Vec::new(),
        document: None,
    }
}

#[cfg(test)]
mod tests;
