//! Params against signatures (spec §5.3, §9.2): unknown params and breakpoints (F008), values outside their type or
//! grammar (F009), missing required params (F010), the types of expressions (F024), bound inputs (F030), and names
//! that can't be bound (F013). Then the invocation's slots (F006, F018), and W102, W103, W120 and W134.

mod box_controls;
mod fence;
mod font_family;
mod missing_file;
mod slots;
mod state_file;

use super::Checker;
use super::scope::Scope;
use super::universal::Universal;
use crate::breakpoint::BREAKPOINTS;
use crate::cel::Type;
use crate::diagnostic::{Code, Fix, Location, Range};
use crate::md::DocumentSignatures;
use crate::nearest::nearest;
use crate::reserved::{self, Keyword};
use crate::resolve::{Binding, Component};
use crate::tree::{
    Container, Declaration, DeclaredType, Node, Param, ParamValue, Point, Position, Signature,
    SlotTemplate, StringPart, TypeName, start_of,
};
use crate::url_scheme::scheme;
use crate::values::Kind;
pub(super) use box_controls::UseBox;
use std::collections::{HashMap, HashSet};

/// The text of a bare value, or of a string without interpolations: what a misspelt token is looked for in.
pub(super) fn literal(value: &ParamValue) -> Option<String> {
    match value {
        ParamValue::Bare(text) => Some(text.clone()),
        ParamValue::String(parts) => parts
            .iter()
            .map(|part| match part {
                StringPart::Text(text) => Some(text.value.as_str()),
                StringPart::Interpolation(_) => None,
            })
            .collect(),
        _ => None,
    }
}

/// Whether an input declared `input` can be bound to a param declared `input<param>` (spec §7.3).
pub(crate) fn binds(param: &DeclaredType, input: &DeclaredType) -> bool {
    match (param, input) {
        (DeclaredType::Name(TypeName::Enum), DeclaredType::Enum { .. }) => true,
        (DeclaredType::Enum { members: wanted }, DeclaredType::Enum { members }) => {
            wanted == members
        }
        (DeclaredType::Name(wanted), DeclaredType::Name(name)) => wanted == name,
        (DeclaredType::Other(wanted), DeclaredType::Other(name)) => wanted == name,
        _ => false,
    }
}

/// Where a param's value is: past its key, `=` and breakpoint; for a flag, a class or an id, the param itself.
pub(crate) fn value_at(param: &Param) -> Location {
    let start = param
        .position
        .map(|position| position.start)
        .unwrap_or_default();
    let key = param.key.as_deref().unwrap_or("");
    let prefix = match param.value {
        ParamValue::Flag | ParamValue::Class(_) | ParamValue::Id(_) => 0,
        _ => {
            param
                .breakpoint
                .as_ref()
                .map_or(0, |breakpoint| breakpoint.chars().count() + 1)
                + key.chars().count()
                + 1
        }
    };
    Location::new(start.line, start.column + prefix)
}

/// A param's value, from [`value_at`] to the param's end: a quoted one's quotes go with it.
fn value_range(param: &Param) -> Range {
    Range {
        start: value_at(param),
        end: param.position.map(|position| position.end.into()),
    }
}

/// The fix that writes `text` as a param's value.
fn value_fix(param: &Param, text: &str) -> Option<Fix> {
    param.position?;
    Some(Fix {
        range: value_range(param),
        text: text.to_string(),
    })
}

/// The whole param, as written: its breakpoint, key and value.
fn param_at(param: &Param) -> Range {
    param
        .position
        .map_or_else(|| start_of(None).into(), Range::from)
}

/// Where a param's key is: past its breakpoint.
fn key_at(param: &Param) -> Location {
    let start = start_of(param.position);
    let prefix = param
        .breakpoint
        .as_ref()
        .map_or(0, |breakpoint| breakpoint.chars().count() + 1);
    Location::new(start.line, start.column + prefix)
}

