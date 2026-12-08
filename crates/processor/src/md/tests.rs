//! The `md.` functions' errors, and the edges of what they take. Values of type `dyn` get past the checker, as
//! values from data whose records differ do.

use super::{Md, Signatures};
use crate::cel::{Program, Scope, Type, Value, Values};
use serde_json::{Value as Json, json};

mod dates;
mod formatting;
mod lists;
mod types;

/// 2026-10-27T09:00:00Z.
const NOW: i128 = 1_793_091_600 * 1_000_000_000;

/// Checks and evaluates `source` in `lang`, with `x` of type `dyn`.
fn run_at(now: i128, lang: &str, source: &str, x: &Json) -> Result<Json, String> {
    let program = Program::parse(source).map_err(|e| e.message().to_string())?;
    let scope = Scope::default().with("x", Type::Dyn);
    program
        .check(&scope, &Signatures)
        .map_err(|e| format!("refused: {}", e.message()))?;
    let values = Values::default().with("x", Value::from_json(x));
    program
        .evaluate(&values, &Md::new(now, lang, "UTC", &()))
        .map(|value| value.typed_json())
        .map_err(|e| e.message().to_string())
}

fn run(source: &str, x: &Json) -> Result<Json, String> {
    run_at(NOW, "en", source, x)
}

fn says(message: &str) -> Result<Json, String> {
    Err(message.to_string())
}
