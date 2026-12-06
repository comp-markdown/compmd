//! A document's functions (spec §7.9): those it defines, checked when defined (F009, F013, F024, F037, F039, W127),
//! those it imports, by namespace (F009, F013, F021, F023), and those it exports.

use super::{Loader, location};
use crate::cel::{self, DocumentFunction, FunctionScope, Program, Type};
use crate::diagnostic::{Code, Diagnostic, Location, Stage};
use crate::line_index::LineIndex;
use crate::reserved;
use crate::resolve::DocumentId;
use crate::settings::{Import, Names};
use crate::tree::{DeclaredType, DefinitionBody, FunctionDefinition, Node, TypeName};
use std::collections::{BTreeMap, HashMap};
use std::rc::Rc;

/// The functions a document exports, or an import takes, by name.
pub(crate) type FunctionTable = BTreeMap<String, Rc<DocumentFunction>>;

/// A function of the document whose header and name are sound, its body parsed, not yet checked.
struct FunctionDraft {
    definition: FunctionDefinition,
    body: Program,
    /// Where its body starts.
    body_at: Location,
    /// Whether one of its calls closes a cycle (F039), which leaves it undefined.
    cyclic: bool,
}

/// Where the depth-first walk over the drafts' calls is with a draft.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Visit {
    Unvisited,
    Open,
    Closed,
}

impl Loader<'_, '_> {
    /// The functions `import` takes from `target`, the document it loaded (`None` when it loaded none), added to
    /// `scope` under the import's namespace: the source's (`pack` the pack's name after its scope, else the document's
    /// file name), or its `as`.
    pub(super) fn import_functions(
        &mut self,
        id: DocumentId,
        import: &Import,
        source: &str,
        target: Option<DocumentId>,
        scope: &mut FunctionScope,
    ) {
        let Some(taken) = &import.functions else {
            return;
        };
        let Some(namespace) = self.namespace(id, import, source, scope) else {
            return;
        };
        let exported = target.map_or_else(FunctionTable::new, |target| {
            self.document(target).function_exports.clone()
        });
        let functions = match taken {
            Names::All(_) => exported,
            Names::Listed(entries) => entries
                .iter()
                .filter_map(|entry| {
                    let function = exported.get(&entry.name).cloned();
                    if function.is_none() && target.is_some() {
                        self.report(
                            id,
                            Code::F021,
                            entry.at,
                            format!(
                                "`{}` doesn't export the function `{}`",
                                import.from.value, entry.name
                            ),
                        );
                    }
                    Some((entry.name.clone(), function?))
                })
                .collect(),
        };
        if let Some(target) = target {
            self.documents[id.0]
                .function_documents
                .insert(namespace.clone(), target);
        }
        scope.add_namespace(&namespace, functions);
    }

    /// F021 for each function an import of a component file lists: such a file exports one component, and no
    /// function.
    pub(super) fn no_functions_in_file(&mut self, id: DocumentId, import: &Import) {
        let Some(Names::Listed(entries)) = &import.functions else {
            return;
        };
        for entry in entries {
            self.report(
                id,
                Code::F021,
                entry.at,
                format!(
                    "`{}` is a component file, which exports no function `{}`",
                    import.from.value, entry.name
                ),
            );
        }
    }

    /// The namespace of `import`'s functions: its `as`, or `source` in lower camel case. One that isn't a CEL
    /// identifier is F009, `md` or a reserved word F013, and one an earlier import gives F023; `None` for these.
    fn namespace(
        &mut self,
        id: DocumentId,
        import: &Import,
        source: &str,
        scope: &FunctionScope,
    ) -> Option<String> {
        let from = &import.from;
        let (namespace, at) = match &import.namespace {
            Some(written) => (written.value.clone(), written.at),
            None => (lower_camel_case(source), from.at),
        };
        if !is_identifier(&namespace) {
            let message = if import.namespace.is_some() {
                format!("`as` names a namespace, a CEL identifier such as `qr`, not `{namespace}`")
            } else {
                format!(
                    "the namespace `{namespace}`, from `{}`, isn't a CEL identifier: name one with `as`, such as `as: qr`",
                    from.value
                )
            };
            self.report(id, Code::F009, at, message);
            return None;
        }
        if let Some(why) = reserved::as_variable(&namespace) {
            self.report(
                id,
                Code::F013,
                at,
                format!("{why}: name another namespace with `as`"),
            );
            return None;
        }
        if scope.has_namespace(&namespace) {
            self.report(
                id,
                Code::F023,
                from.at,
                format!(
                    "an earlier import gives the namespace `{namespace}` already: name another with `as`"
                ),
            );
            return None;
        }
        Some(namespace)
    }

