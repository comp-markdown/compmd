//! The date functions: what they take, and their units and styles.

use super::*;

#[test]
fn dates_must_be_dates() {
    assert_eq!(
        run("md.addDays(x, 1)", &json!(1)),
        says("md.addDays() doesn't take (double, int)")
    );
    assert_eq!(
        run("md.addDays(x, 1)", &json!("10/21/2026")),
        says("'10/21/2026' is not a date (YYYY-MM-DD)")
    );
    assert_eq!(
        run("md.addDays('2026-10-21', 1.5)", &json!(null)),
        says("1.5 is not a whole number")
    );
    assert_eq!(
        run("md.addDays('2026-10-21', x)", &json!("a")),
        says("md.addDays() doesn't take (string, string)")
    );
    assert_eq!(
        run("md.addDays('2026-10-21', 2u)", &json!(null)),
        Ok(json!("2026-10-23"))
    );
    assert_eq!(
        run("md.startOf('2026-10-21', 'day')", &json!(null)),
        says("md.startOf() takes the unit \"week\", \"month\" or \"year\", not \"day\"")
    );
    assert_eq!(
        run("md.date('2026-10-21', 'tiny')", &json!(null)),
        says("md.date() takes the style \"short\", \"medium\", \"long\" or \"full\", not \"tiny\"")
    );
    assert_eq!(
        run_at(i128::MAX, "en", "md.today()", &json!(null)),
        says("the timestamp is out of range")
    );
}
