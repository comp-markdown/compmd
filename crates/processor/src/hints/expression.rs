//! Hints in interpolations and expressions (spec §8.1, §8.2): what each step of a path names, with its type and the
//! names at that step, and the profile's functions. A place sees what the validator gives it: `md`, a definition's
//! params in its body, and the names templates and macros bind.

use super::{Completion, HintMatch, Place, Subject, defined_function};
use crate::cel::namespaces::Namespace;
use crate::cel::{self, Program, Type};
use crate::md::{self, Signatures};
use crate::tree::{Container, Definition, DefinitionBody, Node, ParamValue, Signature};
use crate::validate::scope::Scope;
use serde::Serialize;

/// What a step of a path names.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct NameHint {
    /// The step, as written.
    pub name: String,
    /// Its type, as CEL writes it; `None` for a name nothing here has.
    #[serde(rename = "type", skip_serializing_if = "Option::is_none")]
    pub ty: Option<String>,
    /// What it is: "data from `./sales.csv`", "a param of `card`".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub about: Option<String>,
    /// The fields of a record, or of a list's records, each `name: type`.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub fields: Vec<String>,
}

/// What a place sees.
pub(super) struct PlaceScope<'r> {
    scope: Scope<'r>,
    /// The `compmd` definition whose body the place is in.
    definition: Option<(&'r str, &'r Signature)>,
    /// The names templates bind here, each with what it iterates, as written.
    bound: Vec<(String, String)>,
}

/// What code point `place.offset` sees.
pub(super) fn sees<'r>(place: &Place<'r>) -> PlaceScope<'r> {
    let mut sees = PlaceScope {
        scope: Scope::body(place.resolved, place.resolved.main),
        definition: None,
        bound: Vec::new(),
    };
    narrow_scope(place, &place.document.root.children, &mut sees);
    sees
}

/// Narrows what `sees` holds to the block of `nodes` the place is in, and the blocks in it.
fn narrow_scope<'r>(place: &Place<'r>, nodes: &'r [Node], sees: &mut PlaceScope<'r>) {
    let offset = place.offset;
    let starts_before = nodes.partition_point(|node| {
        node.position()
            .is_none_or(|position| position.start.offset <= offset)
    });
    let Some(block) = starts_before.checked_sub(1).map(|index| &nodes[index]) else {
        return;
    };
    match block {
        Node::ComponentDefinition(
            definition @ Definition {
                body: DefinitionBody::Compmd { children },
                ..
            },
        ) => {
            let signature = definition.signature.as_ref();
            sees.scope = Scope::definition(&place.document.settings, signature);
            sees.definition = signature.map(|signature| (definition.name.as_str(), signature));
            narrow_scope(place, children, sees);
        }
        Node::ComponentContainer(container) => {
            let past_opener = container
                .position
                .is_some_and(|position| position.end.offset < offset);
            let before_closer = container
                .close_position
                .is_none_or(|position| offset <= position.start.offset);
            if !(past_opener && before_closer) {
                return;
            }
            let slot = container.slots.iter().rev().find(|slot| {
                slot.position
                    .is_some_and(|position| position.start.offset <= offset)
            });
            bind(
                place,
                container,
                slot.map_or("default", |slot| &slot.name),
                sees,
            );
            narrow_scope(
                place,
                slot.map_or(&container.children, |slot| &slot.children),
                sees,
            );
        }
        _ => narrow_scope(place, block.children(), sees),
    }
}

/// Binds the name the template slot `slot` of `container` binds, when it is one (spec §7.5).
fn bind(place: &Place, container: &Container, slot: &str, sees: &mut PlaceScope) {
    let slots = place
        .component(&container.name)
        .and_then(|component| component.signature.as_ref()?.slots.as_ref());
    let template = slots
        .into_iter()
        .flatten()
        .filter(|declared| declared.name == slot)
        .find_map(|declared| {
            let template = declared.template.as_ref()?;
            Some((&template.each, &template.binding))
        });
    let Some((each, binding)) = template else {
        return;
    };
    let value = |key: &str| {
        container
            .params
            .iter()
            .find(|param| param.key.as_deref() == Some(key))
            .map(|param| &param.value)
    };
    let Some(ParamValue::Bare(bound)) = value(binding) else {
        return;
    };
    let (iterated, written) = match value(each) {
        Some(ParamValue::Expr(source)) => {
            (type_of(source, &sees.scope.cel()), format!("({source})"))
        }
        Some(ParamValue::Json(json)) => (
            serde_json::from_str(json)
                .ok()
                .map(|value| Type::of_json(&value)),
            json.clone(),
        ),
        Some(ParamValue::Bare(text)) => (None, text.clone()),
        _ => (None, each.clone()),
    };
    sees.scope = sees.scope.template(bound, element(iterated));
    sees.bound.push((bound.clone(), written));
}

