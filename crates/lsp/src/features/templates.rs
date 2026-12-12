//! Templates ([the language server], *Templates, code actions, refactorings*): completions with snippets at the start
//! of a line, each a construct ready to fill, from the signatures the document can name, never a fixed list. A
//! container with its required params as tab stops and the others in a choice; a leaf and an inline component; a slot
//! of the container the line is in; a `row` of two boxes; a component definition and a signature fence.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md#templates-code-actions-refactorings-in-1

mod snippet;

use compmd::Processor;
use compmd::processor::Expanded;
use compmd::tree::{Container, Node, Signature};
use lsp_types::{
    CompletionItem, CompletionItemKind, CompletionTextEdit, InsertTextFormat, Position, Range,
    TextEdit,
};

use self::snippet::{Stops, param_list};
use super::RequestContext;

/// The templates at `position`, when it ends what is typed at the start of its line (after at most 3 spaces): a word,
/// colons, a `#`, a fence's backticks. None elsewhere.
pub(crate) fn templates(position: Position, asked: &RequestContext) -> Vec<CompletionItem> {
    let Some(processor) = asked.processor else {
        return Vec::new();
    };
    // The line's text before the position, by code points as the encoding counts them.
    let line_start = asked.offset(Position {
        line: position.line,
        character: 0,
    });
    let before: String = asked
        .text
        .chars()
        .skip(line_start)
        .take(asked.offset(position) - line_start)
        .collect();
    let indent = before.len() - before.trim_start_matches(' ').len();
    let typed = &before[indent..];
    if indent > 3
        || !typed
            .chars()
            .all(|c| c.is_alphanumeric() || matches!(c, ':' | '#' | '-' | '_' | '`'))
    {
        return Vec::new();
    }
    let range = Range {
        start: Position {
            line: position.line,
            character: position.character - asked.encoding.units(typed),
        },
        end: position,
    };
    let mut made = Vec::new();
    let components = processor.components();
    let named: Vec<(&str, Option<&Signature>)> = components
        .groups
        .iter()
        .flat_map(|group| &group.components)
        .map(|component| (component.name.as_str(), component.signature.as_ref()))
        .collect();
    for &(name, signature) in &named {
        made.extend(uses(name, signature));
    }
    if let Some(container) = container_around(processor, position.line as usize + 1)
        && let Some(&(_, Some(signature))) = named.iter().find(|(name, _)| *name == container.name)
    {
        made.extend(slots(signature));
    }
    if named.iter().any(|(name, _)| *name == "row") && named.iter().any(|(name, _)| *name == "box")
    {
        made.push(template("::: row", "two boxes side by side", ROW));
    }
    made.push(template(
        "```compmd component=",
        "a component definition",
        DEFINITION,
    ));
    made.push(template(
        "```compmd component= signature",
        "a signature for a host-language component",
        SIGNATURE,
    ));
    made.into_iter()
        .map(|(label, detail, text)| template_item(label, detail, text, range))
        .collect()
}

/// A template: its label, what it inserts in a word, and its snippet.
type Template = (String, String, String);

fn template(label: &str, detail: &str, text: &str) -> Template {
    (label.to_owned(), detail.to_owned(), text.to_owned())
}

/// The uses of the component `name`: a container when it takes a body (its signature has `slots`), else a leaf, and
/// inline either way.
fn uses(name: &str, signature: Option<&Signature>) -> Vec<Template> {
    let body = signature.is_some_and(|signature| signature.slots.is_some());
    let mut made = Vec::new();
    if body {
        let mut stops = Stops::default();
        let params = param_list(signature, " ", &mut stops);
        let content = stops.take();
        let named: String = signature
            .and_then(|signature| signature.slots.as_ref())
            .into_iter()
            .flatten()
            .filter(|slot| slot.name != "default")
            .flat_map(|slot| ["\n:: #", slot.name.as_str(), "\n"])
            .collect();
        made.push(template(
            &format!("::: {name}"),
            "a container",
            &format!("::: {name}{params}\n${{{content}}}\n{named}::: /{name}$0"),
        ));
    } else {
        let mut stops = Stops::default();
        let fallback = stops.take();
        let params = param_list(signature, " ", &mut stops);
        made.push(template(
            &format!(":: {name}"),
            "a leaf",
            &format!(":: {name}[${{{fallback}}}]{params}$0"),
        ));
    }
    let mut stops = Stops::default();
    let fallback = stops.take();
    let params = param_list(signature, "", &mut stops);
    made.push(template(
        &format!(":{name}[]"),
        "an inline component",
        &format!(":{name}[${{{fallback}}}]{params}$0"),
    ));
    made
}

/// The slot lines of the container a line is in, each a slot its signature declares, the default slot aside.
fn slots(signature: &Signature) -> Vec<Template> {
    signature
        .slots
        .iter()
        .flatten()
        .filter(|slot| slot.name != "default")
        .map(|slot| {
            template(
                &format!(":: #{}", slot.name),
                "a slot of the container",
                &format!(":: #{}\n$0", slot.name),
            )
        })
        .collect()
}

/// The innermost container whose body holds `line` (from 1): after its opener, up to its closer.
fn container_around(processor: &Processor<Expanded>, line: usize) -> Option<&Container> {
    fn find(nodes: &[Node], line: usize) -> Option<&Container> {
        nodes.iter().find_map(|node| {
            let Node::ComponentContainer(container) = node else {
                return find(node.children(), line);
            };
            let opener = container.position?.start.line;
            let closer = container
                .close_position
                .map_or(usize::MAX, |closer| closer.start.line);
            if line <= opener || line >= closer {
                return None;
            }
            let inner = find(&container.children, line).or_else(|| {
                container
                    .slots
                    .iter()
                    .find_map(|slot| find(&slot.children, line))
            });
            Some(inner.unwrap_or(container))
        })
    }
    find(&processor.tree().children, line)
}

/// Two boxes side by side, in a `row` (spec §9).
const ROW: &str =
    "::: row {gap=${1|m,s,l|}}\n::: box\n${2}\n::: /box\n::: box\n${3}\n::: /box\n::: /row$0";

/// A `compmd` component definition: its signature, `---`, its body (spec §7.2).
const DEFINITION: &str = "```compmd component=${1:name}\nparams:\n  ${2:title}: ${3:string}\nslots: [default]\n---\n${4:# {{title\\}\\}}\n\n{{md.slot\\}\\}\n```$0";

/// A host-language component's signature fence (spec §7.1).
const SIGNATURE: &str =
    "```compmd component=${1:name} signature\nparams:\n  ${2:title}: ${3:string}\n```$0";

/// A template as a completion item, a snippet replacing what is typed (`range`), after the hint's own completions.
fn template_item(label: String, detail: String, text: String, range: Range) -> CompletionItem {
    CompletionItem {
        label,
        kind: Some(CompletionItemKind::SNIPPET),
        detail: Some(detail),
        insert_text_format: Some(InsertTextFormat::SNIPPET),
        text_edit: Some(CompletionTextEdit::Edit(TextEdit {
            range,
            new_text: text,
        })),
        sort_text: Some("~".to_owned()),
        ..CompletionItem::default()
    }
}

#[cfg(test)]
mod tests;
