//! The argument types each `md.` call is checked against, and its result's type.

use super::*;

#[test]
fn md_calls_check_their_argument_types() {
    let refused = |source: &str| run(source, &json!(null)).expect_err("refused");
    assert_eq!(
        refused("md.dateOf('2026-10-21')"),
        "refused: md.dateOf() doesn't take (string)"
    );
    assert_eq!(
        refused("md.daysBetween(1, 2)"),
        "refused: md.daysBetween() doesn't take (int, int)"
    );
    assert_eq!(
        refused("md.startOf(1, 'week')"),
        "refused: md.startOf() doesn't take (int, string)"
    );
    assert_eq!(
        refused("md.date(1, 'long')"),
        "refused: md.date() doesn't take (int, string)"
    );
    assert_eq!(
        refused("md.currency('a', 'USD')"),
        "refused: md.currency() doesn't take (string, string)"
    );
    assert_eq!(
        refused("md.list(1)"),
        "refused: md.list() doesn't take (int)"
    );
    assert_eq!(
        refused("md.groupBy([1], 1)"),
        "refused: md.groupBy() doesn't take (list(int), int)"
    );
    assert_eq!(refused("md.sum(1)"), "refused: md.sum() doesn't take (int)");
    assert_eq!(
        run("md.plural(1, {'one': 1, 'other': 2}) + 1", &json!(null)),
        Ok(json!(2))
    );
    assert_eq!(
        run("md.plural(1, md.groupBy([], 'a'))", &json!(null)),
        says("md.plural() needs an \"other\" form")
    );
}
