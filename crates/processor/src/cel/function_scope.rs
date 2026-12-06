//! The functions an expression calls besides the profile's (spec §7.9): its document's own, by their names alone, and
//! each import's, by the import's namespace and their names.

use super::DocumentFunction;
use super::ast::Expr;
use super::namespaces::Namespace;
use crate::nearest::nearest;
use std::collections::BTreeMap;
use std::rc::Rc;

/// The functions a document's expressions call besides the profile's. A function's body has its own, of the
/// document it is defined in (spec §6.3, *scope is lexical*); functions share theirs, so cloning one is cheap.
#[derive(Clone, Debug, Default)]
pub struct FunctionScope {
    /// The document's own, called by their names alone.
    own: BTreeMap<String, Rc<DocumentFunction>>,
    /// Each import's, by its namespace, then by their names.
    namespaces: BTreeMap<String, BTreeMap<String, Rc<DocumentFunction>>>,
}

impl FunctionScope {
    /// Adds one of the document's own functions.
    pub(crate) fn add_own(&mut self, function: Rc<DocumentFunction>) {
        self.own.insert(function.name().to_string(), function);
    }

    /// Adds an import's functions, under `namespace`.
    pub(crate) fn add_namespace(
        &mut self,
        namespace: &str,
        functions: BTreeMap<String, Rc<DocumentFunction>>,
    ) {
        self.namespaces.insert(namespace.to_string(), functions);
    }

    /// The names of the document's own functions.
    pub(crate) fn own_names(&self) -> impl Iterator<Item = &str> {
        self.own.keys().map(String::as_str)
    }

    /// Whether it has the namespace `namespace`.
    pub(crate) fn has_namespace(&self, namespace: &str) -> bool {
        self.namespaces.contains_key(namespace)
    }

    /// The names of the functions the import whose namespace is `namespace` gives; `None` for a namespace it hasn't.
    pub(crate) fn namespace_names(&self, namespace: &str) -> Option<impl Iterator<Item = &str>> {
        self.namespaces
            .get(namespace)
            .map(|functions| functions.keys().map(String::as_str))
    }

    /// Whether it has the function `name`: the document's own when `namespace` is `None`, else the import's whose
    /// namespace it is.
    pub(crate) fn has(&self, namespace: Option<&str>, name: &str) -> bool {
        match namespace {
            None => self.own.contains_key(name),
            Some(namespace) => self
                .namespaces
                .get(namespace)
                .is_some_and(|functions| functions.contains_key(name)),
        }
    }

    /// Why a variable named `name` would lose its methods (W132): it is named as a namespace the document has, an
    /// import's or an extension's (spec §7.9, §8.2), whose functions a call on it is. `None` otherwise.
    pub(crate) fn namespace_named(&self, name: &str) -> Option<String> {
        let extension = name == "cel"
            || Namespace::from_name(name).is_some_and(|namespace| namespace != Namespace::Optional);
        (extension || self.namespaces.contains_key(name)).then(|| {
            format!(
                "`{name}` is a namespace: `{name}.f(…)` calls its functions, not this variable's methods, though its fields can be read"
            )
        })
    }

    /// The function a call `name(…)` (no `target`) or `target.name(…)` calls, when it is one of these: `None` when it
    /// is the profile's, or a method; an error, with the nearest name, for a namespace this has without the function.
    /// A namespaced call is the function even where a variable has the namespace's name (spec §7.9); in a namespace
    /// of CEL's (`math`), a function the import doesn't have is CEL's.
    pub(crate) fn called(
        &self,
        target: Option<&Expr>,
        name: &str,
    ) -> Option<Result<&Rc<DocumentFunction>, String>> {
        let Some(target) = target else {
            return self.own.get(name).map(Ok);
        };
        let Expr::Ident(namespace, _) = target else {
            return None;
        };
        let functions = self.namespaces.get(namespace)?;
        if !functions.contains_key(name) && Namespace::from_name(namespace).is_some() {
            return None;
        }
        Some(functions.get(name).ok_or_else(|| {
            let written = format!("{namespace}.{name}");
            let known: Vec<String> = functions
                .keys()
                .map(|known| format!("{namespace}.{known}"))
                .collect();
            match nearest(&written, known.iter().map(String::as_str)) {
                Some(near) => format!("unknown function '{written}'; did you mean '{near}'?"),
                None => format!("unknown function '{written}'"),
            }
        }))
    }
}