/// The type of the expression `source` where `scope` is seen.
fn type_of(source: &str, scope: &cel::Scope) -> Option<Type> {
    Program::parse(source).ok()?.check(scope, &Signatures).ok()
}

/// The type of the elements of a list of type `list`.
fn element(list: Option<Type>) -> Type {
    match list {
        Some(Type::List(element)) => (*element).clone(),
        _ => Type::Dyn,
    }
}

/// Whether `c` can be in a path: an identifier's letters, digits and `_`.
fn in_name(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_'
}

/// The hint in an interpolation, `{{path}}`, on the caret's line.
pub(super) fn interpolation(place: &Place) -> Option<HintMatch> {
    let (text, at) = (&place.text, place.at);
    let open = (0..at.saturating_sub(1))
        .rev()
        .find(|&i| text[i] == '{' && text[i + 1] == '{')?;
    let escaped = open
        .checked_sub(1)
        .is_some_and(|before| text[before] == '\\');
    let closed = text[open + 2..at].windows(2).any(|pair| pair == ['}', '}']);
    if escaped || closed {
        return None;
    }
    let start = open
        + 2
        + text[open + 2..]
            .iter()
            .take_while(|c| matches!(c, ' ' | '\t'))
            .count();
    let end = start
        + text[start..]
            .iter()
            .take_while(|c| in_name(**c) || **c == '.')
            .count();
    if at < start || at > end {
        return None;
    }
    let sees = sees(place);
    Some(path(place, &sees, &text[..end], start, at, &[]))
}

/// The hint in the expression `source`, a param's value without its parentheses, whose caret is at `at`.
pub(super) fn expression(place: &Place, source: &[char], at: usize) -> Option<HintMatch> {
    if let Some(found) = super::syntax::syntax_at(source, at) {
        return Some(found);
    }
    let quotes = source[..at]
        .iter()
        .filter(|c| matches!(c, '"' | '\''))
        .count();
    if quotes % 2 == 1 {
        return None;
    }
    let start = at
        - source[..at]
            .iter()
            .rev()
            .take_while(|c| in_name(**c) || **c == '.')
            .count();
    let end = at + source[at..].iter().take_while(|c| in_name(**c)).count();
    if start == end || source[start].is_ascii_digit() {
        return None;
    }
    let sees = sees(place);
    let locals = locals(&sees, source, at);
    let rest = &source[end..];
    let called = rest
        .iter()
        .find(|c| !matches!(c, ' ' | '\t'))
        .is_some_and(|c| *c == '(');
    if called {
        return Some(function(place, source, start, end));
    }
    let mut found = path(place, &sees, &source[..end], start, at, &locals);
    // A first step is where a value starts, or an operator after one: the operators and literal forms are offered too,
    // and the document's own functions.
    if !source[start..at].contains(&'.') {
        found.completions.extend(super::syntax::completions());
        found
            .completions
            .extend(defined_function::completions(place, None));
    }
    Some(found)
}

/// The names the macros around `at` bind in `source`, `b` in `md.data.books.exists(b, …)`, with the types of the
/// elements they iterate and what they iterate, as written.
fn locals(sees: &PlaceScope, source: &[char], at: usize) -> Vec<(String, Type, String)> {
    let mut found: Vec<(String, Type, String)> = Vec::new();
    let names = cel::function_names(true);
    for dot in (0..at).filter(|&i| source[i] == '.') {
        let name_end = dot
            + 1
            + source[dot + 1..]
                .iter()
                .take_while(|c| in_name(**c))
                .count();
        let name: String = source[dot + 1..name_end].iter().collect();
        if source.get(name_end) != Some(&'(') || !names.contains(&name.as_str()) || name_end > at {
            continue;
        }
        let close = matching(source, name_end);
        if close.is_some_and(|close| close < at) {
            continue;
        }
        let var_start = name_end
            + 1
            + source[name_end + 1..]
                .iter()
                .take_while(|c| matches!(c, ' ' | '\t'))
                .count();
        let var_end = var_start
            + source[var_start..]
                .iter()
                .take_while(|c| in_name(**c))
                .count();
        if var_start == var_end || !source[var_end..].contains(&',') {
            continue;
        }
        let range_start = dot
            - source[..dot]
                .iter()
                .rev()
                .take_while(|c| in_name(**c) || **c == '.')
                .count();
        let range: String = source[range_start..dot].iter().collect();
        let mut scope = sees.scope.cel();
        for (name, ty, _) in &found {
            scope = scope.with(name.clone(), Type::clone(ty));
        }
        let iterated = resolve_type(&scope, &range.split('.').collect::<Vec<_>>());
        found.push((
            source[var_start..var_end].iter().collect(),
            element(iterated),
            range,
        ));
    }
    found
}

