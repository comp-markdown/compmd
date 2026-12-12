//! CEL's math extension (spec §8.2, cel-go's `ext.Math`): rounding, signs, the checks for `NaN` and infinities, and
//! the greatest and least of numbers. Not the bit operations.

#![allow(
    clippy::unnecessary_wraps,
    reason = "every implementation has an overload's signature, which can fail"
)]

use super::Functions;
use super::functions::Call;
use super::library::list_arg;
use super::value::Value;
use compmd_macros::library;
use std::cmp::Ordering;

/// The functions of the `math.` namespace. `math.greatest(a, b, …)` and `math.least(a, b, …)` with two arguments or
/// more are read as of the list of them, as cel-go's macros read them (`super::parser`).
#[library(prefix = "math.", call = Call)]
pub(crate) enum MathFunction {
    /// The double rounded to the nearest whole number, half away from zero.
    ///
    /// ```cel
    /// math.round(2.5) // 3.0
    /// math.round(-2.5) // -3.0
    /// ```
    #[overload(fn(value: Double) -> Double = round)]
    Round,

    /// The least whole number not below the double.
    ///
    /// ```cel
    /// math.ceil(1.2) // 2.0
    /// ```
    #[overload(fn(value: Double) -> Double = ceil)]
    Ceil,

    /// The greatest whole number not above the double.
    ///
    /// ```cel
    /// math.floor(-1.2) // -2.0
    /// ```
    #[overload(fn(value: Double) -> Double = floor)]
    Floor,

    /// The double without its fraction.
    ///
    /// ```cel
    /// math.trunc(-1.7) // -1.0
    /// ```
    #[overload(fn(value: Double) -> Double = trunc)]
    Trunc,

    /// The number without its sign; an error for the least int, whose opposite doesn't fit.
    ///
    /// ```cel
    /// math.abs(-3) // 3
    /// math.abs(-2.5) // 2.5
    /// ```
    #[overload(fn(value: Int) -> Int = abs)]
    #[overload(fn(value: Uint) -> Same(0) = abs)]
    #[overload(fn(value: Double) -> Double = abs)]
    Abs,

    /// -1, 0 or 1, of the number's type, as it is below, at or above zero; a `NaN` for a `NaN`.
    ///
    /// ```cel
    /// math.sign(-7) // -1
    /// math.sign(0.5) // 1.0
    /// ```
    #[overload(fn(value: Int) -> Int = sign)]
    #[overload(fn(value: Uint) -> Same(0) = sign)]
    #[overload(fn(value: Double) -> Double = sign)]
    Sign,

    /// Whether the double is a `NaN`.
    ///
    /// ```cel
    /// math.isNaN(0.0 / 0.0) // true
    /// ```
    #[overload(fn(value: Double) -> Bool = is_nan)]
    IsNaN,

    /// Whether the double is infinite.
    ///
    /// ```cel
    /// math.isInf(1.0 / 0.0) // true
    /// ```
    #[overload(fn(value: Double) -> Bool = is_inf)]
    IsInf,

    /// Whether the double is neither infinite nor a `NaN`.
    ///
    /// ```cel
    /// math.isFinite(1.5) // true
    /// ```
    #[overload(fn(value: Double) -> Bool = is_finite)]
    IsFinite,

    /// The greatest of the numbers given, or of a list of them; an error for an empty list, or a `NaN`.
    ///
    /// ```cel
    /// math.greatest(3, 7, 5) // 7
    /// math.greatest([1.5, 0.5]) // 1.5
    /// ```
    #[overload(fn(value: Number) -> Same(0) = itself)]
    #[overload(fn(values: Numbers) -> Element(0) = greatest, size = compared)]
    Greatest,

    /// The least of the numbers given, or of a list of them; an error for an empty list, or a `NaN`.
    ///
    /// ```cel
    /// math.least(3, 7, 5) // 3
    /// math.least([1.5, 0.5]) // 0.5
    /// ```
    #[overload(fn(value: Number) -> Same(0) = itself)]
    #[overload(fn(values: Numbers) -> Element(0) = least, size = compared)]
    Least,
}

/// The double argument, the first.
fn double(args: &[Value]) -> f64 {
    match args.first() {
        Some(Value::Double(d)) => *d,
        _ => f64::NAN,
    }
}

fn round(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Double(double(args).round()))
}

fn ceil(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Double(double(args).ceil()))
}

fn floor(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Double(double(args).floor()))
}

fn trunc(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Double(double(args).trunc()))
}

fn is_nan(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Bool(double(args).is_nan()))
}

fn is_inf(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Bool(double(args).is_infinite()))
}

fn is_finite(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(Value::Bool(double(args).is_finite()))
}

fn abs(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    match args.first() {
        Some(Value::Int(i)) => i
            .checked_abs()
            .map(Value::Int)
            .ok_or_else(|| "math.abs() overflows an int".to_string()),
        Some(Value::Double(d)) => Ok(Value::Double(d.abs())),
        other => Ok(other.cloned().unwrap_or(Value::Null)),
    }
}

fn sign(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(match args.first() {
        Some(Value::Int(i)) => Value::Int(i.signum()),
        Some(Value::Uint(u)) => Value::Uint(u64::from(*u > 0)),
        Some(Value::Double(d)) if *d == 0.0 => Value::Double(0.0),
        Some(Value::Double(d)) if !d.is_nan() => Value::Double(d.signum()),
        // A `NaN`'s sign is a `NaN`.
        other => other.cloned().unwrap_or(Value::Null),
    })
}

fn itself(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    Ok(args.first().cloned().unwrap_or(Value::Null))
}

fn greatest(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    extreme(list_arg(args, 0), Ordering::Greater, "greatest")
}

fn least(_: &dyn Functions, args: &[Value]) -> Result<Value, String> {
    extreme(list_arg(args, 0), Ordering::Less, "least")
}

/// A step for each number `math.greatest` and `math.least` compare.
fn compared(args: &[Value]) -> usize {
    list_arg(args, 0).len()
}

/// The first of the numbers that none after it is further than in the direction `wanted`.
fn extreme(numbers: &[Value], wanted: Ordering, name: &str) -> Result<Value, String> {
    let mut found: Option<&Value> = None;
    for number in numbers {
        if !matches!(number, Value::Int(_) | Value::Uint(_) | Value::Double(_)) {
            return Err(format!(
                "math.{name}() needs numbers, not {}",
                number.kind()
            ));
        }
        if matches!(number, Value::Double(d) if d.is_nan()) {
            return Err(format!("math.{name}() can't order a NaN"));
        }
        if found.is_none_or(|best| number.order(best) == Ok(Some(wanted))) {
            found = Some(number);
        }
    }
    found
        .cloned()
        .ok_or_else(|| format!("math.{name}() of an empty list has no value"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_extremes_take_numbers_of_any_type_and_keep_the_first_of_equals() {
        let numbers = [Value::Int(2), Value::Double(2.0), Value::Uint(1)];
        assert_eq!(
            extreme(&numbers, Ordering::Greater, "greatest").map(|v| v.typed_json()),
            Ok(serde_json::json!(2))
        );
        assert_eq!(
            extreme(&numbers, Ordering::Less, "least").map(|v| v.typed_json()),
            Ok(serde_json::json!(1))
        );
        assert_eq!(
            extreme(&[Value::string("a")], Ordering::Less, "least").map(|v| v.typed_json()),
            Err("math.least() needs numbers, not string".to_string())
        );
        assert!(double(&[]).is_nan());
    }
}
