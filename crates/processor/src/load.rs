//! Stage 4a, loading (spec §8.6, §8.7, §11): the values of the processed document's inputs, and the data imports of
//! every loaded document, each typed by its schema.
//!
//! The processor does no I/O: data comes from the host's [`Files`](crate::host::Files) and
//! [`Packs`](crate::host::Packs), a [`Fetch`] for `https:` URLs and [`Data`] for `host:` sources. Since a `from` may
//! interpolate inputs, which sources a render needs depends on the inputs: the validated
//! [`Processor`](crate::Processor) lists them, so a host can fetch them before it loads.

mod format;
mod from;
mod inputs;
mod schema;

use crate::AllowedOrigins;
use crate::cel::{Key, OBJECT_KEY, ObjectReader, Value};
use crate::context::RenderContext;
use crate::diagnostic::{Code, Diagnostic, Location, Stage};
use crate::expanded::Inputs;
use crate::host::{CacheKey, Data, Fetch, FieldType, MissingResources, PendingResources};
use crate::resolve::{DocumentId, Origin, Resolution, Store};
use crate::settings::DataImport;
use crate::settings::DataSource;
use crate::validate::ValidationReport;
use format::{Format, SourceRecords};
use from::Target;
use indexmap::{IndexMap, IndexSet};
use std::collections::HashMap;
use std::rc::Rc;

/// What loading gave: the inputs' values, every document's data, and the diagnostics of stage 4a.
#[derive(Clone, Debug, Default)]
pub(crate) struct LoadedData {
    /// The processed document's inputs, with the values the render uses.
    pub(crate) inputs: Inputs,
    /// The diagnostics of stage 4a, until the processor takes them.
    pub(crate) diagnostics: Vec<Diagnostic>,
    /// The remote and `host:` sources that were pending (spec §8.6); its `packs` are empty.
    pub(crate) pending: PendingResources,
    data: HashMap<DocumentId, Value>,
    /// The expanded roots of the processed document's examples (spec §7.8), by where each one's fence starts, in code
    /// points: the processor expands them before the document, which places each at its block.
    pub(crate) examples: HashMap<usize, crate::expanded::Root>,
    /// The reader of the host's objects for this render (spec §8.6), when the host gives any: what it keeps lasts as
    /// long as the render, and it counts the values that didn't fit their fields.
    pub(crate) objects: Option<Rc<ObjectReader>>,
    /// The `from` of the first `host:` source that gave objects, and its file: where W128 is reported.
    objects_from: Option<(Option<String>, Location)>,
}

impl LoadedData {
    /// `md.data` of the document `id`: each data import by its name, `null` when it failed.
    pub(crate) fn data(&self, id: DocumentId) -> Value {
        self.data
            .get(&id)
            .cloned()
            .unwrap_or_else(|| Value::Map(Rc::default()))
    }

    /// W128 for each type and field whose values the host gave didn't fit it, so far (spec §8.6): at the `from` of
    /// the first `host:` source that gave objects.
    pub(crate) fn misfits(&self) -> Vec<Diagnostic> {
        let (Some(reader), Some((file, at))) = (&self.objects, &self.objects_from) else {
            return Vec::new();
        };
        reader
            .misfits()
            .into_iter()
            .map(|misfit| {
                let values = if misfit.count == 1 { "value" } else { "values" };
                let message = format!(
                    "{} {values} of `{}.{}` don't fit its type; they read as unset",
                    misfit.count, misfit.ty, misfit.field
                );
                Diagnostic::new(Code::W128, *at, message)
                    .in_file(file.clone())
                    .in_stage(Stage::Load)
            })
            .collect()
    }
}

/// The remote and `host:` sources a render with `context` needs, each once, in the order they are first written; the
/// remote URLs of origins `allowed_origins` doesn't allow; and the packs resolving found no release for.
pub(crate) fn sources(
    resolved: &Resolution,
    validated: &ValidationReport,
    context: &RenderContext,
    allowed_origins: &AllowedOrigins,
) -> MissingResources {
    let (inputs, _) = inputs::inputs_of(resolved, context);
    let input = inputs.value();
    let mut remote = IndexSet::new();
    let mut disallowed = IndexSet::new();
    let mut host = IndexSet::new();
    for (id, index, import) in all_imports(resolved) {
        let refused = validated.refuses_data(id, index);
        let (list, source) = match from::target(resolved, id, import, &input) {
            Ok(Target::Remote(url)) if !refused => (&mut remote, url),
            Ok(Target::Remote(url))
                if DataSource::Remote
                    .origin(&url)
                    .is_some_and(|origin| !allowed_origins.allows(origin)) =>
            {
                (&mut disallowed, url)
            }
            Ok(Target::Host(source)) if !refused => (&mut host, source),
            Ok(_) | Err(_) => continue,
        };
        list.insert(source);
    }
    MissingResources {
        remote: remote.into_iter().collect(),
        host: host.into_iter().collect(),
        disallowed: disallowed.into_iter().collect(),
        packs: resolved.missing.clone(),
    }
}

