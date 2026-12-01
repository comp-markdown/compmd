use super::{offset, tzdb_version};

/// 2026-03-08T06:30:00Z and an hour later: New York's clocks go forward at 07:00Z.
const BEFORE: i64 = 1_772_951_400;
const AFTER: i64 = BEFORE + 3600;

#[test]
fn a_zones_offset_follows_its_daylight_saving_change() {
    assert_eq!(offset("America/New_York", BEFORE), Some(-5 * 3600));
    assert_eq!(offset("America/New_York", AFTER), Some(-4 * 3600));
}

#[test]
fn a_zone_without_daylight_saving_keeps_its_offset() {
    assert_eq!(offset("Europe/Istanbul", BEFORE), Some(3 * 3600));
    assert_eq!(offset("Europe/Istanbul", AFTER), Some(3 * 3600));
}

#[test]
fn a_name_is_read_whatever_its_case() {
    assert_eq!(offset("america/new_york", AFTER), Some(-4 * 3600));
}

#[test]
fn a_name_the_tzdb_lacks_has_no_offset() {
    assert_eq!(offset("Europe/Atlantis", BEFORE), None);
    assert_eq!(offset("+02:00", BEFORE), None);
}

#[test]
fn the_release_is_named() {
    let release = tzdb_version();
    assert_eq!(release.len(), 5, "{release}");
    assert!(
        release[..4].bytes().all(|b| b.is_ascii_digit()),
        "{release}"
    );
}