/// The index of the `)` that closes the `(` at `open`, if it is closed.
fn matching(source: &[char], open: usize) -> Option<usize> {
    let mut depth = 0usize;
    for (i, c) in source.iter().enumerate().skip(open) {
        match c {
            '(' => depth += 1,
            ')' => {
                depth -= 1;
                if depth == 0 {
                    return Some(i);
                }
            }
            _ => {}
        }
    }
    None
}

/// The type `segments` name where `scope` is seen, past `md.` functions' names too; `None` past a name nothing has.
fn resolve_type(scope: &cel::Scope, segments: &[&str]) -> Option<Type> {
    let (first, rest) = segments.split_first()?;
    let mut ty = scope.get(first)?.clone();
    for segment in rest {
        ty = match ty {
            Type::Record(fields) => fields.get(*segment)?.clone(),
            Type::Object(object) => object.field(segment)?.1,
            Type::Map(_, value) => (*value).clone(),
            Type::Dyn => Type::Dyn,
            _ => return None,
        };
    }
    Some(ty)
}

/// The fields a value of type `ty` has, or the fields of each of its elements, as `name: type`: a record's, or one of
/// a host's objects' (spec §8.6), in declared order.
fn fields(ty: &Type) -> Vec<(String, Type)> {
    match ty {
        Type::Record(fields) => fields
            .iter()
            .map(|(name, ty)| (name.clone(), ty.clone()))
            .collect(),
        Type::Object(object) => object
            .field_names()
            .filter_map(|name| Some((name.to_string(), object.field(name)?.1)))
            .collect(),
        Type::List(element) => match &**element {
            Type::Record(_) | Type::Object(_) => fields(element),
            _ => Vec::new(),
        },
        _ => Vec::new(),
    }
}

/// What a field `name` of one of a host's objects, of type `parent`, is, for its hover and completion: its label beside
/// its identifier when they differ, its type's, and its `doc` (spec §8.6).
fn object_field_about(parent: &Type, name: &str) -> Option<String> {
    let Type::Object(object) = parent else {
        return None;
    };
    let (field, _) = object.field(name)?;
    let named = if field.label == field.id {
        format!("`{}`", field.id)
    } else {
        format!("`{}` (`{}`)", field.label, field.id)
    };
    let about = format!("{named}, a field of `{object}`");
    Some(match &field.doc {
        Some(doc) => format!("{about}\n\n{doc}"),
        None => about,
    })
}