/// The cache key of each of the processed document's data imports, for the values `inputs` hold, in written order;
/// an import validating refused, or whose `from` gives no source, has none.
pub(crate) fn cache_keys(
    resolved: &Resolution,
    validated: &ValidationReport,
    inputs: &Inputs,
) -> Vec<CacheKey> {
    let input = inputs.value();
    imports(resolved, validated)
        .filter(|(id, _, _)| *id == resolved.main)
        .filter_map(|(id, _, import)| {
            let key = match from::target(resolved, id, import, &input).ok()? {
                Target::File(origin) => origin.to_string(),
                Target::Remote(url) => url,
                Target::Host(source) => format!("host:{source}"),
            };
            Some(CacheKey {
                name: import.name.clone(),
                key,
            })
        })
        .collect()
}

/// The host's sources of data: its files and packs, remote data and `host:` data.
pub(crate) struct Host<'a> {
    pub(crate) store: Store<'a>,
    pub(crate) fetch: &'a dyn Fetch,
    pub(crate) data: &'a dyn Data,
    /// Whether to report each `host:` source (W113), as the host asked for its ambient names (`Ambient::report`).
    pub(crate) report: bool,
}

/// Loads, stage 4a of spec §11: the inputs' values for `context`, and every data import that validating didn't
/// refuse, from `host`; a refused or failed import is its `fallback`, or `null` (spec §10.3).
pub(crate) fn load_data(
    resolved: &Resolution,
    validated: &ValidationReport,
    context: &RenderContext,
    host: &Host,
) -> LoadedData {
    let (inputs, diagnostics) = inputs::inputs_of(resolved, context);
    let mut loader = Loader {
        resolved,
        host,
        loaded: LoadedData {
            inputs,
            diagnostics,
            pending: PendingResources::default(),
            data: HashMap::new(),
            examples: HashMap::new(),
            objects: resolved
                .object_types
                .clone()
                .zip(host.data.objects())
                .map(|(types, objects)| ObjectReader::new(types, objects)),
            objects_from: None,
        },
    };
    let input = loader.loaded.inputs.value();
    let mut data: HashMap<DocumentId, IndexMap<Key, Value>> = HashMap::new();
    for (id, index, import) in all_imports(resolved) {
        let value = if validated.refuses_data(id, index) {
            loader.fallback(id, import).unwrap_or(Value::Null)
        } else {
            let target = from::target(resolved, id, import, &input);
            if let Ok(Target::Host(source)) = &target
                && host.report
            {
                loader.not_portable(id, import, source);
            }
            loader.import(id, import, &target)
        };
        data.entry(id)
            .or_default()
            .insert(Key::String(Rc::from(import.name.as_str())), value);
    }
    loader.loaded.data = data
        .into_iter()
        .map(|(id, fields)| (id, Value::Map(Rc::new(fields))))
        .collect();
    loader.loaded
}

/// Every data import validating didn't refuse: its document, its place, and it.
fn imports<'r>(
    resolved: &'r Resolution,
    validated: &'r ValidationReport,
) -> impl Iterator<Item = (DocumentId, usize, &'r DataImport)> {
    all_imports(resolved).filter(|(id, index, _)| !validated.refuses_data(*id, *index))
}

/// Whether `value`, a `host:` source's objects, is of the type the host named for the source: one object of its type,
/// or a list of them.
fn is_of(value: &Value, named: &FieldType) -> bool {
    match (named, value) {
        (FieldType::Object(id), Value::Object(object)) => object.ty().id() == id,
        (FieldType::List(element), Value::List(items)) => {
            items.iter().all(|item| is_of(item, element))
        }
        _ => false,
    }
}

/// Every data import of every loaded document: its document, its place in `md.data`, and it.
fn all_imports(resolved: &Resolution) -> impl Iterator<Item = (DocumentId, usize, &DataImport)> {
    resolved.ids().flat_map(move |id| {
        resolved
            .document(id)
            .settings
            .data
            .iter()
            .enumerate()
            .map(move |(index, import)| (id, index, import))
    })
}

