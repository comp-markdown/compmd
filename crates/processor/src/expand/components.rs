//! Invocations (spec §4, §7, §9): a `compmd` component expands to its box holding its body, or to its body alone
//! when it is `display=contents`; `box`, the input components and host-language components become nodes with their
//! params evaluated and their slots expanded; `if`, `each` and `value` produce their content. A component that
//! can't render renders its fallback (spec §4.5).

mod compmd;

use super::env::{Env, Template};
use super::params::{boxed, key_of};
use super::{Expander, controls, origins};
use crate::cel::Value;
use crate::diagnostic::{Code, Location};
use crate::expanded::{self, Container, Content, Instance, Leaf};
use crate::nesting::NESTING;
use crate::reserved::Keyword;
use crate::resolve::{Binding, Body, Component};
use crate::tree::{self, DeclaredType, DefaultValue, Node, Param, ParamValue, Signature};
use std::mem;
use std::rc::Rc;

/// How an invocation is written.
#[derive(Clone, Copy)]
pub(super) enum Kind<'r> {
    Container(&'r tree::Container),
    Leaf(&'r tree::Leaf),
    Inline(&'r tree::Leaf),
    /// A code block a code renderer renders (spec §7.7), a leaf whose fallback is the block.
    Code(&'r tree::Code),
}

/// An invocation as written.
#[derive(Clone, Copy)]
pub(super) struct Invocation<'r> {
    pub(super) node: &'r Node,
    pub(super) name: &'r str,
    pub(super) params: &'r [Param],
    pub(super) kind: Kind<'r>,
}

impl<'r> Invocation<'r> {
    pub(super) fn container(node: &'r Node, container: &'r tree::Container) -> Self {
        Self {
            node,
            name: &container.name,
            params: &container.params,
            kind: Kind::Container(container),
        }
    }

    pub(super) fn leaf(node: &'r Node, leaf: &'r tree::Leaf) -> Self {
        Self {
            node,
            name: &leaf.name,
            params: &leaf.params,
            kind: Kind::Leaf(leaf),
        }
    }

    pub(super) fn inline(node: &'r Node, leaf: &'r tree::Leaf) -> Self {
        Self {
            node,
            name: &leaf.name,
            params: &leaf.params,
            kind: Kind::Inline(leaf),
        }
    }

    /// The code block `code` as an invocation of the code renderer `name`; the caller has checked it has its info.
    pub(super) fn code(node: &'r Node, code: &'r tree::Code, name: &'r str) -> Self {
        Self {
            node,
            name,
            params: code
                .info
                .as_ref()
                .map_or(&[], |info| info.params.as_slice()),
            kind: Kind::Code(code),
        }
    }

    /// Where it starts.
    pub(super) fn at(&self) -> Location {
        tree::start_of(self.node.position())
    }

    /// Its default slot.
    pub(super) fn default_slot(&self) -> &'r [Node] {
        match self.kind {
            Kind::Container(container) => &container.children,
            Kind::Leaf(_) | Kind::Inline(_) | Kind::Code(_) => &[],
        }
    }

    /// Its fallback, a leaf's or an inline component's (spec §4.5); a container has none of its own.
    pub(super) fn fallback_text(&self) -> &'r [Node] {
        match self.kind {
            Kind::Leaf(leaf) | Kind::Inline(leaf) => &leaf.fallback,
            Kind::Container(_) | Kind::Code(_) => &[],
        }
    }

    /// Its named slots.
    pub(super) fn named_slots(&self) -> &'r [tree::Slot] {
        match self.kind {
            Kind::Container(container) => &container.slots,
            Kind::Leaf(_) | Kind::Inline(_) | Kind::Code(_) => &[],
        }
    }

    /// Its default slot as `signature` sees it: its own content, then that of each named slot the signature doesn't
    /// declare, which joins it (F006).
    pub(super) fn default_content(&self, signature: Option<&Signature>) -> Vec<&'r [Node]> {
        let undeclared = self
            .named_slots()
            .iter()
            .filter(|slot| !declared(signature, slot))
            .map(|slot| slot.children.as_slice());
        std::iter::once(self.default_slot())
            .chain(undeclared)
            .collect()
    }

    /// Its named slots `signature` declares; all of them without one.
    pub(super) fn declared_slots(
        &self,
        signature: Option<&Signature>,
    ) -> impl Iterator<Item = &'r tree::Slot> {
        self.named_slots()
            .iter()
            .filter(move |slot| declared(signature, slot))
    }

    /// The content of the named slot `name`.
    pub(super) fn slot(&self, name: &str) -> &'r [Node] {
        self.named_slots()
            .iter()
            .find(|slot| slot.name == name)
            .map_or(&[], |slot| slot.children.as_slice())
    }
}