/// A param's key, as [`key_at`] finds it.
fn key_range(param: &Param) -> Range {
    Range::spanning(key_at(param), param.key.as_deref().unwrap_or(""))
}

/// The component an invocation's params are checked against.
struct Target<'r> {
    component: &'r Component,
    signature: &'r Signature,
    /// Whether it has no box, so that params for a box are W120.
    contents: bool,
}

impl Target<'_> {
    /// Whether it is the built-in `keyword`.
    fn is(&self, keyword: Keyword) -> bool {
        self.component.keyword() == Some(keyword)
    }
}

/// A template slot of an invocation (spec §7.5).
#[derive(Debug)]
struct Template {
    /// The slot.
    slot: String,
    /// The name the author binds each element to.
    bound: String,
    /// The type of the elements.
    element: Type,
}

/// What an invocation's slots see: its template slots bind a name to each element.
#[derive(Debug, Default)]
pub(super) struct InvocationScope {
    templates: Vec<Template>,
}

impl InvocationScope {
    /// What the slot `name` sees, inside the invocation whose own scope is `outer`.
    pub(super) fn scope<'r>(&self, name: &str, outer: &Scope<'r>) -> Scope<'r> {
        self.templates
            .iter()
            .find(|template| template.slot == name)
            .map_or_else(
                || outer.clone(),
                |template| outer.template(&template.bound, template.element.clone()),
            )
    }
}

/// How a param of an invocation was judged.
enum Verdict {
    /// A declared param, with the type of its expression.
    Declared(Option<Type>),
    /// A param for the component's box: a common param, a class or an id.
    Universal,
    /// Treated as absent; a declared one isn't reported missing again (F010).
    Refused,
}

