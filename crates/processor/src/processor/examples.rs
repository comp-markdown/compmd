//! Examples (spec §7.8): the processed document's ` ```compmd ` blocks with `render=output` or `render=both`, each
//! processed as a document of its own beside it, stage by stage. An example resolves from the processed document's
//! place, with its host's files, packs and policy, and loads with its render context, but its own inputs. What it
//! reports and the origins of what it expands are moved from the block's text to the processed document's, where the
//! block's text is written. Inside an example, a ` ```compmd ` block that would render shows its source (W123).

use super::{EditContext, Expanded, HostFiles, Loaded, Processor, RenderInputs, Validated, back};
use crate::AllowedOrigins;
use crate::diagnostic::{Code, Diagnostic, Location, Range};
use crate::expanded::{self, Root};
use crate::host::{MissingResources, PendingResources};
use crate::line_index::LineIndex;
use crate::load;
use crate::resolve::{HostComponent, Origin, Resolution, SignatureHolder};
use crate::tree::{self, Node, Point, SignatureExample};
use crate::{context::RenderContext, expand};
use indexmap::IndexSet;
use std::collections::HashMap;
use std::hash::Hash;
use std::rc::Rc;

/// The language whose blocks are examples.
const COMPMD: &str = "compmd";

/// The processed document's examples, in the order they are written.
#[derive(Default)]
pub(super) struct Examples(Vec<Example>);

/// One example.
struct Example {
    /// Its place among the examples, from 1: the blocks' first, then the signatures'.
    number: usize,
    /// What it is written as: a block, or a signature's example.
    written: ExampleForm,
    /// Where its text is in the processed document.
    place: Place,
    /// Its text, by which an edit elsewhere keeps it (audit B5).
    text: String,
    /// Its processing, at the stage the processed document is at; `None` only while it moves to the next.
    stage: Option<Stage>,
    /// How many of its diagnostics the processed document has taken so far.
    reported: usize,
}

/// What an example is written as.
#[derive(Clone, PartialEq)]
enum ExampleForm {
    /// A ` ```compmd ` block, by where its fence starts in the processed document, which the expanded tree finds it
    /// by.
    Block(Point),
    /// An example in a signature (spec §7.3), which isn't in the expanded tree, by where it is written: an edit that
    /// moves it processes it again, since the component it documents moved with it. `path` is the processed
    /// document's, which is another document to the example.
    /// `offset`, where its value starts in code points, is how the expanded tree finds it at its definition, when
    /// the options ask for definitions' examples.
    Signature {
        at: Location,
        offset: usize,
        path: String,
    },
}

/// An example's processing, at a stage; boxed, as a processor is large.
enum Stage {
    Validated(Box<Processor<Validated>>),
    Loaded(Box<Processor<Loaded>>),
    Expanded(Box<Processor<Expanded>>),
}

impl Stage {
    fn diagnostics(&self) -> &[Diagnostic] {
        match self {
            Self::Validated(processor) => processor.diagnostics(),
            Self::Loaded(processor) => processor.diagnostics(),
            Self::Expanded(processor) => processor.diagnostics(),
        }
    }

    /// What stages 1 to 3 made.
    fn validated(&self) -> &Validated {
        match self {
            Self::Validated(processor) => &processor.state,
            Self::Loaded(processor) => &processor.state.validated,
            Self::Expanded(processor) => &processor.state.validated,
        }
    }
}

/// Where an example's text is in the processed document: its lines are lines of the document, each indented alike,
/// which the example's text leaves out; or, for a signature's example written other than as a literal block scalar,
/// one place, where its value starts.
enum Place {
    Lines {
        /// The document's line before the example's first.
        before: usize,
        /// The indentation of each of its lines, in code points.
        indent: usize,
        /// Where each of the example's lines starts in the processed document, in code points.
        starts: Vec<usize>,
    },
    Value(Point),
}