    /// The functions the document `id` defines, checked in turn and added to `scope`, which has its imports'; a
    /// function signature only in `@compmd/core`, whose functions the processor implements as `md.`.
    pub(super) fn define_functions(
        &mut self,
        id: DocumentId,
        scope: &mut FunctionScope,
    ) -> FunctionTable {
        let fences: Vec<FunctionDefinition> = self
            .document(id)
            .root
            .children
            .iter()
            .filter_map(|node| match node {
                Node::FunctionDefinition(function) => Some(function.clone()),
                _ => None,
            })
            .collect();
        if self.document(id).origin.is_core() {
            return FunctionTable::new();
        }
        let mut drafts: Vec<FunctionDraft> = Vec::new();
        for definition in fences {
            if let Some(draft) = self.draft(id, definition, &drafts) {
                drafts.push(draft);
            }
        }
        let index: HashMap<String, usize> = drafts
            .iter()
            .enumerate()
            .map(|(i, draft)| (draft.definition.name.clone(), i))
            .collect();
        let mut visits = vec![Visit::Unvisited; drafts.len()];
        let mut own = FunctionTable::new();
        for start in 0..drafts.len() {
            self.visit(id, start, &mut drafts, &index, &mut visits, scope, &mut own);
        }
        own
    }

    /// The draft of `definition`, when its header, its name and its body's syntax are sound; each problem reported.
    fn draft(
        &mut self,
        id: DocumentId,
        definition: FunctionDefinition,
        before: &[FunctionDraft],
    ) -> Option<FunctionDraft> {
        let mut sound = true;
        for problem in &definition.signature.problems {
            sound &= problem.code != Code::F009;
            self.report(
                id,
                problem.code,
                problem.range.start,
                problem.message.clone(),
            );
        }
        let places = &definition.places;
        if let Some(at) = places.signature {
            self.report(
                id,
                Code::F009,
                at,
                format!(
                    "only `@compmd/core` declares function signatures, whose functions the processor implements, so `{}` isn't defined",
                    definition.name
                ),
            );
            sound = false;
        }
        let name = &definition.name;
        if let Some(why) = name_refusal(name) {
            self.report(id, Code::F009, places.name, why);
            return None;
        }
        if let Some(why) = reserved_function_name(name) {
            self.report(id, Code::F013, places.name, why);
            return None;
        }
        if before.iter().any(|draft| draft.definition.name == *name) {
            self.report(
                id,
                Code::F013,
                places.name,
                format!(
                    "the document defines a function `{name}` already, so this one isn't defined"
                ),
            );
            return None;
        }
        self.check_function_types(id, &definition);
        let (Some(body), Some(body_at), true) = (&definition.body, places.body, sound) else {
            return None;
        };
        match Program::parse(body) {
            Ok(program) => Some(FunctionDraft {
                body: program,
                body_at,
                cyclic: false,
                definition,
            }),
            Err(error) => {
                self.report_body(id, body_at, body, &error);
                None
            }
        }
    }

    /// F037 for a type in a function's header that isn't a type: it takes, or gives, any value.
    fn check_function_types(&mut self, id: DocumentId, definition: &FunctionDefinition) {
        let signature = &definition.signature;
        let params = signature.params.iter().map(|param| {
            (
                &param.declared,
                param.type_at,
                format!("`{}` takes", param.name),
            )
        });
        let returns = signature.returns.iter().map(|returns| {
            (
                returns,
                signature.returns_at,
                format!("`{}` returns", definition.name),
            )
        });
        let unknown: Vec<(String, Location, String)> = params
            .chain(returns)
            .filter_map(|(declared, at, what)| Some((declared.unknown()?.to_string(), at?, what)))
            .collect();
        for (written, at, what) in unknown {
            self.report(
                id,
                Code::F037,
                at,
                format!("`{written}` isn't a type, so {what} any value"),
            );
        }
    }

