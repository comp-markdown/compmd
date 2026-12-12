//! The list functions of spec §8.2: `md.sum`, `md.groupBy`, which names a field instead of taking an expression, and
//! `md.list`. Sorting, cutting and the like are CEL's lists extension's (`crate::cel::lists`).

#![allow(
    clippy::unnecessary_wraps,
    reason = "every function has an overload's signature, which can fail"
)]

use super::{Md, number_of};
use crate::cel::library::{list_arg, text_arg};
use crate::cel::{Key, Value};
use indexmap::IndexMap;
use std::rc::Rc;

/// The sum, `0` for an empty list.
pub(super) fn sum(_: &Md, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Double(numbers(args)?.into_iter().sum()))
}

/// Each element as interpolation writes it (spec §8.1); `null` as nothing.
pub(super) fn written(items: &[Value]) -> Result<Vec<String>, String> {
    items
        .iter()
        .map(|item| {
            item.written()
                .map(Option::unwrap_or_default)
                .map_err(str::to_string)
        })
        .collect()
}

/// The most characters a scalar other than a string is written with: a timestamp's 30, a `double`'s 24.
const SCALAR_LENGTH: usize = 32;

/// What a list pattern is counted to add for each element, well over the separators CLDR's patterns have (`", and "`,
/// English's longest, is 6).
const SEPARATOR_LENGTH: usize = 16;

/// The most characters `md.list` gives for the list: each element as `written` writes it, and a separator after it.
pub(super) fn written_size(args: &[Value]) -> usize {
    list_arg(args, 0)
        .iter()
        .map(|item| {
            let element = match item {
                Value::String(s) => s.chars().count(),
                Value::Map(entries) => match entries.get(&Key::String(Rc::from("name"))) {
                    Some(Value::String(name)) => name.chars().count(),
                    _ => 0,
                },
                _ => SCALAR_LENGTH,
            };
            element.saturating_add(SEPARATOR_LENGTH)
        })
        .fold(0, usize::saturating_add)
}

/// The `field` of a record.
fn field_of<'v>(item: &'v Value, field: &str) -> Result<&'v Value, String> {
    let Value::Map(entries) = item else {
        return Err(format!(
            "expected records with the field '{field}', not a {}",
            item.kind()
        ));
    };
    entries
        .get(&Key::String(Rc::from(field)))
        .ok_or_else(|| format!("an element has no field '{field}'"))
}

/// The numbers of the list argument.
fn numbers(args: &[Value]) -> Result<Vec<f64>, String> {
    list_arg(args, 0)
        .iter()
        .map(|item| {
            number_of(item).ok_or_else(|| format!("md.sum() needs numbers, not {}", item.kind()))
        })
        .collect()
}

/// A map from each value of the field to the elements that have it, in order of first occurrence. A whole number
/// from data groups under an `int` key.
pub(super) fn group_by(_: &Md, args: &[Value]) -> Result<Value, String> {
    let field = text_arg(args, 1);
    let mut groups: IndexMap<Key, Vec<Value>> = IndexMap::new();
    for item in list_arg(args, 0) {
        let value = field_of(item, field)?;
        let key = Key::to_find(value)
            .ok_or_else(|| format!("can't group by '{field}': {} isn't a map key", value.text()))?;
        groups.entry(key).or_default().push(item.clone());
    }
    Ok(Value::Map(Rc::new(
        groups
            .into_iter()
            .map(|(key, group)| (key, Value::list(group)))
            .collect(),
    )))
}
