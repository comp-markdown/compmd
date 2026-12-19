//! Component definitions and their signatures in a document (spec §7, §12.1): the fences, the declared params and
//! slots, and their types.

use super::{Node, Param, ParamValue, Position, Print};
use crate::diagnostic::Location;
use crate::named::named;
use serde::ser::SerializeMap;
use serde::{Serialize, Serializer};
use serde_json::Value;

/// A component definition (spec §7).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Definition {
    /// The component's name, from `component=`.
    pub name: String,
    /// The source language, the info string's first word.
    pub language: String,
    /// The header of a `compmd` definition; `None` for a host language, whose signature comes from a signature
    /// fence.
    pub signature: Option<Signature>,
    /// The param list that ends the info string, which styles the component's box.
    pub params: Vec<Param>,
    /// The body.
    #[serde(flatten)]
    pub body: DefinitionBody,
    /// Where the fence is.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub position: Option<Position>,
}

/// The body of a component definition.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(untagged)]
pub enum DefinitionBody {
    /// A `compmd` definition's body, parsed as a document of its own.
    Compmd {
        /// The body's blocks.
        children: Vec<Node>,
    },
    /// A host-language definition's source.
    Host {
        /// The code.
        source: String,
        /// The `runtime=` attribute.
        runtime: Option<String>,
    },
}

/// A signature fence.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct SignatureFence {
    /// The component it gives a signature to.
    pub name: String,
    /// The signature; `None` when the fence isn't valid YAML.
    pub signature: Option<Signature>,
    /// The param list that ends the info string, which styles the box of the component it attaches to, as its
    /// definition fence's would (spec §7); empty without one.
    pub params: Vec<Param>,
    /// Where the fence is.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub position: Option<Position>,
}

/// A signature (spec §7.3).
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Signature {
    /// The declared params, in written order.
    pub params: Vec<Declaration>,
    /// The declared slots; `None` when the signature has no `slots` key, so the component takes no body.
    pub slots: Option<Vec<SlotDeclaration>>,
    /// How headings in a `compmd` body are leveled.
    pub headings: Headings,
    /// For a code renderer, the languages whose code blocks it renders, names of one language (spec §7.7); its
    /// `params` then include `code`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub renders: Option<Vec<String>>,
    /// What a use shows on paper (spec §7.3, §14); in JSON only when it is its fallback.
    #[serde(skip_serializing_if = "Print::is_drawn")]
    pub print: Print,
    /// Where `print` is written, and its value as written, when the signature has it: W122 when that is neither
    /// `drawn` nor `fallback`, or when the signature is a `compmd` definition's.
    #[serde(skip)]
    pub(crate) print_written: Option<(Location, String)>,
    /// Its `doc` and `examples`, when it has either (spec §7.3); boxed, since most signatures have none and every
    /// node of a tree is as large as a definition.
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    pub documentation: Option<Box<Documentation>>,
}

/// What a signature says of its component for people (spec §7.3).
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Documentation {
    /// What the component is and when to use it, Markdown.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub doc: Option<String>,
    /// Its examples, in written order.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub examples: Vec<SignatureExample>,
    /// The component it is meaningful only inside, as `tab` is in `tabs`: a use outside one is W129.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent: Option<String>,
    /// Its category, when it differs from its pack's: a label, as a pack's category is (the registry companion).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    /// Words a search finds it by, besides its name and `doc`.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub keywords: Vec<String>,
    /// Where each documentation key whose value has the wrong type is written, with what W127 says of it: the key
    /// is ignored.
    #[serde(skip)]
    pub(crate) misdocumented: Vec<(Location, String)>,
}

impl Signature {
    /// What the component is and when to use it, Markdown (spec §7.3).
    #[must_use]
    pub fn doc(&self) -> Option<&str> {
        self.documentation.as_ref()?.doc.as_deref()
    }

    /// Its examples, in written order (spec §7.3).
    #[must_use]
    pub fn examples(&self) -> &[SignatureExample] {
        self.documentation
            .as_ref()
            .map_or(&[], |documentation| &documentation.examples)
    }

    /// The component it is meaningful only inside, as `tab` is in `tabs` (spec §7.3).
    #[must_use]
    pub fn parent(&self) -> Option<&str> {
        self.documentation.as_ref()?.parent.as_deref()
    }

    /// Its category, when it differs from its pack's (spec §7.3).
    #[must_use]
    pub fn category(&self) -> Option<&str> {
        self.documentation.as_ref()?.category.as_deref()
    }

    /// Words a search finds it by (spec §7.3).
    #[must_use]
    pub fn keywords(&self) -> &[String] {
        self.documentation
            .as_ref()
            .map_or(&[], |documentation| &documentation.keywords)
    }

    /// Where each documentation key whose value has the wrong type is written, with what W127 says of it.
    pub(crate) fn misdocumented(&self) -> &[(Location, String)] {
        self.documentation
            .as_ref()
            .map_or(&[], |documentation| &documentation.misdocumented)
    }
}

