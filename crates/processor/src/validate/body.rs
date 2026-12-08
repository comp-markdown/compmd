//! The walk through a body: interpolations in text and URLs (F014), definitions, and every invocation, whose slots
//! a template gives its own names.

use super::Checker;
use super::params::{UseBox, literal, value_at};
use super::scope::Scope;
use crate::diagnostic::{Code, Location, Stage};
use crate::parse::params::interpolations;
use crate::reserved::Keyword;
use crate::resolve::{Binding, Body, Renderer};
use crate::tree::{
    Code as CodeBlock, Container, Definition, Info, Interpolation, Node, Param, ParamValue,
    Position, SignatureFence, StringPart, start_of,
};
use crate::values::forms::area_names;
use std::rc::Rc;

impl<'r> Checker<'r, '_> {
    pub(super) fn nodes(&mut self, nodes: &'r [Node], scope: &Scope<'r>) {
        for node in nodes {
            self.node(node, scope);
        }
    }

    fn node(&mut self, node: &'r Node, scope: &Scope<'r>) {
        let url = match node {
            Node::Link(link) => link.url_parts.as_deref().zip(link.position),
            Node::Image(image) => image.url_parts.as_deref().zip(image.position),
            Node::Definition(definition) => {
                definition.url_parts.as_deref().zip(definition.position)
            }
            _ => None,
        };
        if let Some((parts, position)) = url {
            self.url(parts, position, scope);
        }
        // An image's alt text holds paths as a URL does (spec §8.1): the first of the image's, as its URL's are the last.
        if let Node::Image(image) = node
            && let Some((parts, position)) = image.alt_parts.as_deref().zip(image.position)
        {
            self.paths(parts, position, scope, true);
        }
        match node {
            Node::Interpolation(interpolation) => self.interpolation(interpolation, scope),
            Node::ComponentContainer(container) => self.container(container, scope),
            Node::ComponentLeaf(leaf) | Node::ComponentInline(leaf) => {
                self.inside_parent(&leaf.name, leaf.position);
                self.invocation(&leaf.name, &leaf.params, leaf.position, None, scope);
                let use_box = if matches!(node, Node::ComponentInline(_)) {
                    UseBox::Inline
                } else {
                    UseBox::Block
                };
                self.box_controls(&leaf.name, &leaf.params, use_box);
                self.within(None, |this| this.nodes(&leaf.fallback, scope));
            }
            Node::ComponentDefinition(definition) => {
                self.in_definition(|this| this.within(None, |this| this.definition(definition)));
            }
            Node::ComponentSignature(fence) => {
                self.in_definition(|this| this.within(None, |this| this.signature_fence(fence)));
            }
            Node::Code(code) => self.code_block(code, scope),
            _ => self.within(None, |this| this.nodes(node.children(), scope)),
        }
    }

    /// Runs `check` with `areas` as the areas of the box whose items it checks.
    fn within(&mut self, areas: Option<Rc<[String]>>, check: impl FnOnce(&mut Self)) {
        let outer = std::mem::replace(&mut self.areas, areas);
        check(self);
        self.areas = outer;
    }

    /// Runs `check` on a definition, whose uses of a component with a parent are where the definition is used.
    fn in_definition(&mut self, check: impl FnOnce(&mut Self)) {
        let outer = self.open.take();
        check(self);
        self.open = outer;
    }

    /// Runs `check` on what the use of `name` holds, inside that use.
    fn opened(&mut self, name: &str, check: impl FnOnce(&mut Self)) {
        let resolved = self.resolved;
        let defined = match resolved.document(self.id).names.get(name) {
            Some(Binding::Component(id, _)) => Some(resolved.component(*id).name.as_str()),
            _ => None,
        };
        let pushed = match (defined, self.open.as_mut()) {
            (Some(defined), Some(open)) => {
                open.push(defined);
                true
            }
            _ => false,
        };
        check(self);
        if pushed && let Some(open) = self.open.as_mut() {
            open.pop();
        }
    }

    /// W129 for a use of `name`, at `position`, outside a use of the parent its signature names (spec §7.3).
    fn inside_parent(&mut self, name: &str, position: Option<Position>) {
        let resolved = self.resolved;
        let Some(open) = &self.open else {
            return;
        };
        let Some(Binding::Component(id, _)) = resolved.document(self.id).names.get(name) else {
            return;
        };
        let Some(parent) = resolved
            .component(*id)
            .signature
            .as_ref()
            .and_then(|signature| signature.parent())
        else {
            return;
        };
        if open.contains(&parent) {
            return;
        }
        self.report(
            Code::W129,
            start_of(position),
            format!("`{name}` is meant to be used inside `{parent}`; here it renders as it would anywhere"),
        );
    }

    /// The areas a container's items are placed in, when they are known: those of a literal `grid-template-areas` its
    /// invocation gives, or else its definition's fence; the outer ones in `if` and `each`, which expand to their
    /// content; none for a host-language component, whose code makes its box.
    fn items_areas(&self, container: &Container) -> Option<Rc<[String]>> {
        let resolved = self.resolved;
        let Some(Binding::Component(id, _)) = resolved.document(self.id).names.get(&container.name)
        else {
            return None;
        };
        let component = resolved.component(*id);
        if matches!(component.keyword(), Some(Keyword::If | Keyword::Each)) {
            return self.areas.clone();
        }
        if component.body.is_host() {
            return None;
        }
        let gives_areas = |param: &&Param| param.key.as_deref() == Some("grid-template-areas");
        let mut written: Vec<&Param> = container.params.iter().filter(gives_areas).collect();
        if written.is_empty() {
            written = component.fence.iter().filter(gives_areas).collect();
        }
        if written.is_empty() {
            return None;
        }
        let mut names: Vec<String> = Vec::new();
        for param in written {
            for name in area_names(&literal(&param.value)?)? {
                if !names.iter().any(|known| known == name) {
                    names.push(name.to_string());
                }
            }
        }
        Some(names.into())
    }

    /// A code block a code renderer renders (spec §7.7): F023 when two at one level render its language; otherwise
    /// what is wrong with its info string, its params as a leaf's, and W101 without `alt` unless it is `render=source`.
    fn code_block(&mut self, code: &'r CodeBlock, scope: &Scope<'r>) {
        let resolved = self.resolved;
        let renderers = &resolved.document(self.id).renderers;
        let (Some(language), Some(info)) = (code.lang.as_deref(), &code.info) else {
            return;
        };
        if language == "compmd" && self.id == resolved.main {
            self.example(info, scope);
            return;
        }
        let Some(renderer) = renderers.get(language) else {
            return;
        };
        let at = start_of(code.position);
        match renderer {
            Renderer::Ambiguous(names) => {
                self.report(
                    Code::F023,
                    at,
                    format!(
                        "`{language}` blocks are rendered by {}; list one in its import to choose",
                        names.join(" and ")
                    ),
                );
                self.fall_back(code.position);
            }
            Renderer::Component(name, _) => {
                for problem in &info.problems {
                    self.found.diagnostics.push(
                        problem
                            .clone()
                            .in_stage(Stage::Validate)
                            .in_file(self.file.clone()),
                    );
                }
                self.invocation(name, &info.params, code.position, None, scope);
                let use_box = if info.render.draws() {
                    UseBox::Drawing
                } else {
                    UseBox::Source
                };
                self.box_controls(name, &info.params, use_box);
                if let Some(alt) = &info.alt
                    && let ParamValue::String(parts) = &alt.value
                {
                    self.string_paths(parts, value_at(alt), scope);
                }
                if info.alt.is_none() && info.render.draws() {
                    self.report(
                        Code::W101,
                        at,
                        format!("`{name}` draws this block, which has no text alternative for screen readers; add `alt=\"…\"` after the language"),
                    );
                }
            }
        }
    }

    /// A ` ```compmd ` block of the processed document's body (spec §7.8): what is wrong with its `render`, its box's
    /// params, and F008 for `alt`, which an example doesn't take.
    fn example(&mut self, info: &'r Info, scope: &Scope<'r>) {
        for problem in &info.problems {
            self.found.diagnostics.push(
                problem
                    .clone()
                    .in_stage(Stage::Validate)
                    .in_file(self.file.clone()),
            );
        }
        if let Some(alt) = &info.alt {
            self.report(
                Code::F008,
                start_of(alt.position),
                "a `compmd` example takes no `alt`: what it renders is read as it is; it is ignored",
            );
        }
        self.example_params(&info.params, scope);
    }

    /// F014 for a path nothing in `scope` gives, reported at the path: with why, when a colon without a space after
    /// it in the frontmatter took the key's value.
    pub(super) fn path(&mut self, path: &str, at: Location, scope: &Scope) {
        if scope.knows(path) {
            return;
        }
        let why = scope
            .missing_space(path)
            .unwrap_or_else(|| "to write braces as text, use `\\{{` or a code span".to_string());
        self.report(
            Code::F014,
            at,
            format!("unknown interpolation path `{path}`; {why}"),
        );
    }

    fn interpolation(&mut self, interpolation: &Interpolation, scope: &Scope) {
        let start = interpolation
            .position
            .map(|position| position.start)
            .unwrap_or_default();
        let at = self.lines.path_at(start);
        self.path(&interpolation.path, at, scope);
    }

    /// The interpolations of a link's, an image's or a link definition's URL: the last ones in its text, since the
    /// URL follows the link text.
    fn url(&mut self, parts: &[StringPart], position: Position, scope: &Scope) {
        self.paths(parts, position, scope, false);
    }

    /// The paths of `parts` checked, each where it is written in the span at `position`: its interpolations are the
    /// span's last ones (a URL's), or its first ones when `first` (an image's alt).
    fn paths(&mut self, parts: &[StringPart], position: Position, scope: &Scope, first: bool) {
        let paths: Vec<&str> = parts
            .iter()
            .filter_map(|part| match part {
                StringPart::Interpolation(interpolation) => Some(interpolation.path.as_str()),
                StringPart::Text(_) => None,
            })
            .collect();
        let span = self.lines.span(position);
        let chars: Vec<char> = span.iter().map(|(c, _)| *c).collect();
        let found = interpolations(&chars);
        let found = if first {
            &found[..paths.len().min(found.len())]
        } else {
            &found[found.len().saturating_sub(paths.len())..]
        };
        for (path, (index, _)) in paths.into_iter().zip(found) {
            self.path(path, span[*index].1, scope);
        }
    }

    fn container(&mut self, container: &'r Container, scope: &Scope<'r>) {
        self.inside_parent(&container.name, container.position);
        let invoked = self.invocation(
            &container.name,
            &container.params,
            container.position,
            Some(container),
            scope,
        );
        self.box_controls(&container.name, &container.params, UseBox::Block);
        let areas = self.items_areas(container);
        self.opened(&container.name, |this| {
            this.within(areas, |this| {
                this.nodes(&container.children, &invoked.scope("default", scope));
            });
            this.within(None, |this| {
                for slot in &container.slots {
                    this.nodes(&slot.children, &invoked.scope(&slot.name, scope));
                }
            });
        });
    }

    /// A definition of this document: its fence's params, and a `compmd` body, in the definition's scope.
    pub(super) fn definition(&mut self, definition: &Definition) {
        let resolved = self.resolved;
        let document = resolved.document(self.id);
        let Some(Binding::Component(id, _)) = document.names.get(&definition.name) else {
            return;
        };
        let component = resolved.component(*id);
        if component.document != self.id || component.position != definition.position {
            return;
        }
        let scope = Scope::definition(&document.settings, component.signature.as_ref());
        self.fence(component, &scope);
        if let Body::Compmd(body) = &component.body {
            self.nodes(body, &scope);
        }
    }

    /// A signature fence of this document whose param list styles its component's box (spec §7), for a component
    /// no definition fence of the document defines (a built module's, the processor's own): those params, as a
    /// definition fence's are. A defined component's box params are checked with its definition.
    pub(super) fn signature_fence(&mut self, fence: &SignatureFence) {
        if fence.params.is_empty() {
            return;
        }
        let resolved = self.resolved;
        let document = resolved.document(self.id);
        let Some(Binding::Component(id, _)) = document.names.get(&fence.name) else {
            return;
        };
        let component = resolved.component(*id);
        let undefined = matches!(component.body, Body::File { .. } | Body::Processor);
        if component.document != self.id || !undefined || component.fence != fence.params {
            return;
        }
        let scope = Scope::definition(&document.settings, component.signature.as_ref());
        self.fence(component, &scope);
    }
}

#[cfg(test)]
mod tests;
