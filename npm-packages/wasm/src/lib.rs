//! The CompMD processor as WebAssembly. A request and its result cross as JSON text (see `request`), and a document
//! kept open for an editor takes edits in UTF-16 positions and gives what changed (see `document`); time zone offsets
//! come from the page's `Intl`, so the module carries no zone data. The npm package `@compmd/processor` wraps it with
//! types.

mod document;
mod host_data;
mod objects;
mod pure;
mod reader;
mod request;
mod text;

use compmd::analysis::ComponentProps;
use compmd::host::{Objects, Time};
use objects::{HostObjects, ObjectFieldJson};
use reader::{ReadProps, Reader};
use std::rc::Rc;
use wasm_bindgen::prelude::*;

/// The host's component reader for the processor: none when it gave none, so no component is analysed.
fn analysis(reader: Option<ReadProps>) -> Rc<dyn ComponentProps> {
    reader.map_or_else(
        || Rc::new(()) as Rc<dyn ComponentProps>,
        |reader| Rc::new(Reader(reader)),
    )
}

#[wasm_bindgen(module = "/src/zones.js")]
extern "C" {
    /// The offset of an IANA zone from UTC at a time in seconds since 1970, in seconds east of UTC; `undefined` for
    /// a zone `Intl` doesn't know.
    #[wasm_bindgen(js_name = zoneOffset)]
    fn zone_offset(zone: &str, seconds: f64) -> Option<f64>;
}

/// The page's time zones, through `Intl`.
struct Intl;

impl Time for Intl {
    #[allow(
        clippy::cast_precision_loss,
        clippy::cast_possible_truncation,
        reason = "times in CEL's range and offsets in seconds are exact as doubles"
    )]
    fn offset(&self, zone: &str, at: i64) -> Option<i32> {
        zone_offset(zone, at as f64).map(|seconds| seconds as i32)
    }
}

/// The host's objects for the processor (spec §8.6): none when it gave no `objectField`.
fn host_objects(object_field: Option<ObjectFieldJson>) -> Option<Rc<dyn Objects>> {
    object_field.map(|field| Rc::new(HostObjects(field)) as Rc<dyn Objects>)
}

/// Runs stages 1 to 4b on `request`: `{parse, expanded, diagnostics, failed, cacheKeys, pending}`; with `reader`,
/// each host-language component with a signature fence is analysed (W104); with `object_field`, the host's objects
/// that its `host:` sources give are read from it (spec §8.6).
///
/// # Errors
///
/// A request that isn't one, whose document isn't one of its files, or whose object types the processing refuses.
#[wasm_bindgen]
pub fn process(
    request: &str,
    reader: Option<ReadProps>,
    object_field: Option<ObjectFieldJson>,
) -> Result<String, JsError> {
    Ok(request::process_request(
        request,
        Rc::new(Intl),
        analysis(reader),
        host_objects(object_field),
    )?)
}

/// The remote and `host:` sources a render of `request` needs, the remote ones not fetched because the host doesn't
/// allow their origin, and the packs it has no release of: `{remote, host, disallowed, packs}`.
///
/// # Errors
///
/// A request that isn't one, or whose document isn't one of its files.
#[wasm_bindgen]
pub fn sources(request: &str) -> Result<String, JsError> {
    Ok(request::sources(request, Rc::new(Intl))?)
}

/// The newest of `versions` that the version or range `range` takes, as the processor reads an import's; `undefined`
/// when none does.
#[wasm_bindgen(js_name = newestMatching)]
#[must_use]
#[allow(
    clippy::needless_pass_by_value,
    reason = "wasm-bindgen takes a JavaScript array as an owned Vec"
)]
pub fn newest_matching(range: &str, versions: Vec<String>) -> Option<String> {
    request::newest_matching(range, &versions)
}

/// What the frontmatter of `request`'s document gives its render: `{doc, settings, data, inputs}`.
///
/// # Errors
///
/// A request that isn't one, or whose document isn't one of its files.
#[wasm_bindgen]
pub fn frontmatter(request: &str) -> Result<String, JsError> {
    Ok(request::frontmatter(request, Rc::new(Intl))?)
}

