//! Positional hints: what is at a place in a processed document's text, and what it takes. An editor shows a hint
//! beside the text and offers its completions; a language server makes its hovers and completions of the same hint.
//!
//! A hint is a lookup in what the processor keeps, never a stage run again: it finds the block a place is in, reads
//! the place's line again, and looks its names up. Reading the line again gives half-typed text a hint too, such as
//! `border=` or a list whose `}` isn't written yet.

mod defined_function;
mod definition;
mod expression;
mod file_hint;
mod frontmatter;
mod invocation;
mod language;
mod signature;
mod syntax;

pub use definition::DefinitionSite;
pub(crate) use definition::at as definition_at;
pub use expression::NameHint;
pub use file_hint::FileHint;
pub use signature::SignatureHelp;
pub(crate) use signature::at as signature_at;

use crate::components;
use crate::diagnostic::{Diagnostic, Location, Range};
use crate::parse::CODE;
use crate::render::Render;
use crate::resolve::{Component, Document, Resolution};
use crate::settings::Input;
use crate::surrounding::{Surrounding, surrounding};
use crate::tree::{
    Declaration, DeclaredType, DefaultValue, Node, ParamValue, Signature, SlotDeclaration,
    StringPart, TypeName,
};
use crate::validate::params::binds;
use crate::validate::universal::Universal;
use crate::values::{Form, Kind};
use serde::Serialize;

/// What is at a place in a processed document's text.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct PositionalHint {
    /// The text the hint is about: a name, a key, a value. A completion replaces it; it is empty where there is
    /// nothing written yet.
    pub range: Range,
    /// What the text is, and what it takes; `None` where only a diagnostic has something to say.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subject: Option<Subject>,
    /// What may be written at `range`, each replacing it.
    pub completions: Vec<Completion>,
    /// The diagnostics of the processed document whose range holds the place, as the processor gives them.
    pub diagnostics: Vec<Diagnostic>,
}

impl PositionalHint {
    /// A hint about the text at `range` that says nothing yet: no subject, completions or diagnostics.
    #[must_use]
    pub fn new(range: Range) -> Self {
        Self {
            range,
            subject: None,
            completions: Vec::new(),
            diagnostics: Vec::new(),
        }
    }
}

/// What the text at a place is.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[non_exhaustive]
pub enum Subject {
    /// A component's name, on its line or inline.
    Component {
        /// The name as written.
        name: String,
        /// The component it stands for; `None` when it stands for none.
        #[serde(skip_serializing_if = "Option::is_none")]
        component: Option<ComponentHint>,
    },
    /// A fenced code block's language (spec §7.7), empty where none is written yet.
    Language {
        /// The language as written.
        language: String,
        /// The code renderer it selects, by the name the document gives it; `None` when none renders it, or when two
        /// do (F023).
        #[serde(skip_serializing_if = "Option::is_none")]
        renderer: Option<String>,
        /// That renderer's component.
        #[serde(skip_serializing_if = "Option::is_none")]
        component: Option<ComponentHint>,
    },
    /// A param list between params, or a key that isn't one of the component's: the params it takes, without those
    /// already written.
    Params {
        /// The component's name.
        component: String,
        /// The params.
        params: Vec<ParameterHint>,
    },
    /// A param's key, or its value.
    Param {
        /// The component's name.
        component: String,
        /// The param.
        param: ParameterHint,
        /// The value as written, when the place is in it; empty after an `=` with nothing yet.
        #[serde(skip_serializing_if = "Option::is_none")]
        value: Option<String>,
    },
    /// A slot line.
    Slot {
        /// The container's component.
        component: String,
        /// The slot's name as written.
        slot: String,
        /// The slots the component declares.
        slots: Vec<SlotDeclaration>,
    },
    /// A step of a path, in an interpolation or an expression.
    Path {
        /// The path up to the step, `md.data.sales`.
        path: String,
        /// What the step names.
        name: NameHint,
    },
    /// A function called in an expression.
    Function {
        /// Its name, `md.currency` for an `md.` function, `qrCode.wifiEscape` for an import's.
        name: String,
        /// The function, as the catalog has it (its signatures, description and examples), or as its fence defines
        /// it; `None` for a name that is no function.
        #[serde(skip_serializing_if = "Option::is_none")]
        function: Option<crate::functions::Function>,
        /// Where its fence is: a defined function's, or an `md.` function's signature in `@compmd/core`; `None` for
        /// one of CEL's.
        #[serde(skip_serializing_if = "Option::is_none")]
        definition: Option<DefinitionSite>,
    },
    /// An operator or a literal in an expression (spec §8.2).
    Syntax {
        /// Its entry in the catalog: how it is written, what it does for which types, and an example.
        syntax: crate::syntax::Syntax,
    },
    /// A key in the frontmatter, or a value CompMD reads.
    Frontmatter {
        /// The keys to it, outermost first: `["md", "data", "schema"]`.
        path: Vec<String>,
        /// What it holds; `None` for a key CompMD doesn't know.
        #[serde(skip_serializing_if = "Option::is_none")]
        about: Option<String>,
    },
    /// A type name in a declaration: an input's, a schema field's.
    Type {
        /// The name as written.
        name: String,
        /// What a value of the type is; `None` for a name that is no type.
        #[serde(skip_serializing_if = "Option::is_none")]
        takes: Option<KindHint>,
    },
}

