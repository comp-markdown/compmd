//! CEL's lists extension (spec §8.2, cel-go's `ext.Lists`): `lists.range`, and the list methods `sort`, `distinct`,
//! `flatten`, `slice`, `reverse`, `first` and `last`, which the profile's functions call (`super::functions`). The
//! macro `sortBy` is the evaluator's, and sorts by [`sorted_by_keys`].

#![allow(
    clippy::unnecessary_wraps,
    reason = "every implementation has an overload's signature, which can fail"
)]

use super::Functions;
use super::functions::Call;
use super::library::{int_arg, list_arg};
use super::value::{Key, Value};
use compmd_macros::library;
use std::cmp::Ordering;
use std::collections::HashSet;

/// The functions of the `lists.` namespace.
#[library(prefix = "lists.", call = Call)]
pub(crate) enum ListsFunction {
    /// The ints from 0 up to the number given, without it; an error for a negative number.
    ///
    /// ```cel
    /// lists.range(4) // [0, 1, 2, 3]
    /// lists.range(0) // []
    /// ```
    #[overload(fn(n: Int) -> Ints = range, size = range_size)]
    Range,
}

fn range(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let n = int_arg(args, 0).unwrap_or_default();
    if n < 0 {
        return Err(format!("lists.range() takes a size of 0 or more, not {n}"));
    }
    Ok(Value::list((0..n).map(Value::Int).collect()))
}

/// The ints `lists.range` gives, counted before they are made.
fn range_size(args: &[Value]) -> usize {
    int_arg(args, 0).map_or(0, |n| usize::try_from(n).unwrap_or(0))
}

/// The list in ascending order, stably: numbers by value, strings by code point. Its elements are of one type that has
/// an order; a `NaN` has none.
pub(crate) fn sort(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let items = list_arg(args, 0);
    sorted_by_keys(items, items).map(Value::list)
}

/// A step for each element `sort` sorts, which is also each element of the list it gives.
pub(crate) fn sort_size(args: &[Value]) -> usize {
    list_arg(args, 0).len()
}

/// `items` in the ascending order of `keys`, each item's key at its index, stably (spec §8.2): `sort()`, and the
/// macro `sortBy`.
///
/// # Errors
///
/// Keys of two types (an `int` and a `double` are two), a type without an order, or a `NaN`, which has no place in
/// an order.
pub(crate) fn sorted_by_keys(items: &[Value], keys: &[Value]) -> Result<Vec<Value>, String> {
    if let Some(key) = keys.iter().find(|key| !has_order(key)) {
        return Err(format!(
            "can't sort {} elements, which have no order",
            key.kind()
        ));
    }
    if keys
        .iter()
        .any(|key| matches!(key, Value::Double(d) if d.is_nan()))
    {
        return Err("can't sort a NaN, which has no order".to_string());
    }
    if let Some((first, other)) = keys
        .first()
        .and_then(|first| Some((first, keys.iter().find(|key| !same_type(first, key))?)))
    {
        return Err(format!(
            "can't sort {} and {} elements together: they must have one type",
            first.kind(),
            other.kind()
        ));
    }
    let mut order: Vec<usize> = (0..items.len()).collect();
    order.sort_by(|&a, &b| {
        keys[a]
            .order(&keys[b])
            .ok()
            .flatten()
            .unwrap_or(Ordering::Equal)
    });
    Ok(order.into_iter().map(|i| items[i].clone()).collect())
}

/// Whether values of the value's type are ordered: CEL's comparable types.
fn has_order(value: &Value) -> bool {
    matches!(
        value,
        Value::Int(_)
            | Value::Uint(_)
            | Value::Double(_)
            | Value::String(_)
            | Value::Bool(_)
            | Value::Timestamp(_)
            | Value::Duration(_)
    )
}

/// Whether two values are of one CEL type: an `int` and a `double` are two, as cel-go sorts them.
fn same_type(a: &Value, b: &Value) -> bool {
    a.kind() == b.kind()
}

/// The first occurrence of each element, in order: equal as `==` says, so `1` and `1.0` are one.
pub(crate) fn distinct(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let items = list_arg(args, 0);
    let (firsts, _) = first_occurrences(items, usize::MAX);
    Ok(Value::list(
        firsts.into_iter().map(|i| items[i].clone()).collect(),
    ))
}

/// A step for each element `distinct` compares, and for each pair of values it compares one by one (lists and maps,
/// which aren't found by hashing); counted up to a little past the evaluation's bound, which it then goes past.
pub(crate) fn distinct_size(args: &[Value]) -> usize {
    let items = list_arg(args, 0);
    let limit = usize::try_from(super::BUDGET).unwrap_or(usize::MAX);
    let (_, compared) = first_occurrences(items, limit);
    items.len().saturating_add(compared)
}

/// The indexes of the first occurrences, and the pairs of values compared one by one, stopping once they pass
/// `limit`. Values that can be map keys are found by hashing, the rest one by one.
fn first_occurrences(items: &[Value], limit: usize) -> (Vec<usize>, usize) {
    let mut keys = HashSet::new();
    let mut others: Vec<usize> = Vec::new();
    let mut firsts = Vec::new();
    let mut compared = 0;
    for (i, item) in items.iter().enumerate() {
        let first = if let Some(key) = Key::to_find(item) {
            keys.insert(key)
        } else {
            let seen = others
                .iter()
                .any(|&other| items[other].equals_visiting(item, &mut compared));
            if !seen {
                others.push(i);
            }
            !seen
        };
        if first {
            firsts.push(i);
        }
        if compared > limit {
            break;
        }
    }
    (firsts, compared)
}

