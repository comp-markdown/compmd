//! The same cases as `@compmd/vite`'s `props.test.ts` and `analysis.test.ts` had, and the conformance cases that need
//! component analysis.

use compmd::analysis::{Prop, PropType};
use serde_json::Value;

use super::*;

mod analysis;
mod react;
mod react_types;
mod svelte;

fn react(code: &str, tsx: bool) -> Option<Props> {
    ComponentReader.props(if tsx { Language::Tsx } else { Language::Jsx }, code)
}

fn svelte(code: &str) -> Option<Props> {
    ComponentReader.props(Language::Svelte, code)
}

fn prop(name: &str) -> Prop {
    Prop::new(name)
}

fn typed(name: &str, kind: PropType) -> Prop {
    let mut prop = Prop::new(name);
    prop.kind = Some(kind);
    prop
}

/// `prop`, which may be left out.
fn optional(mut prop: Prop) -> Prop {
    prop.optional = true;
    prop
}

/// `prop`, with `value` its default.
fn defaulting(mut prop: Prop, value: Value) -> Prop {
    prop.optional = true;
    prop.default = Some(value);
    prop
}

fn names(props: Option<Props>) -> Option<Vec<String>> {
    props.map(|props| props.props.into_iter().map(|prop| prop.name).collect())
}