/// The hint on the path that ends at `end` of `text` and starts at `start`, whose caret is at `at`, with the names
/// `locals` bind there.
fn path(
    place: &Place,
    sees: &PlaceScope,
    text: &[char],
    start: usize,
    at: usize,
    locals: &[(String, Type, String)],
) -> HintMatch {
    let written: String = text[start..].iter().collect();
    let segments: Vec<&str> = written.split('.').collect();
    let step = text[start..at].iter().filter(|c| **c == '.').count();
    let step_start = start
        + segments[..step]
            .iter()
            .map(|segment| segment.chars().count() + 1)
            .sum::<usize>();
    let step_end = step_start + segments[step].chars().count();
    let mut scope = sees.scope.cel();
    for (name, ty, _) in locals {
        scope = scope.with(name.clone(), ty.clone());
    }
    let named = &segments[..=step];
    let ty = resolve_type(&scope, named);
    let parent = if step == 0 {
        None
    } else {
        resolve_type(&scope, &segments[..step])
    };
    let about = match ty {
        None => sees.scope.missing_space(&named.join(".")),
        Some(_) => parent
            .as_ref()
            .and_then(|parent| object_field_about(parent, segments[step])),
    }
    .or_else(|| about(place, sees, named, locals));
    let name = NameHint {
        name: segments[step].to_string(),
        ty: ty.as_ref().map(ToString::to_string),
        about,
        fields: ty
            .as_ref()
            .map(fields)
            .unwrap_or_default()
            .into_iter()
            .map(|(name, ty)| format!("{name}: {ty}"))
            .collect(),
    };
    let siblings: Vec<(String, Type)> = match &parent {
        None if step == 0 => scope
            .names()
            .map(|name| {
                (
                    name.to_string(),
                    scope.get(name).cloned().unwrap_or(Type::Dyn),
                )
            })
            .collect(),
        Some(Type::List(_)) | None => Vec::new(),
        Some(parent) => fields(parent),
    };
    let mut completions: Vec<Completion> = siblings
        .iter()
        .map(|(name, ty)| Completion {
            doc: parent
                .as_ref()
                .and_then(|parent| object_field_about(parent, name)),
            ..Completion::new(name, Some(ty.to_string()))
        })
        .collect();
    completions.extend(functions_after(place, &segments[..step], parent.as_ref()));
    HintMatch {
        start: step_start,
        end: step_end,
        subject: Subject::Path {
            path: segments[..=step].join("."),
            name,
        },
        completions,
    }
}

/// The functions a path's next step may call, after the steps `before`, whose type is `parent`: `md.`'s, an import's
/// or an extension's after their namespace, or the methods of the parent's type.
fn functions_after(place: &Place, before: &[&str], parent: Option<&Type>) -> Vec<Completion> {
    // A namespace of CEL's functions, `math.`, unless a variable has its name.
    let extension = match before {
        [name] if parent.is_none() => Namespace::from_name(name),
        _ => None,
    };
    // An import's namespace, whose functions a call names even where a variable has its name (spec §7.9).
    let imported = match before {
        [name] if place.document.functions.has_namespace(name) => Some(*name),
        _ => None,
    };
    if before == ["md"] {
        return md::MdFunction::NAMES
            .iter()
            .filter_map(|name| function_completion(name, "md.", false))
            .collect();
    }
    if imported.is_none() && extension.is_none() {
        // What a value of the parent's type is called with: `rows.` offers `size`, `map`, `filter`, ….
        return parent
            .map(crate::functions::of_type)
            .unwrap_or_default()
            .into_iter()
            .map(|function| {
                let written = signature(function.clone(), true);
                Completion::function(&function.name.clone(), written, function)
            })
            .collect();
    }
    let mut completions = imported
        .map(|imported| defined_function::completions(place, Some(imported)))
        .unwrap_or_default();
    if let Some(extension) = extension {
        let prefix = format!("{}.", extension.name());
        completions.extend(
            extension
                .function_names()
                .iter()
                .filter_map(|name| function_completion(name, &prefix, false)),
        );
    }
    completions
}

/// The completion of the catalog's function `name`, written after `prefix` (`md.`, or nothing), with its signature
/// as its detail.
fn function_completion(name: &str, prefix: &str, method: bool) -> Option<Completion> {
    let function = crate::functions::named(&format!("{prefix}{name}"))?;
    Some(Completion::function(
        name,
        signature(function.clone(), method),
        function,
    ))
}

/// A function's signature as written: the first that is called on a value when `method`, as `s.trim()`, else its
/// first.
fn signature(function: crate::functions::Function, method: bool) -> Option<String> {
    let signatures = function.signatures;
    let matching = signatures
        .iter()
        .position(|signature| signature.receiver.is_some() == method)
        .unwrap_or_default();
    signatures
        .into_iter()
        .nth(matching)
        .map(|signature| signature.written)
}

