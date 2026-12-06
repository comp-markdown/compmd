//! The function a call names (spec §7.9, §8.2), with where its fence is: an `md.` function's signature in
//! `@compmd/core`, the document's own function, or an import's, in the document that defines it; and the defined
//! functions a call can name, for completion. A namespaced call is the import's function even where a variable or an
//! extension has the namespace's name, as the checker has it.

use super::{Completion, DefinitionSite, Place};
use crate::diagnostic::Range;
use crate::functions::{self, Function, of_definition};
use crate::resolve::{DocumentId, Resolution};
use crate::tree::{FunctionDefinition, Node};

/// A function a call names, as hints show it.
pub(super) struct NamedFunction {
    /// The function: the catalog's, or as its fence defines it; `None` for a name that is no function.
    pub(super) function: Option<Function>,
    /// Where its fence is; `None` for one of CEL's.
    pub(super) definition: Option<DefinitionSite>,
}

/// The function a call written `called(…)` names: `slug`, `md.currency`, `qrCode.wifiEscape`, `math.abs`. Not a
/// method's: `x.name(…)` is always CEL's.
pub(super) fn named(place: &Place, called: &str) -> NamedFunction {
    let resolved = place.resolved;
    let scope = &place.document.functions;
    let catalog = || NamedFunction {
        function: functions::named(called),
        definition: None,
    };
    match called.split_once('.') {
        None if scope.has(None, called) => defined(resolved, resolved.main, called, called),
        Some(("md", name)) => NamedFunction {
            definition: core(resolved).and_then(|core| site(resolved, core, name)),
            ..catalog()
        },
        Some((namespace, name)) => match place.document.function_documents.get(namespace) {
            Some(&id) if scope.has(Some(namespace), name) => defined(resolved, id, name, called),
            // An extension's (`math.abs`), or a name the import doesn't give.
            _ => catalog(),
        },
        None => catalog(),
    }
}

/// The defined functions a call can name with `namespace`, an import's, or with no namespace, the document's own,
/// each as a completion: its name, its signature and its `doc`.
pub(super) fn completions(place: &Place, namespace: Option<&str>) -> Vec<Completion> {
    let scope = &place.document.functions;
    let names: Vec<&str> = match namespace {
        None => scope.own_names().collect(),
        Some(namespace) => scope
            .namespace_names(namespace)
            .map(Iterator::collect)
            .unwrap_or_default(),
    };
    names
        .into_iter()
        .filter_map(|name| {
            let called = namespace.map_or_else(
                || name.to_string(),
                |namespace| format!("{namespace}.{name}"),
            );
            let function = named(place, &called).function?;
            let written = function
                .signatures
                .first()
                .map(|signature| signature.written.clone());
            Some(Completion {
                doc: Some(function.description.clone()).filter(|doc| !doc.is_empty()),
                ..Completion::function(name, written, function)
            })
        })
        .collect()
}

/// The function `name` the document `id` defines, called `called`, with its fence's place.
fn defined(resolved: &Resolution, id: DocumentId, name: &str, called: &str) -> NamedFunction {
    NamedFunction {
        function: fence(resolved, id, name).map(|fence| of_definition(called, fence)),
        definition: site(resolved, id, name),
    }
}

/// Where the fence of the function `name` of the document `id` is.
fn site(resolved: &Resolution, id: DocumentId, name: &str) -> Option<DefinitionSite> {
    let fence = fence(resolved, id, name)?;
    Some(DefinitionSite {
        file: resolved.file(id),
        range: fence.position.map(Range::from),
    })
}

/// The fence of the function `name` in the document `id`.
fn fence<'r>(
    resolved: &'r Resolution,
    id: DocumentId,
    name: &str,
) -> Option<&'r FunctionDefinition> {
    resolved
        .document(id)
        .root
        .children
        .iter()
        .find_map(|node| match node {
            Node::FunctionDefinition(function) if function.name == name => Some(function),
            _ => None,
        })
}

/// `@compmd/core`'s document.
fn core(resolved: &Resolution) -> Option<DocumentId> {
    resolved
        .ids()
        .find(|id| resolved.document(*id).origin.is_core())
}
