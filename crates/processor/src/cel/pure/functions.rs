//! The `md.` functions a pure expression may call (spec §8.2): those that read neither the render nor its locale, and
//! the locale's functions given a locale.

use crate::cel::check::Profile;
use crate::cel::{FunctionTypes, Functions, Type, Value, library};
use crate::cel::{time, zones};
use crate::md::{self, Md, MdFunction};

/// The `md.` functions that read nothing of a render: they give the same result for the same arguments, and the same
/// locale data for those given a locale, anywhere.
pub(super) const PURE: [MdFunction; 7] = [
    MdFunction::ParseNumber,
    MdFunction::ParseDate,
    MdFunction::AddDays,
    MdFunction::DaysBetween,
    MdFunction::EncodeUriComponent,
    MdFunction::Sum,
    MdFunction::GroupBy,
];

/// The `md.` functions that read the render (its time, its time zone) or its locale, which a pure expression has
/// none of, but for the locale's functions' forms given a locale: with [`PURE`], every one, so a new function is a
/// decision.
#[cfg(test)]
pub(super) const RENDER: [MdFunction; 9] = [
    MdFunction::Now,
    MdFunction::Today,
    MdFunction::DateOf,
    MdFunction::StartOf,
    MdFunction::Currency,
    MdFunction::Number,
    MdFunction::Date,
    MdFunction::Plural,
    MdFunction::List,
];

/// The types of the pure `md.` functions and of the forms given a locale, for the checker; any other is refused.
pub(super) struct PureSignatures;

impl FunctionTypes for PureSignatures {
    fn result_type(&self, name: &str, args: &[Type]) -> Result<Type, String> {
        pure_result_type(name, args, Profile::Pure)
    }
}

/// The type the pure `md.<name>`, or a form given a locale, gives for arguments of these types, in an expression
/// checked as `profile`, which messages name; any other is refused.
pub(in crate::cel) fn pure_result_type(
    name: &str,
    args: &[Type],
    profile: Profile,
) -> Result<Type, String> {
    let Some(function) = MdFunction::from_name(name) else {
        return library::type_of::<MdFunction>(name, None, args);
    };
    if !PURE.contains(&function) && !md::takes_locale(name, args) {
        let way_out = if md::has_locale_form(function) {
            ": give it a locale, such as \"de-DE\", as its last argument"
        } else {
            ""
        };
        return Err(format!(
            "{} can't call md.{name}(), which reads the render or its locale{way_out}",
            profile.reader()
        ));
    }
    library::type_of::<MdFunction>(name, None, args)
}

/// What a pure evaluation calls: the pure `md.` functions, which read nothing of the render they are given, and time
/// zones written as offsets or named by the processor's own tzdb.
pub(in crate::cel) struct PureRender(Md<'static>);

impl PureRender {
    pub(in crate::cel) fn new() -> Self {
        Self(Md::new(0, "und", "UTC", &()))
    }
}

impl Functions for PureRender {
    fn names(&self) -> &[&'static str] {
        self.0.names()
    }

    fn call(&self, name: &str, args: &[Value]) -> Result<Value, String> {
        self.0.call(name, args)
    }

    fn result_size(&self, name: &str, args: &[Value]) -> Option<usize> {
        self.0.result_size(name, args)
    }

    /// An offset, or a zone the processor's own tzdb names: a pure expression has no `md.tz`, and reads no host's
    /// time zone data.
    fn offset(&self, zone: Option<&str>, at: i64) -> Result<i32, String> {
        let zone = zone.ok_or(
            "a pure expression has no md.tz: name the time zone, an offset such as \"+00:00\"",
        )?;
        time::parse_offset(zone)
            .or_else(|| zones::offset(zone, at))
            .ok_or_else(|| {
                format!(
                    "the time zone '{zone}' is unknown: name one as the tzdb does, such as \"Europe/Istanbul\", or by its offset, such as \"+02:00\""
                )
            })
    }
}