/// What the path `segments` names, in words.
fn about(
    place: &Place,
    sees: &PlaceScope,
    segments: &[&str],
    locals: &[(String, Type, String)],
) -> Option<String> {
    let settings = &place.document.settings;
    let text = match segments {
        ["md"] => "the document's own names: `doc`, `data`, `input`, `loop`, `slot`, `version`, `lang`, `tz`".to_string(),
        ["md", "doc"] => "the frontmatter's own keys".to_string(),
        ["md", "doc", keys @ ..] => format!("the frontmatter's `{}`", keys.join(".")),
        ["md", "data"] => "the data the frontmatter imports".to_string(),
        ["md", "data", name] => {
            let data = settings.data.iter().find(|data| data.name == *name)?;
            format!("data from `{}`", data.from.value)
        }
        ["md", "data", name, field, ..] => format!("the field `{field}` of `md.data.{name}`'s records"),
        ["md", "input"] => "the inputs the reader sets".to_string(),
        ["md", "input", name] => {
            let input = settings.inputs.iter().find(|input| input.declaration.name == *name)?;
            format!("the input `{name}`, {}", input.declaration.declared.written())
        }
        ["md", "loop"] => "the iteration of a template: `index`, `number`, `count`, `first`, `last`".to_string(),
        ["md", "loop", field] => loop_field(field)?.to_string(),
        ["md", "slot"] => "the default slot's content".to_string(),
        ["md", "slot", slot] => format!("the content of the slot `{slot}`"),
        ["md", "version"] => "the CompMD version the document is written in".to_string(),
        ["md", "lang"] => "the document's language, a BCP 47 tag".to_string(),
        ["md", "tz"] => "the render's time zone".to_string(),
        ["md", "tzdb"] => {
            "the release of the processor's own tzdb, which a pure expression's named time zones come from".to_string()
        }
        [name] => {
            if let Some((_, _, range)) = locals.iter().rev().find(|(local, ..)| local == name) {
                format!("each element of `{range}`")
            } else if let Some((_, written)) = sees.bound.iter().rev().find(|(bound, _)| bound == name) {
                format!("each element of `{written}`")
            } else {
                let (definition, signature) = sees.definition?;
                let declared = signature
                    .params
                    .iter()
                    .find(|param| param.name.replace('-', "_") == *name)?;
                match &declared.doc {
                    Some(doc) => format!("a param of `{definition}`: {doc}"),
                    None => format!("a param of `{definition}`"),
                }
            }
        }
        _ => return None,
    };
    Some(text)
}

/// What a field of `md.loop` holds (spec §8.3).
fn loop_field(field: &str) -> Option<&'static str> {
    Some(match field {
        "index" => "the element's position, from 0",
        "number" => "the element's position, from 1, for display",
        "count" => "how many elements there are",
        "first" => "whether it is the first element",
        "last" => "whether it is the last element",
        _ => return None,
    })
}

/// The hint on the name of a function called at `start..end` of `source`; the caret is in its name.
fn function(place: &Place, source: &[char], start: usize, end: usize) -> HintMatch {
    let written: String = source[start..end].iter().collect();
    let segments: Vec<&str> = written.split('.').collect();
    let (name, receiver) = segments
        .split_last()
        .expect("splitting gives at least one part");
    let name_start = end - name.chars().count();
    let extension = match receiver {
        [namespace] => Namespace::from_name(namespace),
        _ => None,
    };
    let imported = match receiver {
        [namespace] if place.document.functions.has_namespace(namespace) => Some(*namespace),
        _ => None,
    };
    let md = receiver == ["md"];
    let method = !md && extension.is_none() && imported.is_none() && !receiver.is_empty();
    let (names, prefix) = match extension {
        _ if md => (md::MdFunction::NAMES.to_vec(), "md.".to_string()),
        Some(extension) => (
            extension.function_names().to_vec(),
            format!("{}.", extension.name()),
        ),
        None => (
            if imported.is_some() {
                Vec::new()
            } else {
                cel::function_names(method)
            },
            imported
                .map(|namespace| format!("{namespace}."))
                .unwrap_or_default(),
        ),
    };
    let mut completions: Vec<Completion> = names
        .into_iter()
        .filter_map(|name| function_completion(name, &prefix, method))
        .collect();
    // The document's own functions where the call has no namespace, an import's where it has its namespace.
    if imported.is_some() || receiver.is_empty() {
        completions.extend(defined_function::completions(place, imported));
    }
    let shown = format!("{prefix}{name}");
    // A method is always CEL's; a call with no namespace or with one is the document's, an import's, or the profile's.
    let called = if method {
        defined_function::NamedFunction {
            function: crate::functions::named(name),
            definition: None,
        }
    } else {
        defined_function::named(place, &shown)
    };
    HintMatch {
        start: name_start,
        end,
        subject: Subject::Function {
            name: shown,
            function: called.function,
            definition: called.definition,
        },
        completions,
    }
}

#[cfg(test)]
mod tests;