/// The components `request`'s document can name, grouped by the file that defines them, each with where the
/// document uses it, and the names it uses that stand for none: `{groups, unknown}`.
///
/// # Errors
///
/// A request that isn't one, or whose document isn't one of its files.
#[wasm_bindgen]
pub fn components(request: &str) -> Result<String, JsError> {
    Ok(request::components(request, Rc::new(Intl))?)
}

/// The functions an expression can call (spec §8.2), each with its signatures, description and examples, as JSON
/// text: `[{name, kind, signatures, description, examples, section}]`.
///
/// # Errors
///
/// None in practice: the catalog always serializes.
#[wasm_bindgen]
pub fn functions() -> Result<String, JsError> {
    Ok(serde_json::to_string(&compmd::functions::all())?)
}

/// The release of the tzdb the processor carries, such as `2026f` (spec §8.2): a pure expression's named time zones
/// come from it, and a render reads it as `md.tzdb`.
#[wasm_bindgen(js_name = tzdbVersion)]
#[must_use]
pub fn tzdb_version() -> String {
    compmd::tzdb_version().to_string()
}

/// What a plain CommonMark and GFM renderer shows of `text` (spec §14), as HTML.
#[wasm_bindgen]
#[must_use]
pub fn plain(text: &str) -> String {
    compmd::plain::html(text)
}

/// A document kept open for an editor. After each change, `splice`, `diagnostics` and `components` give what it
/// did, each as JSON text.
#[wasm_bindgen(js_name = Document)]
pub struct Handle(Option<document::Document>);

#[wasm_bindgen(js_class = Document)]
impl Handle {
    /// Processes `request`'s document and keeps it open; with `reader`, its components are analysed (W104), at each
    /// edit too; with `object_field`, the host's objects are read from it, at each edit and reload too.
    ///
    /// # Errors
    ///
    /// A request that isn't one, whose document isn't one of its files, or whose object types the processing refuses.
    #[wasm_bindgen(constructor)]
    pub fn open(
        request: &str,
        reader: Option<ReadProps>,
        object_field: Option<ObjectFieldJson>,
    ) -> Result<Handle, JsError> {
        Ok(Self(Some(document::Document::open(
            request,
            Rc::new(Intl),
            analysis(reader),
            host_objects(object_field),
        )?)))
    }

    /// The last change's splice of the expanded tree, `{from, to, nodes, lines, offset, inputs, edit}`; after
    /// opening, the whole tree.
    ///
    /// # Errors
    ///
    /// None in practice: the trees always serialize.
    pub fn splice(&self) -> Result<String, JsError> {
        Ok(self.document()?.splice()?)
    }

    /// Every diagnostic of the document, in stage order.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn diagnostics(&self) -> Result<String, JsError> {
        Ok(self.document()?.diagnostics()?)
    }

    /// The host-language components, when the last change changed them (and after opening).
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn components(&self) -> Result<Option<String>, JsError> {
        Ok(self.document()?.components()?)
    }

    /// The document's inputs after the last change, by name: each one's type, members and value.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn inputs(&self) -> Result<String, JsError> {
        Ok(self.document()?.inputs()?)
    }

    /// What is at UTF-16 position `at` of the text as the last change left it, or `null`: the processor's positional
    /// hint, with its completions and the diagnostics there.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn hint(&self, at: usize) -> Result<String, JsError> {
        Ok(self.document()?.hint(at)?)
    }

    /// `expression`'s value in the document's scope as the last change left it, `{value}`, or `{error}`, its F024 at
    /// its line and column in `expression`. Nothing of the document changes.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn evaluate(&self, expression: &str) -> Result<String, JsError> {
        Ok(self.document()?.evaluate(expression)?)
    }

    /// Every place the text as the last change left it reads the metadata path `path` (`md.doc.due_date`), in UTF-16
    /// positions: `{reads, unrewritable}`, each `[{start, end}]`.
    ///
    /// # Errors
    ///
    /// A `path` that isn't `md` and two names or more.
    #[wasm_bindgen(js_name = pathReferences)]
    pub fn path_references(&self, path: &str) -> Result<String, JsError> {
        Ok(self.document()?.path_references(path)?)
    }

    /// The edits that rename the key of the metadata path `path` to `key`, in UTF-16 positions:
    /// `{edits: [{start, end, text}], unrewritable}`.
    ///
    /// # Errors
    ///
    /// A `path` as `pathReferences`, or a `key` an expression can't select by dot.
    #[wasm_bindgen(js_name = renameKey)]
    pub fn rename_key(&self, path: &str, key: &str) -> Result<String, JsError> {
        Ok(self.document()?.rename_key(path, key)?)
    }

    /// The text's UTF-16 `start..end` became `text`.
    ///
    /// # Errors
    ///
    /// A call after one that panicked, which left no document.
    pub fn edit(&mut self, start: usize, end: usize, text: String) -> Result<(), JsError> {
        self.change(|document| document.edit(start, end, text))
    }

    /// The remote and `host:` sources a render needs now, the remote ones not fetched because the host doesn't allow
    /// their origin, and the packs it has no release of: `{remote, host, disallowed, packs}`.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn sources(&self) -> Result<String, JsError> {
        Ok(self.document()?.sources()?)
    }

    /// Each data import's cache key for the inputs as they are now, `[{as, key}]`: its final URL or path.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    #[wasm_bindgen(js_name = cacheKeys)]
    pub fn cache_keys(&self) -> Result<String, JsError> {
        Ok(self.document()?.cache_keys()?)
    }

    /// What the last render treated as pending, `{packs, remote, host}`: of what the request, or the last reload, said
    /// the host is still getting.
    ///
    /// # Errors
    ///
    /// None in practice, as `splice`.
    pub fn pending(&self) -> Result<String, JsError> {
        Ok(self.document()?.pending()?)
    }

    /// Loads and expands again with the data the host fetched, `{remote, host, pending}`.
    ///
    /// # Errors
    ///
    /// Data that isn't JSON of that shape.
    pub fn reload(&mut self, fetched: &str) -> Result<(), JsError> {
        let data = document::Data::from_json(fetched)?;
        self.change(|document| document.reload(data))
    }
}

