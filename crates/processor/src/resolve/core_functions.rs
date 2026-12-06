//! `@compmd/core` declares each `md.` function with a function signature (spec §7.9), which says what the processor
//! implements: its params' names and types, and what it returns.

use super::CORE_TEXT;
use crate::cel::library::{Library, Param, Returns};
use crate::md::MdFunction;
use crate::tree::{FunctionDefinition, FunctionType, Node};
use crate::{ParseOptions, Processor};

/// The forms of a function its fence doesn't write, by the function and their params' names: a param of another
/// type at a place, which a signature can't write beside the other.
const OTHER_FORMS: [(&str, &[&str]); 3] = [
    ("date", &["d", "style"]),
    ("plural", &["n", "one", "other"]),
    ("plural", &["n", "one", "other", "locale"]),
];

/// Each function signature of `@compmd/core`, in written order.
fn signatures() -> Vec<FunctionDefinition> {
    let core = Processor::new("core.comp.md", CORE_TEXT).parse(&ParseOptions::default());
    core.tree()
        .children
        .iter()
        .filter_map(|node| match node {
            Node::FunctionDefinition(function) => Some(function.clone()),
            _ => None,
        })
        .collect()
}

/// The types a function signature writes for a param the processor's function takes as `param`.
fn param_types(param: Param) -> &'static [&'static str] {
    match param {
        Param::Number => &["number"],
        Param::String => &["string", "date"],
        Param::Timestamp => &["timestamp"],
        Param::Numbers => &["list<number>"],
        Param::List => &["list<json>"],
        Param::Map => &["map<string>"],
        other => panic!("no md. function takes {other:?}"),
    }
}

/// The type a function signature writes for what the processor's function returns as `returns`: `json` for an
/// optional, which no signature writes.
fn returns_type(returns: Returns) -> &'static str {
    match returns {
        Returns::String | Returns::Values(_) => "string",
        Returns::Date => "date",
        Returns::Int => "int",
        Returns::Double => "number",
        Returns::Timestamp => "timestamp",
        Returns::OptionalDouble | Returns::OptionalDate => "json",
        Returns::Groups(_) => "map<list<json>>",
        other => panic!("no md. function returns {other:?}"),
    }
}

#[test]
fn every_md_function_has_a_signature_that_writes_what_the_processor_implements() {
    let signatures = signatures();
    let names: Vec<&str> = signatures.iter().map(|f| f.name.as_str()).collect();
    assert_eq!(names, MdFunction::NAMES, "one signature for each, in order");
    let written = |ty: &FunctionType| {
        FunctionType::written(ty)
            .trim_start_matches("a ")
            .to_string()
    };
    for (function, fence) in MdFunction::ALL.iter().zip(&signatures) {
        let name = &fence.name;
        assert!(fence.is_signature() && fence.body.is_none(), "{name}");
        assert!(fence.signature.problems.is_empty(), "{name}");
        assert!(fence.signature.doc.is_some(), "{name} documents itself");
        let params = &fence.signature.params;
        let fence_names: Vec<&str> = params.iter().map(|p| p.name.as_str()).collect();
        let required = params.iter().take_while(|p| !p.optional).count();
        let definition = function.definition();
        let full = definition
            .overloads
            .iter()
            .find(|overload| overload.names == fence_names.as_slice())
            .unwrap_or_else(|| panic!("{name}: an overload takes the fence's params"));
        for (param, taken) in params.iter().zip(full.params) {
            let ty = written(&param.declared);
            assert!(
                param_types(*taken).contains(&ty.as_str()),
                "{name}'s {}: {ty}",
                param.name
            );
        }
        let returns = fence.signature.returns.as_ref().map(written);
        assert_eq!(
            returns.as_deref(),
            Some(returns_type(full.returns)),
            "{name}"
        );
        for overload in definition.overloads {
            let shorter =
                overload.names.len() >= required && fence_names.starts_with(overload.names);
            let other = OTHER_FORMS.contains(&(name.as_str(), overload.names));
            assert!(
                shorter || other,
                "{name}{:?} is a form its fence writes",
                overload.names
            );
        }
        assert!(
            definition
                .overloads
                .iter()
                .any(|overload| overload.names == &fence_names[..required]),
            "{name}: its required params are a form"
        );
    }
}