/// Whether the named slot `slot` is one `signature` takes: any slot when there is no signature, or its `slots` key
/// is missing (F018).
fn declared(signature: Option<&Signature>, slot: &tree::Slot) -> bool {
    signature
        .is_none_or(|signature| signature.slots.is_none() || signature.declares_slot(&slot.name))
}

/// Whether a component with `signature` has a default slot: any component without a signature does.
fn has_default(signature: Option<&Signature>) -> bool {
    signature.is_none_or(|signature| signature.declares_slot("default"))
}

impl<'r> Expander<'r> {
    /// An invocation expanded; its fallback, F038, when it would nest invocations deeper than the processor allows
    /// (spec §8.5), and without F038 inside that fallback.
    pub(super) fn component(
        &mut self,
        invocation: Invocation<'r>,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        if self.invocations >= NESTING {
            if !self.too_deep {
                self.report(
                    Code::F038,
                    env,
                    invocation.at(),
                    format!(
                        "invocations nest deeper than {NESTING} here; this one renders its fallback"
                    ),
                );
            }
            let around = mem::replace(&mut self.too_deep, true);
            self.fallback(&invocation, env, out);
            self.too_deep = around;
            return;
        }
        self.invocations += 1;
        self.invoke(invocation, env, out);
        self.invocations -= 1;
    }

    /// An invocation within the nesting limit expanded.
    fn invoke(&mut self, invocation: Invocation<'r>, env: &Env<'r>, out: &mut Vec<expanded::Node>) {
        let resolved = self.resolved;
        let id = match resolved.document(env.document).names.get(invocation.name) {
            Some(Binding::Component(id, _)) => id,
            Some(Binding::Pending(pack)) => return self.pending(&invocation, pack, env, out),
            _ => return self.fallback(&invocation, env, out),
        };
        let component = resolved.component(*id);
        let given: Vec<&'r Param> = invocation
            .params
            .iter()
            .filter(|param| !self.validated.refuses_param(env.document, param))
            .collect();
        let signature = component.signature.as_ref();
        let renders = !self
            .validated
            .falls_back(env.document, invocation.node.position());
        match (&component.body, component.keyword()) {
            (_, Some(Keyword::Each)) if !renders => {
                self.fallback_template(&invocation, env, out);
            }
            _ if !renders => self.fallback(&invocation, env, out),
            (Body::Compmd(body), _) => {
                self.compmd(&invocation, component, body, &given, env, out);
            }
            (_, Some(Keyword::If)) => self.r#if(&invocation, &given, env, out),
            (_, Some(Keyword::Each)) => self.each(&invocation, signature, &given, env, out),
            (_, Some(Keyword::Value)) => self.value(&invocation, &given, env, out),
            _ => self.rendered(&invocation, component, &given, env, out),
        }
    }

    /// After a component that rendered: a body given to a component that takes none follows it as normal content
    /// (F018), and so does the default slot of one without a default slot (F006).
    pub(super) fn after(
        &mut self,
        invocation: &Invocation<'r>,
        signature: Option<&Signature>,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let Some(signature) = signature else {
            return;
        };
        if signature.slots.is_none() {
            self.stray_body(invocation, env, out);
        } else if !has_default(Some(signature)) {
            let content = invocation.default_content(Some(signature));
            out.extend(self.parts(&content, env));
        }
    }

    /// A container's slots as normal content: its default slot, then each named slot.
    fn stray_body(
        &mut self,
        invocation: &Invocation<'r>,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        out.extend(self.list(invocation.default_slot(), env));
        for slot in invocation.named_slots() {
            out.extend(self.list(&slot.children, env));
        }
    }

    /// What a component that can't render shows (spec §4.5): a container its default slot then each named slot, a
    /// leaf its fallback as a paragraph, an inline component its fallback.
    pub(super) fn fallback(
        &mut self,
        invocation: &Invocation<'r>,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        match invocation.kind {
            Kind::Container(_) => self.stray_body(invocation, env, out),
            Kind::Leaf(leaf) => {
                let children = self.list(&leaf.fallback, env);
                let paragraph = Content::Paragraph(tree::Parent {
                    children,
                    position: None,
                });
                let made = self.made(paragraph, origins::origin_of(invocation.node, env));
                out.push(made);
            }
            Kind::Inline(leaf) => out.extend(self.inline(&leaf.fallback, env)),
            Kind::Code(code) => {
                let made = self.made(
                    Content::Code(super::plain_code(code)),
                    origins::origin_of(invocation.node, env),
                );
                out.push(made);
            }
        }
    }

    /// A use of a component whose pack, `pack`, is pending (spec §4.5): its fallback, in a node that says so.
    fn pending(
        &mut self,
        invocation: &Invocation<'r>,
        pack: &compmd_pack::PackName,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let mut children = Vec::new();
        self.fallback(invocation, env, &mut children);
        let content = Content::ComponentPending(expanded::PendingUse {
            name: invocation.name.to_string(),
            pack: pack.clone(),
            children,
        });
        let made = self.made(content, origins::origin_of(invocation.node, env));
        out.push(made);
    }

    /// A node the processor renders: `box`, an input component, a host-language component (spec §12.3). Its params
    /// are its fence's under the caller's; its slots are expanded, a template slot once per element.
    fn rendered(
        &mut self,
        invocation: &Invocation<'r>,
        component: &'r Component,
        given: &[&'r Param],
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let fence_env = Env::document(self, component.document);
        let fence = self.fence(component, &fence_env);
        let signature = component.signature.as_ref();
        let mut caller = self.evaluated(given, signature, env);
        // A host-language component gets the defaults of the params not given (spec §7.4), and so does one the host
        // implements; `@compmd/core`'s own components keep only what their uses give.
        let host_implemented = matches!(component.body, Body::Processor)
            && !self.resolved.document(component.document).origin.is_core();
        if component.body.is_host() || host_implemented {
            let defaults = self.defaults(signature, &caller, &fence_env);
            caller.extend(defaults);
        }
        let params = boxed(controls::under_the_use(fence, invocation.kind), caller);
        let is_box = component.keyword() == Some(Keyword::Box);
        let name = invocation.name.to_string();
        let content = match invocation.kind {
            Kind::Container(_) => {
                let default = if has_default(signature) {
                    invocation.default_content(signature)
                } else {
                    Vec::new()
                };
                let (children, instances) =
                    self.rendered_slot(invocation, signature, "default", &default, given, env);
                let mut slots = Vec::new();
                for slot in invocation.declared_slots(signature) {
                    let (children, instances) = self.rendered_slot(
                        invocation,
                        signature,
                        &slot.name,
                        &[&slot.children],
                        given,
                        env,
                    );
                    slots.push(expanded::Slot {
                        name: slot.name.clone(),
                        children,
                        instances,
                        origin: env
                            .origin
                            .or_else(|| origins::range(&Node::ComponentSlot(slot.clone()))),
                    });
                }
                let params = if is_box {
                    self.box_controls(params, &children, given, env)
                } else {
                    params
                };
                Content::ComponentContainer(Container {
                    name,
                    params,
                    children,
                    instances,
                    slots,
                })
            }
            Kind::Leaf(leaf) => Content::ComponentLeaf(Leaf {
                name,
                params: if is_box {
                    self.box_controls(params, &[], given, env)
                } else {
                    params
                },
                fallback: self.inline(&leaf.fallback, env),
            }),
            Kind::Inline(leaf) => Content::ComponentInline(Leaf {
                name,
                params,
                fallback: self.inline(&leaf.fallback, env),
            }),
            Kind::Code(code) => Content::Code(expanded::Code {
                component: Some(expanded::CodeRendererUse { name, params }),
                alt: self.alt(code, env),
                render: Some(
                    code.info
                        .as_ref()
                        .map(|info| info.render)
                        .unwrap_or_default(),
                ),
                ..super::plain_code(code)
            }),
        };
        let made = self.made(content, origins::origin_of(invocation.node, env));
        out.push(made);
        self.after(invocation, signature, env, out);
    }

    /// A rendered code block's text alternative, its interpolations filled in (spec §8.1).
    fn alt(&mut self, code: &'r tree::Code, env: &Env<'r>) -> Option<String> {
        let alt = code.info.as_ref()?.alt.as_ref()?;
        let text = DeclaredType::Name(tree::TypeName::String);
        self.param_value(alt, Some(&text), env)?
            .written()
            .ok()
            .flatten()
    }

    /// A slot of a rendered node: its content expanded, or for a template slot, once per element.
    fn rendered_slot(
        &mut self,
        invocation: &Invocation<'r>,
        signature: Option<&Signature>,
        name: &str,
        content: &[&'r [Node]],
        given: &[&'r Param],
        env: &Env<'r>,
    ) -> (Vec<expanded::Node>, Option<Vec<Instance>>) {
        let Some(template) =
            signature.and_then(|signature| self.template(signature, name, given, env))
        else {
            return (self.parts(content, env), None);
        };
        let instances = self.expanding(env, invocation.at(), |this| {
            this.iterate(template.items.len(), |this, index| {
                let inner = env.iteration(&template.name, &template.items, index);
                Instance {
                    value: template.items[index].to_json(),
                    children: this.parts(content, &inner),
                }
            })
        });
        match instances {
            Some(instances) => (Vec::new(), Some(instances)),
            None => (self.parts(content, env), None),
        }
    }

    /// The parts of a slot's content, each expanded in `env`, one after the other.
    pub(super) fn parts(&mut self, parts: &[&'r [Node]], env: &Env<'r>) -> Vec<expanded::Node> {
        let mut out = Vec::new();
        for part in parts {
            out.extend(self.list(part, env));
        }
        out
    }

    /// The template slot `name` of an invocation, with its elements and the name it binds them to (spec §7.5).
    fn template(
        &mut self,
        signature: &Signature,
        name: &str,
        given: &[&'r Param],
        env: &Env<'r>,
    ) -> Option<Template> {
        let (each, binding) = signature
            .slots
            .iter()
            .flatten()
            .filter(|slot| slot.name == name)
            .find_map(|slot| {
                let template = slot.template.as_ref()?;
                Some((&template.each, &template.binding))
            })?;
        let param = |key: &str| given.iter().find(|param| key_of(param) == key).copied();
        let items = match param(each).and_then(|param| self.param_value(param, None, env)) {
            Some(Value::List(items)) => items,
            _ => Rc::default(),
        };
        let bound = match param(binding).map(|param| &param.value) {
            Some(ParamValue::Bare(bound)) => bound.clone(),
            _ => String::new(),
        };
        Some(Template {
            slot: name.to_string(),
            items,
            name: bound,
        })
    }

    /// A definition fence's params, evaluated in `env`: what validating refused, and `display=contents`, left out.
    fn fence(&mut self, component: &'r Component, env: &Env<'r>) -> Vec<super::params::Out> {
        let fence: Vec<&'r Param> = component
            .fence
            .iter()
            .filter(|param| {
                !param.is_display_contents()
                    && !self.validated.refuses_param(component.document, param)
            })
            .collect();
        self.evaluated(&fence, None, env)
    }

    /// The defaults of the declared params a host-language component's caller doesn't give, after them, in the
    /// definition's own document `env` (spec §7.4).
    fn defaults(
        &mut self,
        signature: Option<&Signature>,
        given: &[super::params::Out],
        env: &Env<'r>,
    ) -> Vec<super::params::Out> {
        let mut out = Vec::new();
        for declaration in signature
            .map(|signature| signature.params.as_slice())
            .unwrap_or_default()
        {
            let Some(default) = &declaration.default else {
                continue;
            };
            if given.iter().any(|param| param.key == declaration.name) {
                continue;
            }
            let value = self
                .default(default, &declaration.declared, env)
                .filter(|value| !matches!(value, Value::Null));
            if let Some(value) = value {
                out.push(super::params::Out {
                    key: declaration.name.clone(),
                    breakpoint: None,
                    value,
                    input: None,
                    destination: None,
                });
            }
        }
        out
    }

    /// A declared param's default, in the definition's own document.
    fn default(
        &mut self,
        default: &DefaultValue,
        declared: &DeclaredType,
        env: &Env<'r>,
    ) -> Option<Value> {
        match default {
            DefaultValue::Yaml(yaml) => Some(Value::from_json(yaml)),
            DefaultValue::Param(value) => {
                let param = Param {
                    key: None,
                    breakpoint: None,
                    value: value.clone(),
                    position: None,
                };
                self.param_value(&param, Some(declared), env)
            }
        }
    }
}

#[cfg(test)]
mod tests;