impl Handle {
    fn document(&self) -> Result<&document::Document, JsError> {
        self.0.as_ref().ok_or_else(closed)
    }

    fn change(
        &mut self,
        step: impl FnOnce(document::Document) -> document::Document,
    ) -> Result<(), JsError> {
        self.0 = Some(step(self.0.take().ok_or_else(closed)?));
        Ok(())
    }
}

/// A pure expression (spec §8.2), compiled once against its variables' types and evaluated for each value.
#[wasm_bindgen(js_name = PureExpression)]
pub struct PureHandle(pure::Expression);

#[wasm_bindgen(js_class = PureExpression)]
impl PureHandle {
    /// Compiles `source` against `variables`, JSON text from each variable's name to a type of spec §7.3 or to one of
    /// the object types `types` declares, JSON text of the host's declarations (spec §8.6); whether it is pure is
    /// `diagnostic`'s.
    ///
    /// # Errors
    ///
    /// `variables` or `types` that aren't JSON of that shape, a variable's type that isn't one, or declarations the
    /// processing refuses.
    #[wasm_bindgen(constructor)]
    #[allow(
        clippy::needless_pass_by_value,
        reason = "wasm-bindgen takes an optional JavaScript string as an owned String"
    )]
    pub fn compile(
        source: &str,
        variables: &str,
        types: Option<String>,
    ) -> Result<PureHandle, JsError> {
        Ok(Self(pure::Expression::compile(
            source,
            variables,
            types.as_deref(),
        )?))
    }

    /// The F024 that says why it isn't pure, as JSON text; `undefined` when it compiled.
    ///
    /// # Errors
    ///
    /// None in practice: a diagnostic always serializes.
    pub fn diagnostic(&self) -> Result<Option<String>, JsError> {
        Ok(self.0.diagnostic()?)
    }

    /// The type it gives (`optional(double)`); `undefined` when it didn't compile.
    #[wasm_bindgen(js_name = resultType)]
    #[must_use]
    pub fn result_type(&self) -> Option<String> {
        self.0.result_type()
    }

    /// What it gives for `values`, JSON text from each variable's name to its value, an object's read from
    /// `object_field`: `{value}` or `{error}`.
    ///
    /// # Errors
    ///
    /// `values` that aren't JSON of that shape.
    pub fn evaluate(
        &self,
        values: &str,
        object_field: Option<ObjectFieldJson>,
    ) -> Result<String, JsError> {
        Ok(self.0.evaluate(values, host_objects(object_field))?)
    }
}

/// A call after one that panicked, which left no document.
fn closed() -> JsError {
    JsError::new("the document was lost to an earlier error")
}