/// A record dropped (F027): why, and the file and place it is at, when that is known.
#[derive(Clone, Debug, PartialEq, Eq)]
struct Violation {
    message: String,
    at: Option<(String, Location)>,
}

/// Why a source couldn't be loaded, and where inside it, when that is known.
#[derive(Debug)]
struct Failure {
    message: String,
    /// The file and the place in it.
    inside: Option<(String, Location)>,
    /// Whether the host is still getting the source (spec §8.6): no failure yet, so no F026.
    pending: bool,
}

impl Failure {
    fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            inside: None,
            pending: false,
        }
    }

    /// The file `name` couldn't be read at `at`.
    fn inside(message: String, name: &str, at: Location) -> Self {
        Self {
            inside: Some((name.to_string(), at)),
            ..Self::new(message)
        }
    }

    /// The host hasn't given the source, which it is still getting when `pending`.
    fn missing(message: String, pending: bool) -> Self {
        Self {
            pending,
            ..Self::new(message)
        }
    }
}

/// Loads the data of one render.
struct Loader<'r, 'h> {
    resolved: &'r Resolution,
    host: &'h Host<'h>,
    loaded: LoadedData,
}

impl Loader<'_, '_> {
    /// One data import: its source, else its fallback, typed by its schema. F026 when neither loads, and for a
    /// local file that doesn't, since `fallback` is for remote and `host:` sources (spec §8.6): its fallback is then
    /// only the recovery (this processor's choice, `crates/processor/README.md`).
    fn import(
        &mut self,
        id: DocumentId,
        import: &DataImport,
        target: &Result<Target, String>,
    ) -> Value {
        let local = matches!(target, Ok(Target::File(_)));
        let loaded = match target {
            Ok(target) => self.target(import, target),
            Err(why) => Err(Failure::new(why.clone())),
        };
        let host = matches!(target, Ok(Target::Host(_)));
        let named = self.named_type(import).cloned();
        let named = named.as_ref();
        let failure = match loaded {
            Ok(parsed) => match host.then(|| self.objects_in(&parsed.value)).flatten() {
                None if named.is_none() => return self.typed(id, import, parsed),
                Some(Ok(objects)) if named.is_none_or(|ty| is_of(&objects, ty)) => {
                    let file = self.resolved.file(id);
                    self.loaded
                        .objects_from
                        .get_or_insert((file, import.from.at));
                    return objects;
                }
                Some(Err(failure)) => failure,
                None | Some(Ok(_)) => Failure::new(format!(
                    "`{}` isn't a `{}`, the type the host named for it",
                    import.from.value,
                    named.map(ToString::to_string).unwrap_or_default()
                )),
            },
            Err(failure) => failure,
        };
        let fallback = self.fallback(id, import);
        match &fallback {
            _ if failure.pending => self.pending(target),
            None => self.failed(id, import, failure, "is null"),
            Some(_) if local => self.failed(id, import, failure, "is its fallback"),
            Some(_) => {}
        }
        fallback.unwrap_or(Value::Null)
    }

    /// Records `target`, a remote or `host:` source, as pending, once.
    fn pending(&mut self, target: &Result<Target, String>) {
        let pending = &mut self.loaded.pending;
        let (list, source) = match target {
            Ok(Target::Remote(url)) => (&mut pending.remote, url),
            Ok(Target::Host(source)) => (&mut pending.host, source),
            Ok(Target::File(_)) | Err(_) => return,
        };
        if !list.contains(source) {
            list.push(source.clone());
        }
    }

    /// The fallback of an import, typed; `None` without one, or when it fails too.
    fn fallback(&mut self, id: DocumentId, import: &DataImport) -> Option<Value> {
        let parsed = self.fallback_parsed(id, import)?;
        Some(self.typed(id, import, parsed))
    }

    fn fallback_parsed(&self, id: DocumentId, import: &DataImport) -> Option<SourceRecords> {
        let fallback = import.fallback.as_deref()?;
        let origin = self.resolved.document(id).origin.join(fallback).ok()?;
        self.file(&origin, import).ok()
    }

