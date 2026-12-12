//! A component's params as a snippet: each required param with a value its type takes first as a tab stop, from its
//! signature. The others are left to the param completion inside the braces: a snippet's choice can't offer none of
//! them (VS Code takes a choice with an empty option as literal text).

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
fn value_stop(declared: &DeclaredType, name: &str, stops: &mut Stops) -> String {
    let stop = stops.take();
    match declared {
        DeclaredType::Enum { members } => {
            let options: Vec<String> = members.iter().map(|member| option(member)).collect();
            format!("${{{stop}|{}|}}", options.join(","))
        }
        DeclaredType::Name(TypeName::Boolean) => format!("${{{stop}|true,false|}}"),
        DeclaredType::Name(TypeName::Number) => format!("${{{stop}:0}}"),
        DeclaredType::Name(TypeName::String) => format!("\"${{{stop}:{name}}}\""),
        DeclaredType::Name(TypeName::Array) => format!("(${{{stop}:[]}})"),
        DeclaredType::Name(TypeName::Object) => format!("(${{{stop}:{{\\}}}})"),
        DeclaredType::Name(TypeName::Json) => format!("(${{{stop}:md.data.{name}}})"),
        DeclaredType::Name(TypeName::Space) => format!("${{{stop}|m,s,l,none|}}"),
        _ => format!("${{{stop}:{name}}}"),
    }
}

/// `member` as a choice's option, its `\`, `,` and `|` escaped.
pub(super) fn option(member: &str) -> String {
    member
        .chars()
        .flat_map(|c| {
            matches!(c, '\\' | ',' | '|')
                .then_some('\\')
                .into_iter()
                .chain([c])
        })
        .collect()
}

/// Whether a use must give the param: neither optional nor defaulted.
fn required(param: &Declaration) -> bool {
    !param.optional && param.default.is_none()
}

/// The required params of `signature` with their values, as written inside a param list; empty when it has none.
pub(super) fn params(signature: &Signature, stops: &mut Stops) -> String {
    let written: Vec<String> = signature
        .params
        .iter()
        // A code renderer's `code` is its block's text, never written as a param.
        .filter(|param| required(param) && !(signature.renders.is_some() && param.name == "code"))
        .map(|param| {
            format!(
                "{}={}",
                param.name,
                value_stop(&param.declared, &param.name, stops)
            )
        })
        .collect();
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