/// A component a name stands for.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
#[non_exhaustive]
pub struct ComponentHint {
    /// Its name in the file that defines it, when an import renames it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub defined_as: Option<String>,
    /// What implements it: `compmd`, `processor`, or the host language as written (`jsx`, `svelte`, …).
    pub kind: String,
    /// Its signature; `None` for a host-language component without one, whose params go unchecked.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub signature: Option<Signature>,
    /// The file that defines it, as diagnostics name it; `None` for the processed document.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<String>,
    /// Whether the processor provides it: `@compmd/core` or an ambient pack.
    pub provided: bool,
    /// Where in that file it is defined.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub defined: Option<Range>,
}

/// Where a param comes from.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
#[non_exhaustive]
pub enum ParamOrigin {
    /// The component's signature declares it.
    Declared,
    /// A common param, which styles the component's box (spec §9.2).
    Common,
    /// `class`, `id`, `lang` or `dir` (spec §5.1).
    Attribute,
}

/// A param: what it is and what it takes.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct ParameterHint {
    /// Its key.
    pub name: String,
    /// Where it comes from.
    pub origin: ParamOrigin,
    /// What it takes.
    pub takes: KindHint,
    /// Whether an invocation must give it (F010 otherwise).
    pub required: bool,
    /// Its declared default, as written.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default: Option<String>,
    /// The declaration's `doc`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub doc: Option<String>,
    /// Whether it may carry a breakpoint, `md:gap=l` (spec §9.3).
    pub breakpoints: bool,
    /// What it takes when it is a `file` param; `None` for any other.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<FileHint>,
}

/// What a value may be: [`Kind`]'s fields, and how a message says it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
#[non_exhaustive]
pub struct KindHint {
    /// The words it takes; for a bound input, the inputs it can bind.
    pub tokens: Vec<String>,
    /// The forms it takes besides its tokens.
    pub forms: Vec<Form>,
    /// Values of its forms.
    pub examples: Vec<String>,
    /// How many space-separated values it takes.
    pub up_to: usize,
    /// Whether a flag, written without a value, is one.
    pub flag: bool,
    /// Whether a quoted string may hold it.
    pub quoted: bool,
    /// What it takes, as F009 says it.
    pub description: String,
}

impl KindHint {
    fn of(kind: &Kind) -> Self {
        Self {
            tokens: kind.tokens.iter().map(ToString::to_string).collect(),
            forms: kind.forms.to_vec(),
            examples: kind.examples.iter().map(ToString::to_string).collect(),
            up_to: kind.up_to,
            flag: kind.flag,
            quoted: kind.quoted,
            description: kind.describe(),
        }
    }