impl Place {
    /// The place of a block's text, the lines after its `fence`'s, indented as the fence is.
    fn block(fence: Point, lines: usize, starts: &LineIndex) -> Self {
        Self::lines(fence.line, fence.column - 1, lines, starts)
    }

    /// The place of a signature's `example`, with `lines` lines.
    fn signature(example: &SignatureExample, lines: usize, starts: &LineIndex) -> Option<Self> {
        match (example.lines, example.at) {
            (Some(written), _) => Some(Self::lines(
                written.first - 1,
                written.column - 1,
                lines,
                starts,
            )),
            (None, Some(at)) => Some(Self::Value(Point {
                line: at.line,
                column: at.column,
                offset: starts.start(at.line).unwrap_or_default() + at.column - 1,
            })),
            (None, None) => None,
        }
    }

    fn lines(before: usize, indent: usize, lines: usize, starts: &LineIndex) -> Self {
        Self::Lines {
            before,
            indent,
            starts: (1..=lines)
                .map(|line| starts.start(before + line).unwrap_or_default())
                .collect(),
        }
    }

    fn location(&self, location: Location) -> Location {
        match self {
            Self::Lines { before, indent, .. } => {
                Location::new(before + location.line, location.column + indent)
            }
            Self::Value(at) => Location::new(at.line, at.column),
        }
    }

    fn point(&self, point: Point) -> Point {
        match self {
            Self::Lines {
                before,
                indent,
                starts,
            } => {
                let start = starts.get(point.line - 1).copied().unwrap_or_default();
                Point {
                    line: before + point.line,
                    column: point.column + indent,
                    offset: start + indent + point.column - 1,
                }
            }
            Self::Value(at) => *at,
        }
    }

    fn range(&self, range: &mut Range) {
        range.start = self.location(range.start);
        range.end = range.end.map(|end| self.location(end));
    }

    /// `diagnostic` of the example, at its place in the processed document; one in another document stays.
    fn diagnostic(&self, diagnostic: &Diagnostic) -> Diagnostic {
        let mut moved = diagnostic.clone();
        if moved.file.is_none() {
            self.range(&mut moved.range);
            if let Some(fix) = &mut moved.fix {
                self.range(&mut fix.range);
            }
        }
        for related in moved
            .related
            .iter_mut()
            .filter(|related| related.file.is_none())
        {
            self.range(&mut related.range);
        }
        moved
    }

    /// `diagnostic` of a signature's example, whose processed document, at `path`, is another document to it: its
    /// own at its place, and one in the processed document only when evaluating found it, an invocation in the
    /// example failing in the component's body, since the processed document reports the rest itself.
    fn documenting(&self, diagnostic: &Diagnostic, path: &str) -> Option<Diagnostic> {
        let processed = |file: &Option<String>| file.as_deref() == Some(path);
        if !processed(&diagnostic.file) {
            return Some(self.diagnostic(diagnostic));
        }
        if diagnostic.stage != crate::diagnostic::Stage::Evaluate {
            return None;
        }
        let mut moved = diagnostic.clone();
        moved.file = None;
        for related in &mut moved.related {
            if related.file.is_none() {
                self.range(&mut related.range);
            } else if processed(&related.file) {
                related.file = None;
            }
        }
        Some(moved)
    }

    /// The origins of `nodes` and what they hold, at their places in the processed document.
    fn origins(&self, nodes: &mut [expanded::Node]) {
        for node in nodes {
            if let Some(origin) = &mut node.origin {
                origin.start = self.point(origin.start);
                origin.end = self.point(origin.end);
            }
            if let expanded::Content::ComponentContainer(container) = &mut node.content {
                for slot in &mut container.slots {
                    if let Some(origin) = &mut slot.origin {
                        origin.start = self.point(origin.start);
                        origin.end = self.point(origin.end);
                    }
                }
            }
            for list in node.content.lists_mut() {
                self.origins(list);
            }
        }
    }
}