impl<'r> Checker<'r, '_> {
    /// Checks an invocation of `name`, and gives what its slots see.
    pub(super) fn invocation(
        &mut self,
        name: &str,
        params: &'r [Param],
        position: Option<Position>,
        container: Option<&'r Container>,
        scope: &Scope<'r>,
    ) -> InvocationScope {
        let start: Point = position.map(|position| position.start).unwrap_or_default();
        let resolved = self.resolved;
        let Some(Binding::Component(id, _)) = resolved.document(self.id).names.get(name) else {
            self.loose(params, scope);
            return InvocationScope::default();
        };
        let component = resolved.component(*id);
        if !component.body.supported(&resolved.policy) {
            self.report(
                Code::W102,
                Location::from(start),
                format!("this processor has no binding for `{name}`'s language or runtime, so it renders the fallback"),
            );
            self.fall_back(position);
        }
        let Some(signature) = &component.signature else {
            self.untyped(params, scope);
            return InvocationScope::default();
        };
        let target = Target {
            component,
            signature,
            contents: component.is_contents(),
        };
        let mut given = HashSet::new();
        let mut refused = HashSet::new();
        let mut types = HashMap::new();
        for param in params {
            let key = param.key.as_deref().unwrap_or("");
            match self.param(&target, param, scope) {
                Verdict::Declared(ty) => {
                    given.insert(key);
                    types.extend(ty.map(|ty| (key, ty)));
                }
                Verdict::Refused => {
                    refused.insert(key);
                    self.refuse_param(param);
                }
                Verdict::Universal => {}
            }
        }
        let required = signature
            .params
            .iter()
            .filter(|param| !param.optional && param.default.is_none());
        let mut falls_back = false;
        for declared in required.filter(|param| !given.contains(param.name.as_str())) {
            falls_back = true;
            // A refused value has been reported already.
            if !refused.contains(declared.name.as_str()) {
                self.report(
                    Code::F010,
                    Location::from(start),
                    format!(
                        "`{name}` needs `{}`; it renders its fallback",
                        declared.name
                    ),
                );
            }
        }
        if falls_back {
            self.fall_back(position);
        }
        if let Some(container) = container {
            self.slots(name, container, signature, start);
            if target.is(Keyword::Each)
                && !given.contains("join")
                && !refused.contains("join")
                && is_single_list_item(&container.children)
            {
                self.report(
                    Code::W103,
                    Location::from(start),
                    "the default slot is one list item, so each item becomes a list of its own; `join=list` makes one list",
                );
            }
        }
        InvocationScope {
            templates: templates(signature, params, &types),
        }
    }

    /// The params of a component without a signature (W105): the universal ones style the box the processor makes,
    /// the others go through unchecked.
    fn untyped(&mut self, params: &'r [Param], scope: &Scope<'r>) {
        for param in params {
            match param.key.as_deref().and_then(Universal::from_name) {
                Some(universal) => {
                    if !self.universal(universal, param, scope) {
                        self.refuse_param(param);
                    }
                }
                None => self.loose(std::slice::from_ref(param), scope),
            }
        }
    }

    /// The params of an unknown component, or ones nothing declares: their expressions and paths alone.
    fn loose(&mut self, params: &'r [Param], scope: &Scope<'r>) {
        for param in params {
            let at = value_at(param);
            match &param.value {
                ParamValue::Expr(source) => {
                    self.expression(source, at, scope, None, "", false);
                }
                ParamValue::String(parts) => self.string_paths(parts, at, scope),
                _ => {}
            }
        }
    }

    /// Checks one param of an invocation.
    fn param(&mut self, target: &Target<'r>, param: &'r Param, scope: &Scope<'r>) -> Verdict {
        if matches!(param.value, ParamValue::Class(_) | ParamValue::Id(_)) {
            if target.contents {
                self.no_box(param);
                return Verdict::Refused;
            }
            return Verdict::Universal;
        }
        let key = param.key.as_deref().unwrap_or("");
        if let Some(breakpoint) = param
            .breakpoint
            .as_deref()
            .filter(|b| !BREAKPOINTS.contains(b))
        {
            self.report(
                Code::F008,
                param_at(param),
                format!("`{breakpoint}` isn't a breakpoint; they are `sm`, `md` and `lg`. The param is ignored"),
            );
            return Verdict::Refused;
        }
        if let Some(declared) = target
            .signature
            .params
            .iter()
            .find(|declared| declared.name == key)
        {
            if param.breakpoint.is_some() && !target.component.takes_breakpoints() {
                self.no_breakpoint(param, key);
                return Verdict::Refused;
            }
            return self.declared(target, declared, param, scope);
        }
        match Universal::from_name(key) {
            Some(universal) if target.contents && universal.needs_box() => self.no_box(param),
            Some(universal) if self.universal(universal, param, scope) => {
                return Verdict::Universal;
            }
            Some(_) => {}
            None => {
                let known = target
                    .signature
                    .params
                    .iter()
                    .map(|declared| declared.name.as_str())
                    .chain(Universal::NAMES.iter().copied());
                let near = nearest(key, known);
                let hint =
                    near.map_or_else(String::new, |near| format!("; did you mean `{near}`?"));
                let fix = near.map(|near| Fix::replacing(key_at(param), key, near));
                let name = &target.component.name;
                self.report_fixed(
                    Code::F008,
                    key_range(param),
                    format!("`{name}` has no param `{key}`, so it is ignored{hint}"),
                    fix,
                );
            }
        }
        Verdict::Refused
    }

    fn no_box(&mut self, param: &Param) {
        self.report(
            Code::W120,
            param_at(param),
            "the component is `display=contents`, so it has no box for this param; ignored",
        );
    }

    fn no_breakpoint(&mut self, param: &Param, key: &str) {
        self.report(
            Code::F008,
            param_at(param),
            format!("`{key}` takes no breakpoint; the param is ignored"),
        );
    }

    /// A declared param's value against its declaration.
    fn declared(
        &mut self,
        target: &Target<'r>,
        declared: &Declaration,
        param: &'r Param,
        scope: &Scope<'r>,
    ) -> Verdict {
        let at = value_at(param);
        let value_range = value_range(param);
        let key = declared.name.as_str();
        if target.is(Keyword::Box) && param.is_display_contents() {
            self.report(
                Code::F009,
                value_range,
                "`display=contents` is only for a definition fence, which has the box it removes",
            );
            return Verdict::Refused;
        }
        match (&param.value, &declared.declared) {
            (ParamValue::Expr(_), DeclaredType::Name(TypeName::Name)) => self.refuse(
                value_range,
                &format!("`{key}` binds a name, written as is, not an expression"),
            ),
            (ParamValue::Expr(_), DeclaredType::Input { .. }) => self.refuse(
                value_range,
                &format!("`{key}` binds an input by its name, not an expression"),
            ),
            (ParamValue::Expr(source), declared_type) => {
                // `:value` shows an optional's value, or nothing when it is none (spec §8.4).
                let or_optional = target.is(Keyword::Value) && key == "of";
                let expected = Type::declared(declared_type);
                match self.expression(source, at, scope, Some(&expected), key, or_optional) {
                    Some(ty) => Verdict::Declared(Some(ty)),
                    None => Verdict::Refused,
                }
            }
            (value, DeclaredType::Input { input }) => {
                self.bind(target, key, value, input, value_range, scope)
            }
            (value, declared_type) => {
                if let ParamValue::String(parts) = value {
                    self.string_paths(parts, at, scope);
                }
                let kind = Kind::declared(declared_type);
                if !kind.accepts(value) && !self.of_own_scheme(value, declared_type) {
                    return self.refused(param, key, &kind);
                }
                if declared.write == Some(true) {
                    if !self.state_file(key, value, value_range) {
                        return Verdict::Refused;
                    }
                } else if *declared_type == DeclaredType::Name(TypeName::File) {
                    self.missing_file(value, at);
                }
                if let (ParamValue::Bare(bound), DeclaredType::Name(TypeName::Name)) =
                    (value, declared_type)
                {
                    if let Some(why) = reserved::as_binding(bound) {
                        self.report(Code::F013, value_range, why);
                    } else if let Some(why) = self
                        .resolved
                        .document(self.id)
                        .functions
                        .namespace_named(bound)
                    {
                        self.report(Code::W132, value_range, why);
                    }
                }
                Verdict::Declared(None)
            }
        }
    }

    /// Whether `value`, given a `file` or `url` param, is a URL of a scheme the host names as its own, which the param
    /// takes (spec §7.3, §15).
    fn of_own_scheme(&self, value: &ParamValue, declared: &DeclaredType) -> bool {
        matches!(declared, DeclaredType::Name(TypeName::File | TypeName::Url))
            && literal(value)
                .and_then(|text| scheme(&text))
                .is_some_and(|scheme| self.resolved.policy.owns_scheme(&scheme))
    }

    /// F009 for how a value is written, such as an expression where a name is bound: the param is treated as absent.
    fn refuse(&mut self, at: Range, message: &str) -> Verdict {
        self.report(
            Code::F009,
            at,
            format!("{message}; the param is treated as absent"),
        );
        Verdict::Refused
    }

    /// F009 for a value `key` doesn't take: what it takes, and the nearest token when one is close, with the fix
    /// that writes it. The only place that says what a param takes.
    fn refused(&mut self, param: &Param, key: &str, kind: &Kind) -> Verdict {
        let written = literal(&param.value);
        let near = written.as_deref().and_then(|written| kind.suggest(written));
        let hint = near.map_or_else(String::new, |near| format!("; did you mean `{near}`?"));
        self.report_fixed(
            Code::F009,
            value_range(param),
            format!(
                "`{key}` takes {}, so the param is treated as absent{hint}",
                kind.describe()
            ),
            near.and_then(|near| value_fix(param, near)),
        );
        Verdict::Refused
    }

    /// F009 for a `grid-area` naming no area of the box it is placed in, when that box's areas are known, with the fix
    /// that writes the nearest; whether it names one.
    fn names_area(&mut self, param: &Param) -> bool {
        let (Some(areas), Some(written)) = (self.areas.clone(), literal(&param.value)) else {
            return true;
        };
        if areas.contains(&written) {
            return true;
        }
        let near = nearest(&written, areas.iter().map(String::as_str));
        let hint = near.map_or_else(String::new, |near| format!("; did you mean `{near}`?"));
        self.report_fixed(
            Code::F009,
            value_range(param),
            format!(
                "`grid-area` names no area of the box it is placed in, whose areas are {}, so the param is treated as absent{hint}",
                areas.join(", ")
            ),
            near.and_then(|near| value_fix(param, near)),
        );
        false
    }

    /// A param of type `input<…>`: the name of a declared input of a type it binds (F030).
    fn bind(
        &mut self,
        target: &Target,
        key: &str,
        value: &ParamValue,
        input_type: &DeclaredType,
        at: Range,
        scope: &Scope,
    ) -> Verdict {
        let ParamValue::Bare(name) = value else {
            return self.refuse(at, &format!("`{key}` binds an input by its name"));
        };
        let Some(input) = scope.input(name) else {
            self.report(
                Code::F030,
                at,
                format!("no input `{name}` is declared under `md.inputs` of this document"),
            );
            return Verdict::Refused;
        };
        if !binds(input_type, &input.declaration.declared) {
            self.report(
                Code::F030,
                at,
                format!(
                    "`{key}` binds {}, but `{name}` is {}",
                    input_type.written(),
                    input.declaration.declared.written()
                ),
            );
            return Verdict::Refused;
        }
        if target.component.body.is_host() {
            self.found.bound_by_hosts.push(name.clone());
        }
        Verdict::Declared(None)
    }

    /// The param list of a ` ```compmd ` block that isn't a definition (spec §7.8): `render`, the common params, `class`
    /// and `id`, for the example's box; any other key is F008, and treated as absent, as a value its param doesn't
    /// take is.
    pub(super) fn example_params(&mut self, params: &'r [Param], scope: &Scope<'r>) {
        for param in params.iter().filter(|param| param.position.is_some()) {
            if matches!(param.value, ParamValue::Class(_) | ParamValue::Id(_)) {
                continue;
            }
            let key = param.key.as_deref().unwrap_or("");
            if let Some(universal) = Universal::from_name(key) {
                if !self.universal(universal, param, scope) {
                    self.refuse_param(param);
                }
                continue;
            }
            self.report(
                Code::F008,
                key_range(param),
                format!("a `compmd` example takes `render`, the common params, `class` and `id`, not `{key}`; it is ignored"),
            );
            self.refuse_param(param);
        }
    }

    /// A universal param's value against its grammar, and its breakpoint; whether it is accepted.
    fn universal(&mut self, universal: Universal, param: &'r Param, scope: &Scope<'r>) -> bool {
        let key = universal.name();
        if param.breakpoint.is_some() && !universal.takes_breakpoint() {
            self.no_breakpoint(param, key);
            return false;
        }
        let at = value_at(param);
        let value = &param.value;
        if matches!(value, ParamValue::Expr(_)) && !universal.takes_expression() {
            self.refuse(
                value_range(param),
                &format!("`{key}` is written as it is, not as an expression: it is decided as the document is written"),
            );
            return false;
        }
        if let ParamValue::Expr(source) = value {
            return self
                .expression(source, at, scope, Some(&Type::String), key, false)
                .is_some();
        }
        if let ParamValue::String(parts) = value {
            self.string_paths(parts, at, scope);
        }
        if universal == Universal::FontFamily {
            return self.font_family(param);
        }
        let kind = universal.kind();
        if !kind.accepts(value) {
            self.refused(param, key, &kind);
            return false;
        }
        universal != Universal::GridArea || self.names_area(param)
    }

    /// Type-checks an expression written at `at` (its `(`), against what `key` takes, or an optional of it when
    /// `or_optional`, a value shown that may be none (`:value`'s `of`, spec §8.4): F024 at the column inside it.
    /// Gives its type.
    pub(super) fn expression(
        &mut self,
        source: &str,
        at: Location,
        scope: &Scope,
        expected: Option<&Type>,
        key: &str,
        or_optional: bool,
    ) -> Option<Type> {
        let inside = Location::new(at.line, at.column + 1);
        let parsed = self.parse(source);
        let functions = &self.resolved.document(self.id).functions;
        let checked = parsed
            .as_ref()
            .map_err(Clone::clone)
            .and_then(|program| program.check(&scope.cel(), &DocumentSignatures::new(functions)));
        match checked {
            Err(error) => {
                let at = Location::new(inside.line, inside.column + error.at());
                let rewrite = parsed
                    .ok()
                    .and_then(|program| program.rewrite_at(error.at()));
                match rewrite {
                    Some(rewrite) => {
                        let start = Location::new(inside.line, inside.column + rewrite.at);
                        let fix = Fix::replacing(start, &rewrite.written, rewrite.text);
                        self.report_fixed(Code::F024, at, error.message(), Some(fix));
                    }
                    None => self.report(Code::F024, at, error.message()),
                }
                None
            }
            Ok(ty) => {
                let fits = expected.is_none_or(|expected| {
                    ty.fits(expected)
                        || (*expected == Type::Double && ty.is_numeric())
                        || (or_optional
                            && matches!(&ty, Type::Optional(value) if value.cel().fits(expected)))
                });
                if fits {
                    return Some(ty);
                }
                let expected = expected.map(ToString::to_string).unwrap_or_default();
                self.report(
                    Code::F024,
                    inside,
                    format!("`{key}` takes {expected}, but the expression gives {ty}"),
                );
                None
            }
        }
    }

    /// F014 for the interpolations of a quoted param whose `"` is at `at`.
    pub(super) fn string_paths(&mut self, parts: &[StringPart], at: Location, scope: &Scope) {
        let paths: Vec<&str> = parts
            .iter()
            .filter_map(|part| match part {
                StringPart::Interpolation(interpolation) => Some(interpolation.path.as_str()),
                StringPart::Text(_) => None,
            })
            .collect();
        if paths.is_empty() {
            return;
        }
        let start = Point {
            line: at.line,
            column: at.column,
            offset: 0,
        };
        for (path, at) in paths.into_iter().zip(self.lines.paths_from(start)) {
            self.path(path, at, scope);
        }
    }
}

/// Whether a default slot is a single list item, which `join=list` would make one list of (W103).
fn is_single_list_item(children: &[Node]) -> bool {
    matches!(children, [Node::List(list)] if list.children.len() == 1)
}

/// The template slots of an invocation: each slot, the name its `as` param binds, and the type of the elements of
/// its `each` param, when it is a list.
fn templates(
    signature: &Signature,
    params: &[Param],
    types: &HashMap<&str, Type>,
) -> Vec<Template> {
    let slots = signature.slots.as_deref().unwrap_or_default();
    slots
        .iter()
        .filter_map(|slot| {
            let name = &slot.name;
            let SlotTemplate { each, binding } = slot.template.as_ref()?;
            let bound = params.iter().find_map(|param| match &param.value {
                ParamValue::Bare(bound) if param.key.as_deref() == Some(binding.as_str()) => {
                    Some(bound.clone())
                }
                _ => None,
            })?;
            let element = match types.get(each.as_str()) {
                Some(Type::List(element)) => (**element).clone(),
                _ => Type::Dyn,
            };
            Some(Template {
                slot: name.clone(),
                bound,
                element,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests;
