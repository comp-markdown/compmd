//! Time zones a pure expression names (spec §8.2): an IANA name, read from the processor's own copy of the tzdb, so
//! its offset at a moment is the same on every host, whatever the system's zone data. A render's zones are the
//! host's (`crate::host::Time`), not these.

#[cfg(test)]
mod tests;

use jiff::Timestamp;
use jiff::tz::TimeZone;

/// The release of the tzdb the processor carries, such as `2026f`: a pure expression that names a zone gives the
/// same result for the same values and the same release. It is `md.tzdb` in a render.
///
/// ```
/// assert!(compmd::tzdb_version().starts_with("20"));
/// ```
#[must_use]
pub fn tzdb_version() -> &'static str {
    jiff_tzdb::VERSION
}

/// The offset from UTC, in seconds, of the zone the tzdb names `name` (ASCII case ignored) at `at`, seconds since
/// 1970-01-01T00:00:00Z; `None` for a name the tzdb doesn't have.
pub(crate) fn offset(name: &str, at: i64) -> Option<i32> {
    let (canonical, data) = jiff_tzdb::get(name)?;
    let zone = TimeZone::tzif(canonical, data).ok()?;
    let at = Timestamp::from_second(at).ok()?;
    Some(zone.to_offset(at).seconds())
}