/// The ` ```compmd ` blocks of `nodes` that render, at any depth of the body, in written order: not those in a
/// definition's body, which is another document's text.
fn blocks<'t>(nodes: &'t [Node], found: &mut Vec<&'t tree::Code>) {
    for node in nodes {
        match node {
            Node::ComponentDefinition(_) | Node::ComponentSignature(_) => {}
            Node::Code(code) if renders(code) => found.push(code),
            Node::ComponentContainer(container) => {
                blocks(&container.children, found);
                for slot in &container.slots {
                    blocks(&slot.children, found);
                }
            }
            _ => blocks(node.children(), found),
        }
    }
}

/// Whether `code` is a ` ```compmd ` block that renders.
fn renders(code: &tree::Code) -> bool {
    code.lang.as_deref() == Some(COMPMD)
        && code.info.as_ref().is_some_and(|info| info.render.draws())
}

/// The examples of the signatures in `nodes`, at any depth of the body, in written order (spec §7.3).
fn signature_examples<'t>(nodes: &'t [Node], found: &mut Vec<&'t SignatureExample>) {
    for node in nodes {
        let signature = match node {
            Node::ComponentDefinition(definition) => &definition.signature,
            Node::ComponentSignature(fence) => &fence.signature,
            Node::ComponentContainer(container) => {
                signature_examples(&container.children, found);
                for slot in &container.slots {
                    signature_examples(&slot.children, found);
                }
                continue;
            }
            _ => {
                signature_examples(node.children(), found);
                continue;
            }
        };
        found.extend(signature.iter().flat_map(tree::Signature::examples));
    }
}

impl Examples {
    /// The examples of `resolved`'s processed document, each processed through stage 3 with the processed document's
    /// `store`, `context` and `allowed_origins`, their diagnostics added to `diagnostics`. An example makes none: its
    /// blocks that would render are W123.
    ///
    /// Each resolves with the processed document's parses, so what they import alike (`@compmd/core`, the ambient
    /// packs, a shared file) isn't parsed again. One of `kept`, the examples before an edit, whose number and text
    /// are the same, is taken back to stage 3 rather than processed again; only its place moves.
    pub(super) fn of(
        resolved: &Resolution,
        store: &HostFiles,
        context: &EditContext,
        allowed_origins: &AllowedOrigins,
        mut kept: Self,
        diagnostics: &mut Vec<Diagnostic>,
    ) -> Self {
        let document = resolved.document(resolved.main);
        let mut found = Vec::new();
        blocks(&document.root.children, &mut found);
        if context.example {
            for code in found {
                diagnostics.push(
                    Diagnostic::new(
                        Code::W123,
                        tree::start_of(code.position),
                        "an example inside an example shows its source; render it where it is written as a document",
                    )
                    .in_stage(crate::diagnostic::Stage::Validate),
                );
            }
            return Self::default();
        }
        let blocks = found.into_iter().filter_map(|code| {
            let fence = code.position?.start;
            let lines = code.value.split('\n').count();
            Some((
                ExampleForm::Block(fence),
                Place::block(fence, lines, &document.line_starts),
                &code.value,
            ))
        });
        let mut documented = Vec::new();
        // A document with no place in its root has no path an example could resolve it from.
        if matches!(Origin::main(&context.path), Origin::File(_)) {
            signature_examples(&document.root.children, &mut documented);
        }
        let signatures = documented.into_iter().filter_map(|example| {
            let lines = example.source.split('\n').count();
            let place = Place::signature(example, lines, &document.line_starts)?;
            let at = example.at?;
            let written = ExampleForm::Signature {
                at,
                offset: document.line_starts.start(at.line)? + at.column - 1,
                path: context.path.clone(),
            };
            Some((written, place, &example.source))
        });
        let examples = blocks
            .chain(signatures)
            .enumerate()
            .map(|(index, (written, place, text))| {
                let number = index + 1;
                // A signature's example is beside the processed document, so that its relative paths lead where
                // the document's do.
                let documented = matches!(written, ExampleForm::Signature { .. })
                    .then(|| {
                        let current = (document.text.clone(), context.parsed.for_resolving());
                        SignatureHolder::beside(Origin::main(&context.path), number, Some(current))
                    })
                    .flatten();
                let processor = kept.take(number, text, &written).unwrap_or_else(|| {
                    Processor::new(context.path.clone(), text.clone())
                        .parse_example(&context.options)
                        .resolve_in(
                            HostFiles {
                                files: Rc::clone(&store.files),
                                packs: Rc::clone(&store.packs),
                                props: Rc::clone(&store.props),
                                object_types: store.object_types.clone(),
                            },
                            context.ambient.clone(),
                            context.policy.clone(),
                            context.parses.clone(),
                            documented,
                        )
                        .validate(allowed_origins)
                });
                let mut example = Example {
                    number,
                    written,
                    place,
                    text: text.clone(),
                    stage: Some(Stage::Validated(Box::new(processor))),
                    reported: 0,
                };
                example.report(diagnostics);
                example
            })
            .collect();
        Self(examples)
    }