    /// Visits the draft `at` and the drafts its calls reach, depth first in written order: F039 at a call that leads
    /// back to an open draft, which leaves the draft holding it undefined; each other draft checked once those it
    /// calls are, and added to `scope` and `own` when sound.
    #[allow(
        clippy::too_many_arguments,
        reason = "the walk's state, passed down each step of the recursion"
    )]
    fn visit(
        &mut self,
        id: DocumentId,
        at: usize,
        drafts: &mut [FunctionDraft],
        index: &HashMap<String, usize>,
        visits: &mut [Visit],
        scope: &mut FunctionScope,
        own: &mut FunctionTable,
    ) {
        if visits[at] != Visit::Unvisited {
            return;
        }
        visits[at] = Visit::Open;
        let calls: Vec<(String, usize)> = drafts[at]
            .body
            .bare_calls()
            .into_iter()
            .map(|(name, offset)| (name.to_string(), offset))
            .collect();
        for (name, offset) in calls {
            let Some(&callee) = index.get(&name) else {
                continue;
            };
            if visits[callee] == Visit::Open {
                let draft = &drafts[at];
                let location = body_location(draft.body_at, &draft.body_text(), offset);
                let message = if callee == at {
                    format!(
                        "`{name}` calls itself, so it isn't defined: a function's calls never lead back to it"
                    )
                } else {
                    format!(
                        "calling `{name}` leads back to `{}`, so `{0}` isn't defined: a function's calls never lead back to it",
                        draft.definition.name
                    )
                };
                self.report(id, Code::F039, location, message);
                drafts[at].cyclic = true;
            } else {
                self.visit(id, callee, drafts, index, visits, scope, own);
            }
        }
        visits[at] = Visit::Closed;
        if drafts[at].cyclic {
            return;
        }
        if let Some(function) = self.compile(id, &drafts[at], scope) {
            let function = Rc::new(function);
            own.insert(function.name().to_string(), Rc::clone(&function));
            scope.add_own(function);
        }
    }

    /// The function `draft` defines, its body checked against its params' types and its type against `returns`,
    /// calling the functions of `scope`; F024 at the body otherwise.
    fn compile(
        &mut self,
        id: DocumentId,
        draft: &FunctionDraft,
        scope: &FunctionScope,
    ) -> Option<DocumentFunction> {
        let signature = &draft.definition.signature;
        let params = signature
            .params
            .iter()
            .map(|param| (param.name.clone(), Type::of_function(&param.declared)))
            .collect();
        let returns = signature.returns.as_ref().map(Type::of_function)?;
        DocumentFunction::compile(
            &draft.definition.name,
            params,
            returns,
            draft.body.clone(),
            scope.clone(),
        )
        .map_err(|error| self.report_body(id, draft.body_at, &draft.body_text(), &error))
        .ok()
    }

    /// F024 for `error` in a function's `body`, which starts at `body_at`: found when the function is defined, as an
    /// expression's parse and type errors are when the document is validated.
    fn report_body(&mut self, id: DocumentId, body_at: Location, body: &str, error: &cel::Error) {
        let at = body_location(body_at, body, error.reported_at());
        let origin = &self.document(id).origin;
        let file = (*origin != self.main).then(|| origin.to_string());
        self.diagnostics.push(
            Diagnostic::new(Code::F024, at, error.message())
                .in_stage(Stage::Validate)
                .in_file(file),
        );
    }

    /// W132 for a param of the document's `compmd` definitions named as a namespace of `scope`, the document's, or
    /// an extension's: a call on it is the namespace's function.
    pub(super) fn namespace_params(&mut self, id: DocumentId, scope: &FunctionScope) {
        let named: Vec<(Location, String)> = self
            .document(id)
            .root
            .children
            .iter()
            .filter_map(|node| match node {
                Node::ComponentDefinition(definition)
                    if matches!(definition.body, DefinitionBody::Compmd { .. }) =>
                {
                    Some(definition)
                }
                _ => None,
            })
            .flat_map(|definition| {
                let at = location(definition.position);
                definition
                    .signature
                    .iter()
                    .flat_map(|signature| &signature.params)
                    .filter(|param| param.declared != DeclaredType::Name(TypeName::Name))
                    .filter_map(move |param| Some((at, scope.namespace_named(&param.name)?)))
            })
            .collect();
        for (at, why) in named {
            self.report(id, Code::W132, at, why);
        }
    }

    /// The functions the document `id` exports (spec §6.2): `"*"` every function it defines, a list those it names
    /// of them. A document never re-exports an imported function.
    pub(super) fn export_functions(&self, id: DocumentId, own: &FunctionTable) -> FunctionTable {
        let exported = self
            .document(id)
            .settings
            .export
            .as_ref()
            .and_then(|export| export.functions.as_ref());
        match exported {
            None => FunctionTable::new(),
            Some(Names::All(_)) => own.clone(),
            Some(Names::Listed(entries)) => entries
                .iter()
                .filter_map(|entry| Some((entry.name.clone(), Rc::clone(own.get(&entry.name)?))))
                .collect(),
        }
    }
}