/// A slot of a signature. In JSON, its name alone when it is neither a template slot nor documented; otherwise
/// `{name, each, as, doc}` with the keys it has (spec §12.1).
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub struct SlotDeclaration {
    /// The slot's name; `default` is the default slot.
    pub name: String,
    /// For a template slot, what it iterates (spec §7.5).
    pub template: Option<SlotTemplate>,
    /// Its `doc`, Markdown (spec §7.3).
    pub doc: Option<String>,
}

/// What a template slot iterates: it is rendered once per element of the array param `each`, bound to the name
/// param `as` (spec §7.5).
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub struct SlotTemplate {
    /// The array param it iterates.
    pub each: String,
    /// The `name` param that names the element.
    pub binding: String,
}

impl Signature {
    /// Whether it declares the slot `name`, as a slot line writes it.
    pub(crate) fn declares_slot(&self, name: &str) -> bool {
        self.slots.iter().flatten().any(|slot| slot.name == name)
    }
}

impl SlotDeclaration {
    /// A slot with no template and no `doc`.
    #[must_use]
    pub fn named(name: impl Into<String>) -> Self {
        Self {
            name: name.into(),
            template: None,
            doc: None,
        }
    }
}

impl Serialize for SlotDeclaration {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        if self.template.is_none() && self.doc.is_none() {
            return serializer.serialize_str(&self.name);
        }
        let mut map = serializer.serialize_map(None)?;
        map.serialize_entry("name", &self.name)?;
        if let Some(template) = &self.template {
            map.serialize_entry("each", &template.each)?;
            map.serialize_entry("as", &template.binding)?;
        }
        if let Some(doc) = &self.doc {
            map.serialize_entry("doc", doc)?;
        }
        map.end()
    }
}

/// An example of a signature (spec §7.3): CompMD source, processed as an example (spec §7.8) with the document that
/// holds the signature. In JSON, its source.
#[derive(Clone, Debug, PartialEq)]
#[non_exhaustive]
pub struct SignatureExample {
    /// The source.
    pub source: String,
    /// Where its first line starts in the document, and the indentation its other lines have there, for a literal
    /// block scalar (`|`), whose lines are the document's; `None` for one written otherwise, whose diagnostics are at
    /// the start of its value, `at`.
    pub(crate) lines: Option<ExampleLines>,
    /// Where its value starts in the document, when known.
    pub(crate) at: Option<Location>,
}

/// Where a literal block scalar's lines are in the document.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct ExampleLines {
    /// The document's line its first line is on.
    pub(crate) first: usize,
    /// The column, from 1, each of its lines starts at.
    pub(crate) column: usize,
}

impl Serialize for SignatureExample {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.source)
    }
}

/// How headings in a `compmd` definition's body are leveled (spec §7.2).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Headings {
    /// Shifted to fit under the heading the invocation is under.
    #[default]
    Relative,
    /// Kept at their written level.
    Absolute,
}

/// A declared param (spec §7.3).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[non_exhaustive]
pub struct Declaration {
    /// The param's name.
    pub name: String,
    /// Its type.
    #[serde(rename = "type")]
    pub declared: DeclaredType,
    /// Whether its type ends in `?`.
    pub optional: bool,
    /// Its default value.
    pub default: Option<DefaultValue>,
    /// The long form's `doc`.
    pub doc: Option<String>,
    /// A `file` param's `accept`: the media types and extensions the component takes (spec §7.3).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub accept: Option<Vec<String>>,
    /// A `file` param's `read`: `false` when the component only shows the file and offers it (spec §7.3).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read: Option<bool>,
    /// A `file` param's `write`: `Some(true)` when the component may write its file back, its state file (spec §7.3);
    /// only when the declaration makes it writable, with `accept` and without `read: false` (W127 otherwise).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub write: Option<bool>,
    /// Where the name F037 refuses in its type is written ([`DeclaredType::refused`]), in the document that declares
    /// it.
    #[serde(skip)]
    pub(crate) refused_at: Option<Location>,
    /// Where its type is written, in the document that declares it, when known.
    #[serde(skip)]
    pub(crate) type_at: Option<Location>,
    /// Where a `file` or `url` param's default is written (F009), in the document that declares it: it has none
    /// (spec §7.3), so the default is left out.
    #[serde(skip)]
    pub(crate) refused_default_at: Option<Location>,
    /// A short form's unquoted default with more after its first white space, which the default leaves out (F011).
    #[serde(skip)]
    pub(crate) unquoted: Option<UnquotedDefault>,
}

/// A short form's default written unquoted with spaces in it (`string = Klara and the Sun`), which ends at its first
/// white space (spec §7.3), in the document that declares it.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct UnquotedDefault {
    /// Where the default starts.
    pub(crate) at: Location,
    /// The default as written, all of it.
    pub(crate) text: String,
    /// Where what it leaves out starts.
    pub(crate) rest_at: Location,
}

