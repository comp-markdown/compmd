//! The render context (spec §8.5): what a render depends on besides the document, its imports and its data.

use crate::cel::time::parse_timestamp;
use crate::cel::{Key, Value};
use crate::expanded::Inputs;
use crate::host::Time;
use crate::md::Md;
use crate::settings::Settings;
use indexmap::IndexMap;
use serde_json::{Map, Value as Json};
use std::rc::Rc;

/// The render time, the processor's time zone, the host's time zone offsets and the input values one render uses.
/// The same context gives the same expanded tree.
#[derive(Clone)]
#[non_exhaustive]
pub struct RenderContext {
    /// The render time, in nanoseconds since 1970-01-01T00:00:00Z: what `md.now()` and `md.today()` give.
    pub now: i128,
    /// The processor's time zone, `md.tz` for a document without a `tz` key: an IANA name, or `UTC`.
    pub tz: String,
    /// The host's time zone offsets, for `md.tz` and the zones expressions name.
    pub time: Rc<dyn Time>,
    /// The values given for the document's inputs, by name: from a command line, a URL query, a host. A value that
    /// doesn't fit its input's type is ignored, and the default is used (spec §8.7).
    pub inputs: Map<String, Json>,
}

/// A render time for [`RenderContext::now`] from RFC 3339 text, such as `2026-10-21T10:00:00Z` or
/// `2026-10-21T12:00:00.5+02:00`: nanoseconds since 1970-01-01T00:00:00Z, or `None` when the text isn't one or is
/// outside CEL's range (years 1 to 9999).
///
/// ```
/// assert_eq!(compmd::context::parse_time("1970-01-01T00:00:01Z"), Some(1_000_000_000));
/// assert_eq!(compmd::context::parse_time("yesterday"), None);
/// ```
#[must_use]
pub fn parse_time(text: &str) -> Option<i128> {
    parse_timestamp(text)
}

/// `md.lang` of a document without a `lang` key (spec §2.1).
const DEFAULT_LANG: &str = "en";

/// `md.version` of a document without a `version` key, which is version 1 (spec §2.1).
const DEFAULT_VERSION: &str = "1";

impl RenderContext {
    /// A render at `now` (nanoseconds since 1970-01-01T00:00:00Z) in the time zone `tz`, with `time`'s offsets and
    /// no input values; set [`inputs`](Self::inputs) to give some.
    ///
    /// ```
    /// use std::rc::Rc;
    /// use compmd::context::RenderContext;
    ///
    /// let mut context = RenderContext::new(0, "UTC", Rc::new(()));
    /// context.inputs.insert("week".into(), 42.into());
    /// ```
    #[must_use]
    pub fn new(now: i128, tz: impl Into<String>, time: Rc<dyn Time>) -> Self {
        Self {
            now,
            tz: tz.into(),
            time,
            inputs: Map::new(),
        }
    }

    /// The `md.` functions for expressions written in a document with `settings`: its language, and its time zone
    /// or the processor's.
    pub(crate) fn functions(&self, settings: &Settings) -> Md<'_> {
        Md::new(
            self.now,
            settings.lang.as_deref().unwrap_or(DEFAULT_LANG),
            self.tz(settings),
            &*self.time,
        )
    }

    /// `md` of a document with `settings`, as far as the document alone gives it: `doc`, `version`, `lang`, `tz` and
    /// `tzdb`, the release of the processor's own tzdb (spec §8.1, §8.2). A render adds `data` and `input` to it, and
    /// templates `loop`.
    pub(crate) fn md(&self, settings: &Settings) -> MdValue {
        MdValue(IndexMap::from([
            (
                key("doc"),
                Value::from_json(&Json::Object(settings.doc.clone())),
            ),
            (
                key("version"),
                Value::string(settings.version.as_deref().unwrap_or(DEFAULT_VERSION)),
            ),
            (
                key("lang"),
                Value::string(settings.lang.as_deref().unwrap_or(DEFAULT_LANG)),
            ),
            (key("tz"), Value::string(self.tz(settings))),
            (key("tzdb"), Value::string(crate::tzdb_version())),
        ]))
    }

    fn tz<'s>(&'s self, settings: &'s Settings) -> &'s str {
        settings.tz.as_deref().unwrap_or(&self.tz)
    }
}

/// The value of `md` for a document (spec §8.1), built up from what [`RenderContext::md`] gives.
pub(crate) struct MdValue(IndexMap<Key, Value>);

impl MdValue {
    /// With `md.data`: the document's data imports by name.
    pub(crate) fn data(mut self, data: Value) -> Self {
        self.0.insert(key("data"), data);
        self
    }

    /// With `md.input`: the processed document's inputs.
    pub(crate) fn input(mut self, inputs: &Inputs) -> Self {
        self.0.insert(key("input"), inputs.value());
        self
    }
}

impl From<MdValue> for Value {
    fn from(md: MdValue) -> Self {
        Self::Map(Rc::new(md.0))
    }
}

/// A string key of `md`.
pub(crate) fn key(name: &str) -> Key {
    Key::String(Rc::from(name))
}
