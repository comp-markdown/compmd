//! A component's params as a snippet: each required param with a value its type takes first as a tab stop, and the
//! others offered in a choice, from its signature.

use compmd::tree::{Declaration, DeclaredType, Signature, TypeName};

/// The tab stops of one snippet, numbered from 1 as they are taken.
#[derive(Debug, Default)]
pub(super) struct Stops {
    next: u32,
}

impl Stops {
    /// The next stop's number.
    pub(super) fn take(&mut self) -> u32 {
        self.next += 1;
        self.next
    }
}

/// A param's value as a tab stop: the value its type takes first, or a choice of its members.
fn value(declared: &DeclaredType, name: &str, stops: &mut Stops) -> String {
    let stop = stops.take();
    match declared {
        DeclaredType::Enum { members } => format!("${{{stop}|{}|}}", members.join(",")),
        DeclaredType::Name(TypeName::Boolean) => format!("${{{stop}|true,false|}}"),
        DeclaredType::Name(TypeName::Number) => format!("${{{stop}:0}}"),
        DeclaredType::Name(TypeName::String) => format!("\"${{{stop}:{name}}}\""),
        DeclaredType::Name(TypeName::Array) => format!("(${{{stop}:[]}})"),
        DeclaredType::Name(TypeName::Object) => format!("(${{{stop}:{{}}}})"),
        DeclaredType::Name(TypeName::Space) => format!("${{{stop}|m,s,l,none|}}"),
        _ => format!("${{{stop}:{name}}}"),
    }
}

/// Whether a use must give the param: neither optional nor defaulted.
fn required(param: &Declaration) -> bool {
    !param.optional && param.default.is_none()
}

/// The params of `signature` as written inside a param list: the required ones with their values, then a choice of
/// the others' keys, empty first; empty when it has neither.
pub(super) fn params(signature: &Signature, stops: &mut Stops) -> String {
    let mut written: Vec<String> = signature
        .params
        .iter()
        // A code renderer's `code` is its block's text, never written as a param.
        .filter(|param| required(param) && !(signature.renders.is_some() && param.name == "code"))
        .map(|param| {
            format!(
                "{}={}",
                param.name,
                value(&param.declared, &param.name, stops)
            )
        })
        .collect();
    let others: Vec<String> = signature
        .params
        .iter()
        .filter(|param| !required(param))
        .map(|param| format!("{}=", param.name))
        .collect();
    if !others.is_empty() {
        written.push(format!("${{{}|,{}|}}", stops.take(), others.join(",")));
    }
    written.join(" ")
}

/// `params` in braces, after `separator`; nothing when there are none.
pub(super) fn param_list(
    signature: Option<&Signature>,
    separator: &str,
    stops: &mut Stops,
) -> String {
    let written = signature
        .map(|signature| params(signature, stops))
        .unwrap_or_default();
    if written.is_empty() {
        String::new()
    } else {
        format!("{separator}{{{written}}}")
    }
}