    /// A source's data.
    fn target(&self, import: &DataImport, target: &Target) -> Result<SourceRecords, Failure> {
        match target {
            Target::File(origin) => self.file(origin, import),
            Target::Remote(url) => {
                let fetched = self.host.fetch.fetch(url).ok_or_else(|| {
                    let pending = self.host.fetch.pending(url);
                    Failure::missing(format!("`{url}` couldn't be fetched"), pending)
                })?;
                let format = fetched
                    .content_type
                    .as_deref()
                    .and_then(Format::of_content_type)
                    .or_else(|| Format::of_path(from::path_of(url), import.delimiter))
                    .ok_or_else(|| Failure::new(format!("the format of `{url}` is unknown")))?;
                format.parse(url, &fetched.text)
            }
            Target::Host(source) => {
                let value = self.host.data.data(source).ok_or_else(|| {
                    let pending = self.host.data.pending(source);
                    Failure::missing(
                        format!("this processor doesn't provide `host:{source}`"),
                        pending,
                    )
                })?;
                Ok(SourceRecords::value(value))
            }
        }
    }

    /// The type the host named for `import`'s `host:` source (spec §8.6), when it named one.
    fn named_type(&self, import: &DataImport) -> Option<&FieldType> {
        let name = import.source.host_name(&import.from.value)?;
        self.resolved.object_types.as_ref()?.source(name)
    }

    /// The host's objects a `host:` source gives (spec §8.6): `None` when its data writes none, plain host data; the
    /// objects, read through this load's reader; or why they can't be, a type the host doesn't declare or a host that
    /// declares none, since `$object` is reserved.
    fn objects_in(&self, json: &serde_json::Value) -> Option<Result<Value, Failure>> {
        let object = |json: &serde_json::Value| json.get(OBJECT_KEY).is_some();
        let written = match json {
            serde_json::Value::Array(items) => items.iter().any(object),
            other => object(other),
        };
        if !written {
            return None;
        }
        let read = self
            .loaded
            .objects
            .as_ref()
            .and_then(|reader| reader.value(json));
        Some(read.ok_or_else(|| {
            Failure::new(format!(
                "the host gave `{OBJECT_KEY}` values that aren't objects of a type it declares"
            ))
        }))
    }

    /// A data file of the root folder or of a pack, by its extension.
    fn file(&self, origin: &Origin, import: &DataImport) -> Result<SourceRecords, Failure> {
        let name = origin.to_string();
        let text = self
            .host
            .store
            .read(origin)
            .ok_or_else(|| Failure::new(format!("`{name}` doesn't exist")))?;
        let format = Format::of_path(origin.path(), import.delimiter)
            .ok_or_else(|| Failure::new(format!("the format of `{name}` is unknown")))?;
        format.parse(&name, &text)
    }

    /// The data typed by the import's schema; each record that violates it, or that couldn't be read, is dropped,
    /// with F027.
    fn typed(&mut self, id: DocumentId, import: &DataImport, parsed: SourceRecords) -> Value {
        let (value, violations) = match &import.schema {
            Some(fields) => schema::apply_schema(parsed, fields),
            None => (parsed.value, parsed.dropped),
        };
        for violation in violations {
            let diagnostic = match violation.at {
                Some((file, at)) => {
                    Diagnostic::new(Code::F027, at, violation.message).in_file(Some(file))
                }
                None => Diagnostic::new(Code::F027, import.from.at, violation.message)
                    .in_file(self.resolved.file(id)),
            };
            self.loaded
                .diagnostics
                .push(diagnostic.in_stage(Stage::Load));
        }
        Value::from_json(&value)
    }

    /// W113 at a `host:` source's `from` (spec §8.6): its data is this processor's, so the document isn't portable.
    fn not_portable(&mut self, id: DocumentId, import: &DataImport, source: &str) {
        let diagnostic = Diagnostic::new(
            Code::W113,
            import.from.at,
            format!(
                "`host:{source}` is this processor's own data, so `md.data.{}` is empty where another processor renders the document",
                import.name
            ),
        );
        self.loaded.diagnostics.push(
            diagnostic
                .in_file(self.resolved.file(id))
                .in_stage(Stage::Load),
        );
    }

    /// F026: at the place inside the data file when known, else at the import's `from`, saying what `md.data.<name>`
    /// is instead (`recovered`).
    fn failed(&mut self, id: DocumentId, import: &DataImport, failure: Failure, recovered: &str) {
        let message = format!("{}; `md.data.{}` {recovered}", failure.message, import.name);
        let diagnostic = match failure.inside {
            Some((file, at)) => Diagnostic::new(Code::F026, at, message).in_file(Some(file)),
            None => {
                Diagnostic::new(Code::F026, import.from.at, message).in_file(self.resolved.file(id))
            }
        };
        self.loaded
            .diagnostics
            .push(diagnostic.in_stage(Stage::Load));
    }
}

#[cfg(test)]
mod tests;