    /// A param of type `declared`, which may bind one of `inputs`.
    fn declared(declared: &DeclaredType, inputs: &[Input]) -> Self {
        let DeclaredType::Input { input } = declared else {
            return Self::of(&Kind::declared(declared));
        };
        let bound: Vec<&str> = inputs
            .iter()
            .filter(|known| binds(input, &known.declaration.declared))
            .map(|known| known.declaration.name.as_str())
            .collect();
        Self {
            forms: vec![Form::Name],
            quoted: false,
            description: format!("the name of {} under `md.inputs`", declared.written()),
            ..Self::of(&Kind::one_of(bound))
        }
    }
}

/// What may be written at a hint's range.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Completion {
    /// What a list shows.
    pub label: String,
    /// What replaces the range.
    pub text: String,
    /// What it is, in a few words.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    /// What its signature says of it, Markdown: a component's `doc` (spec §7.3).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub doc: Option<String>,
    /// The function it calls, when it is one: its signatures and what it gives, for its documentation.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub function: Option<crate::functions::Function>,
}

impl Completion {
    /// A completion that a list shows as `text` and that writes `text`, with `detail` and no documentation or function.
    #[must_use]
    pub fn new(text: &str, detail: Option<String>) -> Self {
        Self {
            label: text.to_string(),
            text: text.to_string(),
            detail,
            doc: None,
            function: None,
        }
    }

    /// The completion of `function`, written `text`, its detail the signature `written`.
    fn function(text: &str, written: Option<String>, function: crate::functions::Function) -> Self {
        Self {
            function: Some(function),
            ..Self::new(text, written)
        }
    }
}

/// The hint at code point `offset` of the processed document of `resolved`, whose `diagnostics` are those the
/// processor gives.
pub(crate) fn at(
    resolved: &Resolution,
    diagnostics: &[Diagnostic],
    offset: usize,
) -> Option<PositionalHint> {
    let place = Place::at(resolved, offset);
    let found = found(&place);
    let caret = Location::new(place.line, place.at + 1);
    let diagnostics: Vec<Diagnostic> = diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.file.is_none() && covers(&diagnostic.range, caret))
        .cloned()
        .collect();
    let hint = match found {
        Some(found) => PositionalHint {
            range: place.range(found.start, found.end),
            subject: Some(found.subject),
            completions: found.completions,
            diagnostics,
        },
        None if diagnostics.is_empty() => return None,
        None => PositionalHint {
            range: place.range(place.at, place.at),
            subject: None,
            completions: Vec::new(),
            diagnostics,
        },
    };
    Some(hint)
}

/// What the hint at `place` is about, by what holds it.
fn found(place: &Place) -> Option<HintMatch> {
    match surrounding(&place.document.root.children, place.offset) {
        Surrounding::Text => expression::interpolation(place).or_else(|| invocation::hint(place)),
        Surrounding::Frontmatter => frontmatter::hint(place),
        Surrounding::Code(code) => invocation::code_block(place, code),
        // The frontmatter's hints are YAML's: a TOML frontmatter has none.
        Surrounding::Toml | Surrounding::Opaque => None,
    }
}

/// Whether `range` holds `at`. A range without an end runs to the end of its line.
fn covers(range: &Range, at: Location) -> bool {
    let end = range
        .end
        .unwrap_or(Location::new(range.start.line, usize::MAX));
    range.start <= at && at <= end
}

/// The caret's line in the processed document.
struct Place<'r> {
    resolved: &'r Resolution,
    document: &'r Document,
    /// The caret's code point in the document.
    offset: usize,
    /// The line's number.
    line: usize,
    /// The line's code points.
    text: Vec<char>,
    /// The caret's index in `text`.
    at: usize,
}

impl<'r> Place<'r> {
    /// Code point `offset` of the processed document of `resolved`, on its line.
    fn at(resolved: &'r Resolution, offset: usize) -> Self {
        let document = resolved.document(resolved.main);
        let caret = document.line_starts.location(offset);
        let text: Vec<char> = document
            .lines()
            .line(caret.line)
            .unwrap_or("")
            .chars()
            .collect();
        Self {
            resolved,
            document,
            offset,
            line: caret.line,
            at: (caret.column - 1).min(text.len()),
            text,
        }
    }