named! {
    /// A type name of a declaration (spec §7.3), and `enum`, which `input<enum>` binds.
    pub enum TypeName {
        /// Text.
        String = "string",
        /// A number, a CEL `double`.
        Number = "number",
        /// `true` or `false`.
        Boolean = "boolean",
        /// A day, `YYYY-MM-DD`.
        Date = "date",
        /// A list of any values.
        Array = "array",
        /// A map from strings to any values.
        Object = "object",
        /// Any value JSON has: `null`, a boolean, a number, a string, a list or a map; CEL's `dyn`.
        Json = "json",
        /// A length: `px`, `rem`, `em` or `%` (spec §9.4).
        Length = "length",
        /// A space: `none`, `s`, `m`, `l` or a length (spec §9.4).
        Space = "space",
        /// A CSS color (spec §9.4).
        Color = "color",
        /// Grid tracks: lengths, `fr`, `auto`, `minmax()`, `repeat()` … (spec §9.4).
        Tracks = "tracks",
        /// Grid areas: quoted rows of area names, all as long (spec §9.4).
        Areas = "areas",
        /// A background: a token or a CSS color (spec §9.4).
        Surface = "surface",
        /// A border: a token or a CSS border (spec §9.4).
        Border = "border",
        /// A corner radius: a token or a length (spec §9.4).
        Radius = "radius",
        /// A shadow: `none`, `s`, `m` or `l` (spec §9.4).
        Shadow = "shadow",
        /// An angle: degrees from `-15deg` to `15deg` (spec §9.4).
        Angle = "angle",
        /// A name the author binds, written as is: never read as an expression.
        Name = "name",
        /// A file a component draws from or offers, written as a destination; the component gets the file (spec §7.3).
        File = "file",
        /// A page a component shows in a frame of its own, written as a destination (spec §7.3).
        Url = "url",
        /// Any enum, in `input<enum>`.
        Enum = "enum",
    }
}

impl Serialize for TypeName {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.name())
    }
}

/// A declared type (spec §7.3).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(untagged)]
#[non_exhaustive]
pub enum DeclaredType {
    /// A type name: `string`, `length`, ….
    Name(TypeName),
    /// A name that isn't one of the type names, as written: any value fits it, as `dyn`.
    Other(String),
    /// An enum, `a | b`.
    Enum {
        /// The members, in written order.
        #[serde(rename = "enum")]
        members: Vec<String>,
    },
    /// A bound input, `input<type>`.
    Input {
        /// The input's type.
        input: Box<DeclaredType>,
    },
}

impl DeclaredType {
    /// The type a name stands for: one of the type names, or another name as written.
    pub(crate) fn named(name: &str) -> Self {
        TypeName::from_name(name).map_or_else(|| Self::Other(name.to_string()), Self::Name)
    }

    /// The name it is written with when that isn't a type name: `numbr`, alone or in `input<numbr>`.
    pub(crate) fn unknown(&self) -> Option<&str> {
        match self {
            Self::Other(name) => Some(name),
            Self::Input { input } => input.unknown(),
            Self::Name(_) | Self::Enum { .. } => None,
        }
    }

    /// The type name `input<…>` binds that an input can't have: `file` or `url`, since a file is never an input's
    /// value (spec §7.3).
    pub(crate) fn not_an_input(&self) -> Option<&'static str> {
        match self {
            Self::Input { input } => match input.as_ref() {
                Self::Name(name @ (TypeName::File | TypeName::Url)) => Some(name.name()),
                _ => None,
            },
            _ => None,
        }
    }

    /// The name F037 refuses in it, as written: one that isn't a type name, or one an input can't have.
    pub(crate) fn refused(&self) -> Option<&str> {
        self.unknown().or_else(|| self.not_an_input())
    }

    /// The type as messages write it: `a number`, `one of a, b`, `an input of a date`.
    #[must_use]
    pub fn written(&self) -> String {
        match self {
            Self::Name(name) => format!("a {}", name.name()),
            Self::Other(name) => format!("a {name}"),
            Self::Enum { members } => format!("one of {}", members.join(", ")),
            Self::Input { input } => format!("an input of {}", input.written()),
        }
    }
}

/// A declared default (spec §12.1).
#[derive(Clone, Debug, PartialEq)]
pub enum DefaultValue {
    /// A short form's default, a param value.
    Param(ParamValue),
    /// A long form's default, a YAML value.
    Yaml(Value),
}

impl Serialize for DefaultValue {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut map = serializer.serialize_map(Some(2))?;
        match self {
            Self::Param(value) => {
                map.serialize_entry("kind", value.kind())?;
                value.serialize_value(&mut map)?;
            }
            Self::Yaml(value) => {
                map.serialize_entry("kind", "yaml")?;
                map.serialize_entry("value", value)?;
            }
        }
        map.end()
    }
}