impl FunctionDraft {
    /// The body as written.
    fn body_text(&self) -> String {
        self.definition.body.clone().unwrap_or_default()
    }
}

/// Where the code point `offset` of a function's `body`, which starts at `body_at`, is: its lines start at one
/// column.
fn body_location(body_at: Location, body: &str, offset: usize) -> Location {
    let within = LineIndex::new(body).location(offset);
    Location::new(
        body_at.line + within.line - 1,
        body_at.column + within.column - 1,
    )
}

/// Why `name` isn't a function's name, lower camel case: `None` when it is one.
fn name_refusal(name: &str) -> Option<String> {
    let mut chars = name.chars();
    let sound = chars.next().is_some_and(|first| first.is_ascii_lowercase())
        && chars.all(|c| c.is_ascii_alphanumeric());
    (!sound).then(|| {
        format!("a function's name is lower camel case, such as `wifiEscape`, not `{name}`; it isn't defined")
    })
}

/// Why `name` can't name a function, when it is CEL's or the profile's: `md`, a CEL reserved word, a function of the
/// profile or a macro (spec §7.9).
fn reserved_function_name(name: &str) -> Option<String> {
    if name == "md" {
        return Some(
            "`md` is CompMD's own namespace, so no function may be named it; it isn't defined"
                .into(),
        );
    }
    if reserved::as_variable(name).is_some() {
        return Some(format!(
            "`{name}` is a reserved word or type name of CEL, so no function may be named it; it isn't defined"
        ));
    }
    let profile = cel::function_names(false)
        .into_iter()
        .chain(cel::function_names(true))
        .any(|known| known == name);
    profile.then(|| {
        format!("`{name}` is a function or macro of the CEL profile, so no function may be named it; it isn't defined")
    })
}

/// Whether `name` is a CEL identifier: a letter or `_`, then letters, digits and `_`.
fn is_identifier(name: &str) -> bool {
    let mut chars = name.chars();
    chars
        .next()
        .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// `name` in lower camel case (spec §7.9): each `-`, `.` or `_` and the letter after it become that letter in upper
/// case; one before anything else stays.
fn lower_camel_case(name: &str) -> String {
    let mut camel = String::with_capacity(name.len());
    let mut chars = name.chars().peekable();
    while let Some(c) = chars.next() {
        match chars.peek() {
            Some(next) if matches!(c, '-' | '.' | '_') && next.is_alphabetic() => {
                camel.extend(next.to_uppercase());
                chars.next();
            }
            _ => camel.push(c),
        }
    }
    camel
}

/// The namespace source of a document imported by `path`: its file name without `.comp.md` and a trailing
/// `-functions`.
pub(super) fn document_stem(path: &str) -> &str {
    let file = path.rsplit('/').next().unwrap_or(path);
    let stem = file.strip_suffix(".comp.md").unwrap_or(file);
    stem.strip_suffix("-functions").unwrap_or(stem)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_namespace_is_its_source_in_lower_camel_case() {
        assert_eq!(lower_camel_case("qr-code"), "qrCode");
        assert_eq!(lower_camel_case("text"), "text");
        assert_eq!(lower_camel_case("a.b_c-d"), "aBCD");
        assert_eq!(lower_camel_case("kit-2"), "kit-2");
        assert_eq!(document_stem("./lib/text-functions.comp.md"), "text");
        assert_eq!(document_stem("dates.comp.md"), "dates");
        assert!(is_identifier("qrCode"));
        assert!(!is_identifier("kit-2"));
        assert!(!is_identifier(""));
    }

    #[test]
    fn a_function_is_named_in_lower_camel_case_and_not_as_cel_names_it() {
        assert_eq!(name_refusal("wifiEscape"), None);
        assert!(name_refusal("WifiEscape").is_some());
        assert!(name_refusal("wifi_escape").is_some());
        assert!(reserved_function_name("int").is_some());
        assert!(reserved_function_name("size").is_some());
        assert!(reserved_function_name("contains").is_some());
        assert!(reserved_function_name("has").is_some());
        assert!(reserved_function_name("map").is_some());
        assert!(reserved_function_name("md").is_some());
        assert_eq!(reserved_function_name("slug"), None);
    }

    #[test]
    fn a_body_location_counts_from_where_the_body_starts() {
        let at = Location::new(10, 3);
        assert_eq!(body_location(at, "a +\nb", 0), Location::new(10, 3));
        assert_eq!(body_location(at, "a +\nb", 4), Location::new(11, 3));
    }
}