    /// The range of the line's code points `start..end`.
    fn range(&self, start: usize, end: usize) -> Range {
        Range {
            start: Location::new(self.line, start + 1),
            end: Some(Location::new(self.line, end + 1)),
        }
    }

    /// The component `name` stands for in the document.
    fn component(&self, name: &str) -> Option<&Component> {
        match self.document.names.get(name)? {
            crate::resolve::Binding::Component(id, _) => Some(self.resolved.component(*id)),
            _ => None,
        }
    }

    /// What `name` stands for, for its hint.
    fn component_hint(&self, name: &str) -> Option<ComponentHint> {
        let component = self.component(name)?;
        let origin = components::origin(self.resolved, component);
        Some(ComponentHint {
            defined_as: (component.name != name).then(|| component.name.clone()),
            kind: components::kind(component),
            signature: component.signature.clone(),
            file: (origin != self.document.origin).then(|| origin.to_string()),
            provided: self.resolved.document(component.document).provided,
            defined: component.position.map(Range::from),
        })
    }

    /// The names, where they are defined, of the components whose uses hold the place, at any depth, in a default
    /// slot or a named one. Found by the tree's nesting rather than by the containers' spans: a container still being
    /// written has no closer yet, so its span is its opening line alone.
    fn open_components(&self) -> Vec<String> {
        let mut open = Vec::new();
        self.path_to_caret(&self.document.root.children, &mut open);
        open
    }

    /// Whether `nodes` hold the caret's line, with the components on the way to it pushed onto `open`.
    fn path_to_caret(&self, nodes: &[Node], open: &mut Vec<String>) -> bool {
        let line = self.line;
        nodes.iter().any(|node| {
            let Node::ComponentContainer(container) = node else {
                let holds = node.position().is_some_and(|position| {
                    position.start.line <= line && line <= position.end.line
                });
                return holds || self.path_to_caret(node.children(), open);
            };
            if container
                .position
                .is_some_and(|position| position.start.line == line)
            {
                return true;
            }
            let defined = self
                .component(&container.name)
                .map(|component| component.name.clone());
            let pushed = defined.is_some();
            open.extend(defined);
            let inside = self.path_to_caret(&container.children, open)
                || container
                    .slots
                    .iter()
                    .any(|slot| self.path_to_caret(&slot.children, open));
            if !inside && pushed {
                open.pop();
            }
            inside
        })
    }

    /// Every name the document can give a component here, each with what implements it and its signature's `doc`: a
    /// component whose signature names a `parent` only inside a use of it (spec §7.3).
    fn component_names(&self) -> Vec<Completion> {
        let open = self.open_components();
        let fits = |component: &Component| {
            component
                .signature
                .as_ref()
                .and_then(Signature::parent)
                .is_none_or(|parent| open.iter().any(|name| name == parent))
        };
        self.document
            .names
            .components()
            .filter(|(_, id)| fits(self.resolved.component(*id)))
            .map(|(name, id)| {
                let component = self.resolved.component(id);
                Completion {
                    doc: component
                        .signature
                        .as_ref()
                        .and_then(Signature::doc)
                        .map(str::to_string),
                    ..Completion::new(name, Some(components::kind(component)))
                }
            })
            .collect()
    }

    /// The params the component `name` takes: those its signature declares, then the common params and the
    /// attributes. A component without a signature, or a name that stands for none, takes those every component
    /// takes.
    fn params(&self, name: &str) -> Vec<ParameterHint> {
        let component = self.component(name);
        let inputs = &self.document.settings.inputs;
        let declared = component
            .and_then(|component| Some((component, component.signature.as_ref()?)))
            .into_iter()
            .flat_map(|(component, signature)| {
                signature
                    .params
                    .iter()
                    .map(move |declaration| declared(declaration, component, inputs))
            });
        let mut params: Vec<ParameterHint> = declared.collect();
        let universal: Vec<ParameterHint> = Universal::ALL
            .iter()
            .filter(|universal| params.iter().all(|param| param.name != universal.name()))
            .map(|universal| universal_param(*universal))
            .collect();
        params.extend(universal);
        params
    }