    /// Whether the processed document has none.
    pub(super) fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    /// The example numbered `number` whose text is `text`, taken out and back to stage 3 with all its diagnostics, as
    /// a new one's would be; `None` when there is none. A signature's is taken only where it was `written`.
    fn take(
        &mut self,
        number: usize,
        text: &str,
        written: &ExampleForm,
    ) -> Option<Processor<Validated>> {
        let example = self.0.iter_mut().find(|example| {
            example.number == number
                && example.text == text
                && (matches!(written, ExampleForm::Block(_)) || example.written == *written)
        })?;
        match example.stage.take()? {
            Stage::Loaded(processor) => {
                Some(processor.then(|loaded, found| back(loaded.validated, found)))
            }
            Stage::Expanded(processor) => {
                Some(processor.then(|expanded, found| back(expanded.validated, found)))
            }
            Stage::Validated(processor) => Some(*processor),
        }
    }

    /// Stage 4a for each example, with `render`'s context and data, but the example's own inputs: the values `render`
    /// gives for its number, or else their defaults.
    pub(super) fn load(&mut self, render: &RenderInputs, diagnostics: &mut Vec<Diagnostic>) {
        for example in &mut self.0 {
            if let Some(Stage::Validated(processor)) = example.stage.take() {
                let inputs = RenderInputs {
                    context: RenderContext {
                        inputs: render
                            .examples
                            .get(&example.number)
                            .cloned()
                            .unwrap_or_default(),
                        ..render.context.clone()
                    },
                    fetch: Rc::clone(&render.fetch),
                    data: Rc::clone(&render.data),
                    examples: HashMap::new(),
                };
                example.stage = Some(Stage::Loaded(Box::new(processor.load_with(inputs))));
            }
            example.report(diagnostics);
        }
    }

    /// Stage 4b for each example: its expanded root, by where its fence starts in the processed document, in code
    /// points, with its number and its origins in the processed document; and what they spent together. Examples
    /// count toward their document's limits (spec §8.5): each gets what those before it left of `options`'.
    pub(super) fn expand(
        &mut self,
        options: &expand::Options,
        diagnostics: &mut Vec<Diagnostic>,
    ) -> (HashMap<usize, Root>, expand::LimitUsage) {
        let mut roots = HashMap::new();
        let mut used = expand::LimitUsage::default();
        for example in &mut self.0 {
            if let Some(Stage::Loaded(processor)) = example.stage.take() {
                // An example is a document of its own, which no tool asks to show the examples of.
                let expanded = processor.expand(&expand::Options {
                    definition_examples: false,
                    component_examples: false,
                    ..options.after(used)
                });
                example.stage = Some(Stage::Expanded(Box::new(expanded)));
            }
            example.report(diagnostics);
            if let Some(Stage::Expanded(processor)) = &example.stage {
                used = used + processor.state.result.used;
                let shown = match example.written {
                    ExampleForm::Block(fence) => Some(fence.offset),
                    ExampleForm::Signature { offset, .. } if options.definition_examples => {
                        Some(offset)
                    }
                    ExampleForm::Signature { .. } => None,
                };
                if let Some(offset) = shown {
                    let mut root = processor.expanded().clone();
                    root.example = Some(example.number);
                    example.place.origins(&mut root.children);
                    roots.insert(offset, root);
                }
            }
        }
        (roots, used)
    }