/// The list with the lists in it replaced by their elements, as deep as the depth given, 1 without one.
pub(crate) fn flatten(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let depth = depth(args)?;
    let mut flat = Vec::new();
    flatten_into(list_arg(args, 0), depth, &mut flat);
    Ok(Value::list(flat))
}

/// The elements `flatten` gives, counted without making them.
pub(crate) fn flatten_size(args: &[Value]) -> usize {
    depth(args).map_or(0, |depth| flattened_count(list_arg(args, 0), depth))
}

fn depth(args: &[Value]) -> Result<usize, String> {
    let depth = int_arg(args, 1).unwrap_or(1);
    usize::try_from(depth).map_err(|_| format!("flatten() takes a depth of 0 or more, not {depth}"))
}

fn flatten_into(items: &[Value], depth: usize, flat: &mut Vec<Value>) {
    for item in items {
        match item {
            Value::List(inner) if depth > 0 => flatten_into(inner, depth - 1, flat),
            other => flat.push(other.clone()),
        }
    }
}

fn flattened_count(items: &[Value], depth: usize) -> usize {
    items
        .iter()
        .map(|item| match item {
            Value::List(inner) if depth > 0 => flattened_count(inner, depth - 1),
            _ => 1,
        })
        .fold(0, usize::saturating_add)
}

/// The elements from the start up to the end; an error when either is outside the list or the end is before the
/// start.
pub(crate) fn slice(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    let items = list_arg(args, 0);
    let (start, end) = (int_arg(args, 1).unwrap_or(0), int_arg(args, 2).unwrap_or(0));
    let outside = |i: i64| usize::try_from(i).map_or(true, |i| i > items.len());
    if outside(start) || outside(end) {
        return Err(format!(
            "slice({start}, {end}) is outside a list of {}",
            items.len()
        ));
    }
    if end < start {
        return Err(format!(
            "slice({start}, {end}): the end is before the start"
        ));
    }
    let range = usize::try_from(start).unwrap_or(0)..usize::try_from(end).unwrap_or(0);
    Ok(Value::list(items[range].to_vec()))
}

/// The list reversed.
pub(crate) fn reverse(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::list(
        list_arg(args, 0).iter().rev().cloned().collect(),
    ))
}

/// The first element, as an optional: none for an empty list.
pub(crate) fn first(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::optional(list_arg(args, 0).first().cloned()))
}

/// The last element, as an optional: none for an empty list.
pub(crate) fn last(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::optional(list_arg(args, 0).last().cloned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ints(values: &[i64]) -> Vec<Value> {
        values.iter().copied().map(Value::Int).collect()
    }

    fn json(values: &[Value]) -> serde_json::Value {
        Value::list(values.to_vec()).typed_json()
    }

    #[test]
    fn sorting_is_stable_and_refuses_what_has_no_order() {
        let items = [Value::string("b"), Value::string("a"), Value::string("c")];
        let keys = ints(&[2, 1, 2]);
        assert_eq!(
            sorted_by_keys(&items, &keys).map(|sorted| json(&sorted)),
            Ok(serde_json::json!(["a", "b", "c"]))
        );
        let doubles = [Value::Double(2.0), Value::Double(1.5)];
        assert_eq!(
            sorted_by_keys(&doubles, &doubles).map(|sorted| json(&sorted)),
            Ok(serde_json::json!([1.5, 2.0]))
        );
        assert_eq!(sorted_by_keys(&[], &[]).map(|sorted| sorted.len()), Ok(0));
        let refused = |keys: &[Value]| sorted_by_keys(keys, keys).unwrap_err();
        assert_eq!(
            refused(&[Value::Int(1), Value::string("a")]),
            "can't sort int and string elements together: they must have one type"
        );
        assert_eq!(
            refused(&[Value::Int(1), Value::Double(0.5)]),
            "can't sort int and double elements together: they must have one type"
        );
        assert_eq!(
            refused(&[Value::Double(f64::NAN)]),
            "can't sort a NaN, which has no order"
        );
        assert_eq!(
            refused(&[Value::list(vec![])]),
            "can't sort list elements, which have no order"
        );
    }

    #[test]
    fn distinct_keeps_first_occurrences_and_counts_what_it_compares() {
        let lists = [
            Value::list(ints(&[1])),
            Value::list(ints(&[1])),
            Value::list(ints(&[2])),
        ];
        let (firsts, compared) = first_occurrences(&lists, usize::MAX);
        assert_eq!((firsts, compared), (vec![0, 2], 4));
        let (_, stopped) = first_occurrences(&lists, 1);
        assert_eq!(stopped, 2, "stops past the limit");
        assert_eq!(distinct_size(&[Value::list(lists.to_vec())]), 7);
        let numbers = [Value::Int(1), Value::Double(1.0), Value::Uint(2)];
        assert_eq!(first_occurrences(&numbers, usize::MAX), (vec![0, 2], 0));
    }

    #[test]
    fn flatten_counts_what_it_gives() {
        let nested = Value::list(vec![
            Value::Int(1),
            Value::list(vec![Value::Int(2), Value::list(ints(&[3, 4]))]),
        ]);
        for (depth, count) in [(0, 2), (1, 3), (2, 4)] {
            assert_eq!(flatten_size(&[nested.clone(), Value::Int(depth)]), count);
        }
        assert_eq!(flatten_size(&[nested, Value::Int(-1)]), 0);
        assert_eq!(range_size(&[Value::Int(-3)]), 0);
        assert_eq!(sort_size(&[Value::list(ints(&[3, 1]))]), 2);
    }
}
