//! CEL's sets extension (spec §8.2, cel-go's `ext.Sets`): lists read as sets, their elements equal as `==` says, so
//! `1` and `1.0` are one.

#![allow(
    clippy::unnecessary_wraps,
    reason = "every implementation has an overload's signature, which can fail"
)]

use super::Functions;
use super::functions::Call;
use super::library::list_arg;
use super::value::Value;
use compmd_macros::library;

/// The functions of the `sets.` namespace.
#[library(prefix = "sets.", call = Call)]
pub(crate) enum SetsFunction {
    /// Whether the first list holds every element of the second; true for an empty second list.
    ///
    /// ```cel
    /// sets.contains(["a", "b", "c"], ["c", "a"]) // true
    /// sets.contains([1, 2], [2, 3]) // false
    /// ```
    #[overload(fn(list: List, sublist: List) -> Bool = contains, size = contains_size)]
    Contains,

    /// Whether the two lists hold the same elements, however many times each and in whatever order.
    ///
    /// ```cel
    /// sets.equivalent([1, 2, 2], [2, 1]) // true
    /// ```
    #[overload(fn(a: List, b: List) -> Bool = equivalent, size = equivalent_size)]
    Equivalent,

    /// Whether the two lists have an element in common.
    ///
    /// ```cel
    /// sets.intersects(["eu", "us"], ["us", "jp"]) // true
    /// ```
    #[overload(fn(a: List, b: List) -> Bool = intersects, size = intersects_size)]
    Intersects,
}

/// How many pairs of values a search compares before it gives up counting: past the evaluation's bound.
fn limit() -> usize {
    usize::try_from(super::BUDGET).unwrap_or(usize::MAX)
}

/// Whether `set` holds every one of `elements`, and the pairs of values compared, up to `limit`.
fn holds_all(set: &[Value], elements: &[Value], limit: usize) -> (bool, usize) {
    let mut compared = 0;
    for element in elements {
        if compared > limit
            || !set
                .iter()
                .any(|item| item.equals_visiting(element, &mut compared))
        {
            return (false, compared);
        }
    }
    (true, compared)
}

/// Whether `set` holds any of `elements`, and the pairs of values compared, up to `limit`.
fn holds_any(set: &[Value], elements: &[Value], limit: usize) -> (bool, usize) {
    let mut compared = 0;
    for element in elements {
        if compared > limit {
            break;
        }
        if set
            .iter()
            .any(|item| item.equals_visiting(element, &mut compared))
        {
            return (true, compared);
        }
    }
    (false, compared)
}

fn contains(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Bool(
        holds_all(list_arg(args, 0), list_arg(args, 1), usize::MAX).0,
    ))
}

fn equivalent(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let (a, b) = (list_arg(args, 0), list_arg(args, 1));
    Ok(Value::Bool(
        holds_all(a, b, usize::MAX).0 && holds_all(b, a, usize::MAX).0,
    ))
}

fn intersects(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Bool(
        holds_any(list_arg(args, 0), list_arg(args, 1), usize::MAX).0,
    ))
}

/// A step for each element of the two lists, and for each pair of values `sets.contains` compares.
fn contains_size(args: &[Value]) -> usize {
    let (a, b) = (list_arg(args, 0), list_arg(args, 1));
    elements(args).saturating_add(holds_all(a, b, limit()).1)
}

/// A step for each element of the two lists, and for each pair of values `sets.equivalent` compares.
fn equivalent_size(args: &[Value]) -> usize {
    let (a, b) = (list_arg(args, 0), list_arg(args, 1));
    let (forth, compared) = holds_all(a, b, limit());
    let back = if forth { holds_all(b, a, limit()).1 } else { 0 };
    elements(args).saturating_add(compared).saturating_add(back)
}

/// A step for each element of the two lists, and for each pair of values `sets.intersects` compares.
fn intersects_size(args: &[Value]) -> usize {
    let (a, b) = (list_arg(args, 0), list_arg(args, 1));
    elements(args).saturating_add(holds_any(a, b, limit()).1)
}

fn elements(args: &[Value]) -> usize {
    list_arg(args, 0)
        .len()
        .saturating_add(list_arg(args, 1).len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_search_stops_counting_past_its_limit() {
        let ones = vec![Value::Int(1); 4];
        let twos = vec![Value::Int(2); 4];
        assert_eq!(holds_all(&ones, &ones, usize::MAX), (true, 4));
        assert_eq!(holds_all(&ones, &twos, 2), (false, 4));
        assert_eq!(holds_any(&ones, &twos, usize::MAX), (false, 16));
        assert_eq!(holds_any(&ones, &twos, 2), (false, 4));
        let args = [Value::list(ones), Value::list(twos)];
        assert_eq!(contains_size(&args), 12);
        assert_eq!(equivalent_size(&args), 12);
        assert_eq!(intersects_size(&args), 24);
    }
}