    /// Each example back to stage 3, its later diagnostics dropped, as the processed document goes back.
    pub(super) fn back(&mut self) {
        for example in &mut self.0 {
            let validated = match example.stage.take() {
                Some(Stage::Loaded(processor)) => {
                    processor.then(|loaded, found| back(loaded.validated, found))
                }
                Some(Stage::Expanded(processor)) => {
                    processor.then(|expanded, found| back(expanded.validated, found))
                }
                Some(Stage::Validated(processor)) => *processor,
                None => continue,
            };
            example.reported = validated.diagnostics().len();
            example.stage = Some(Stage::Validated(Box::new(validated)));
        }
    }

    /// The host-language components of the examples the expanded tree has, each with its example's number: not the
    /// signatures', which it doesn't show.
    pub(super) fn host_components(&self) -> Vec<HostComponent> {
        let shown: Vec<usize> = self
            .0
            .iter()
            .filter(|example| matches!(example.written, ExampleForm::Block(_)))
            .map(|example| example.number)
            .collect();
        self.each()
            .filter(|(number, _)| shown.contains(number))
            .flat_map(|(number, validated)| {
                let mut components = validated.resolved.host_components(validated.store.store());
                for component in &mut components {
                    component.example = Some(number);
                }
                components
            })
            .collect()
    }

    /// What the examples need besides what the processed document does, for a render with `context`, added to
    /// `needed`, each once.
    pub(super) fn sources(&self, context: &RenderContext, needed: &mut MissingResources) {
        let context = RenderContext {
            inputs: serde_json::Map::new(),
            ..context.clone()
        };
        for (_, validated) in self.each() {
            let theirs = load::sources(
                &validated.resolved,
                &validated.checks,
                &context,
                &validated.allowed_origins,
            );
            add(&mut needed.remote, theirs.remote);
            add(&mut needed.host, theirs.host);
            add(&mut needed.disallowed, theirs.disallowed);
            add(&mut needed.packs, theirs.packs);
        }
    }

    /// What the examples treated as pending, added to `pending`, each once.
    pub(super) fn pending(&self, pending: &mut PendingResources) {
        for example in &self.0 {
            if let Some(Stage::Expanded(processor)) = &example.stage {
                let theirs = processor.pending();
                add(&mut pending.packs, theirs.packs);
                add(&mut pending.remote, theirs.remote);
                add(&mut pending.host, theirs.host);
            }
        }
    }

    /// Each example's number, with what its stages 1 to 3 made.
    fn each(&self) -> impl Iterator<Item = (usize, &Validated)> {
        self.0
            .iter()
            .filter_map(|example| Some((example.number, example.stage.as_ref()?.validated())))
    }
}

impl Example {
    /// Adds what it reported since the last time to `diagnostics`, at their places in the processed document.
    fn report(&mut self, diagnostics: &mut Vec<Diagnostic>) {
        let Some(stage) = &self.stage else { return };
        let found = stage.diagnostics();
        diagnostics.extend(found[self.reported.min(found.len())..].iter().filter_map(
            |diagnostic| match &self.written {
                ExampleForm::Block(_) => Some(self.place.diagnostic(diagnostic)),
                ExampleForm::Signature { path, .. } => self.place.documenting(diagnostic, path),
            },
        ));
        self.reported = found.len();
    }
}

/// `theirs` added to `ours`, each once, `ours` first, in order.
fn add<T: Eq + Hash>(ours: &mut Vec<T>, theirs: Vec<T>) {
    let mut each: IndexSet<T> = ours.drain(..).collect();
    each.extend(theirs);
    ours.extend(each);
}
