//! The examples of the components a document uses that other documents define (spec §7.3), for a tool that shows
//! them (`component_examples`, spec §12.3): each processed with the document that defines it, as that document's own
//! examples are, and listed on the expanded root by the name the processed document gives the component. Their
//! diagnostics are that document's, reported where it is processed itself, so none is reported here.

use super::{HostFiles, Processor, RenderInputs, Validated};
use crate::expand;
use crate::expanded::ComponentExample;
use crate::resolve::{Origin, Resolution, SignatureHolder};
use std::collections::{BTreeMap, HashMap};
use std::rc::Rc;

/// A component whose examples a tool shows: the name the processed document gives it, where the document that
/// defines it comes from, and its examples' sources.
struct ExampleRequest {
    name: String,
    origin: Origin,
    sources: Vec<String>,
}

/// Each component the processed document reaches that another document defines and documents with examples.
fn wanted(resolved: &Resolution) -> Vec<ExampleRequest> {
    let reached = resolved.reached_components();
    resolved
        .document(resolved.main)
        .names
        .components()
        .filter(|(_, id)| reached.contains(id))
        .filter_map(|(name, id)| {
            let component = resolved.component(id);
            if component.document == resolved.main {
                return None;
            }
            let sources: Vec<String> = component
                .signature
                .as_ref()?
                .examples()
                .iter()
                .map(|example| example.source.clone())
                .collect();
            (!sources.is_empty()).then(|| ExampleRequest {
                name: name.to_string(),
                origin: resolved.document(component.document).origin.clone(),
                sources,
            })
        })
        .collect()
}

/// Whether the processed document reaches a component another document documents with examples, so that a tool's
/// expansion lists them (an edit then expands the whole document again).
pub(super) fn any(validated: &Validated) -> bool {
    !wanted(&validated.resolved).is_empty()
}

/// The examples of each component `validated`'s document reaches that another document defines, each processed with
/// that document and expanded with `options`, under `render`'s context with its own inputs, by the name the processed
/// document gives the component.
pub(super) fn component_examples_of(
    validated: &Validated,
    render: &RenderInputs,
    options: &expand::Options,
) -> BTreeMap<String, Vec<ComponentExample>> {
    let context = &validated.edit_context;
    let store = &validated.store;
    let options = expand::Options {
        definition_examples: false,
        component_examples: false,
        ..options.clone()
    };
    wanted(&validated.resolved)
        .into_iter()
        .map(|wanted| {
            let examples = wanted
                .sources
                .iter()
                .enumerate()
                .filter_map(|(index, source)| {
                    let documented =
                        SignatureHolder::beside(wanted.origin.clone(), index + 1, None)?;
                    let expanded = Processor::new(context.path.clone(), source.clone())
                        .parse_example(&context.options)
                        .resolve_in(
                            HostFiles {
                                files: Rc::clone(&store.files),
                                packs: Rc::clone(&store.packs),
                                props: Rc::clone(&store.props),
                                object_types: store.object_types.clone(),
                            },
                            context.ambient.clone(),
                            context.policy.clone(),
                            context.parses.clone(),
                            Some(documented),
                        )
                        .validate(validated.allowed_origins.clone())
                        .load_with(RenderInputs {
                            context: crate::context::RenderContext {
                                inputs: serde_json::Map::new(),
                                ..render.context.clone()
                            },
                            fetch: Rc::clone(&render.fetch),
                            data: Rc::clone(&render.data),
                            examples: HashMap::new(),
                        })
                        .expand(&options);
                    Some(ComponentExample {
                        source: source.clone(),
                        document: expanded.expanded().clone(),
                    })
                })
                .collect();
            (wanted.name, examples)
        })
        .collect()
}

#[cfg(test)]
mod tests;