    /// The params a code block the code renderer `name` renders takes on its info string (spec §7.7): the
    /// renderer's, but `code`, which is the block's text, and `alt` and `render`. Its `controls` are on by default.
    fn block_params(&self, name: &str) -> Vec<ParameterHint> {
        let mut params: Vec<ParameterHint> = self
            .params(name)
            .into_iter()
            .filter(|param| param.name != CODE)
            .collect();
        for controls in params
            .iter_mut()
            .filter(|param| param.name == Universal::Controls.name())
        {
            controls.default = Some("true".to_string());
        }
        params.push(ParameterHint {
            name: "alt".to_string(),
            origin: ParamOrigin::Attribute,
            takes: KindHint::of(&Kind::declared(&DeclaredType::Name(TypeName::String))),
            required: false,
            default: None,
            doc: Some("The text alternative for screen readers.".to_string()),
            breakpoints: false,
            file: None,
        });
        params.push(render_param("output"));
        params
    }
}

/// The params a ` ```compmd ` example takes on its info string (spec §7.8): `render`, the common params, `class` and
/// `id`.
fn example_params() -> Vec<ParameterHint> {
    let styling = Universal::ALL
        .iter()
        .filter(|universal| universal.is_common() || matches!(universal.name(), "class" | "id"))
        .map(|universal| universal_param(*universal));
    std::iter::once(render_param("source"))
        .chain(styling)
        .collect()
}

/// The hint of a param every component takes: a common param or an attribute.
fn universal_param(universal: Universal) -> ParameterHint {
    ParameterHint {
        name: universal.name().to_string(),
        origin: if universal.is_common() {
            ParamOrigin::Common
        } else {
            ParamOrigin::Attribute
        },
        takes: KindHint::of(&universal.kind()),
        required: false,
        default: None,
        doc: None,
        breakpoints: universal.takes_breakpoint(),
        file: None,
    }
}

/// The hint of `render` on a rendered code block or an example, which shows `default` without it.
fn render_param(default: &str) -> ParameterHint {
    ParameterHint {
        name: "render".to_string(),
        origin: ParamOrigin::Attribute,
        takes: KindHint::of(&Kind::one_of(&Render::NAMES[..])),
        required: false,
        default: Some(default.to_string()),
        doc: Some("What shows: the drawing (`output`), the code (`source`), or the code, then the drawing (`both`).".to_string()),
        breakpoints: false,
        file: None,
    }
}

/// The hint of a declared param of `component`.
fn declared(declaration: &Declaration, component: &Component, inputs: &[Input]) -> ParameterHint {
    ParameterHint {
        name: declaration.name.clone(),
        origin: ParamOrigin::Declared,
        takes: KindHint::declared(&declaration.declared, inputs),
        required: !declaration.optional && declaration.default.is_none(),
        default: declaration.default.as_ref().map(written),
        doc: declaration.doc.clone(),
        breakpoints: component.takes_breakpoints(),
        file: FileHint::of(declaration),
    }
}

/// A default as a param would write it.
fn written(default: &DefaultValue) -> String {
    match default {
        DefaultValue::Param(value) => match value {
            ParamValue::Bare(text)
            | ParamValue::Json(text)
            | ParamValue::Class(text)
            | ParamValue::Id(text) => text.clone(),
            ParamValue::Expr(source) => format!("({source})"),
            ParamValue::Flag => "true".to_string(),
            ParamValue::String(parts) => {
                let text: String = parts
                    .iter()
                    .map(|part| match part {
                        StringPart::Text(text) => text.value.clone(),
                        StringPart::Interpolation(interpolation) => {
                            format!("{{{{{}}}}}", interpolation.path)
                        }
                    })
                    .collect();
                format!("\"{text}\"")
            }
        },
        DefaultValue::Yaml(serde_json::Value::String(text)) => text.clone(),
        DefaultValue::Yaml(value) => value.to_string(),
    }
}

/// What a hint found on its line: the code points `start..end` it is about, what they are, and what may replace
/// them.
struct HintMatch {
    start: usize,
    end: usize,
    subject: Subject,
    completions: Vec<Completion>,
}

#[cfg(test)]
mod tests;
