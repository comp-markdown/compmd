//! Completion ([the language server], *Completion*): the processor's hint's completions at a place, each replacing
//! the hint's range, of a kind by what the hint is about, a function's or a param's with its documentation.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md#completion-hover-signature-help-go-to-definition

use compmd::hints::{Completion, PositionalHint, Subject};
use lsp_types::{
    CompletionItem, CompletionItemKind, CompletionTextEdit, Documentation, MarkupContent,
    MarkupKind, Range, TextEdit,
};

use super::file_param_completion::file_param_completions;
use super::{RequestContext, import_edit, markdown};
use crate::pack_components::PackComponent;

/// The completions of `hint`, in the document `asked` is about; on a component's name, with the components the
/// project's packs and the suggested ones export that it can't name yet, and on a code block's language, with the
/// languages their code renderers render that none the document names does, each importing its pack; and in a file
/// param's value, with the files under the document's folder it takes.
pub(crate) fn completions(hint: &PositionalHint, asked: &RequestContext) -> Vec<CompletionItem> {
    let range = asked.encoding.range(asked.text, &hint.range);
    let mut items = hinted(hint, range);
    let offered = |label: &str| {
        hint.completions
            .iter()
            .any(|completion| completion.label == label)
    };
    let imported: Vec<(&str, &PackComponent)> = match hint.subject {
        Some(Subject::Component { .. }) => asked
            .pack_components
            .iter()
            .map(|component| (component.name.as_str(), component))
            .collect(),
        Some(Subject::Language { .. }) => asked
            .pack_components
            .iter()
            .flat_map(|component| {
                component
                    .languages()
                    .iter()
                    .map(move |language| (language.as_str(), component))
            })
            .collect(),
        _ => Vec::new(),
    };
    items.extend(
        imported
            .into_iter()
            .filter(|(label, _)| !offered(label))
            .filter_map(|(label, component)| importing(label, component, hint, asked, range)),
    );
    if let Some(Subject::Param {
        param,
        value: Some(_),
        ..
    }) = &hint.subject
        && let Some(file) = &param.file
    {
        items.extend(file_param_completions(file, range, asked));
    }
    items
}

/// The completion writing `label` at `range`, which imports `component` from its pack; `None` when the document's
/// frontmatter can't take the import.
fn importing(
    label: &str,
    component: &PackComponent,
    hint: &PositionalHint,
    asked: &RequestContext,
    range: Range,
) -> Option<CompletionItem> {
    let processor = asked.processor?;
    let edit = import_edit::adding_import(
        asked.text,
        processor.tree(),
        &component.from,
        &component.name,
    )?;
    let (kind, detail) = if matches!(hint.subject, Some(Subject::Language { .. })) {
        (
            CompletionItemKind::VALUE,
            format!("imports `{}` from `{}`", component.name, component.from),
        )
    } else {
        (
            CompletionItemKind::CLASS,
            format!("imports it from `{}`", component.from),
        )
    };
    Some(CompletionItem {
        label: label.to_owned(),
        kind: Some(kind),
        detail: Some(detail),
        documentation: Some(Documentation::MarkupContent(MarkupContent {
            kind: MarkupKind::Markdown,
            value: markdown::pack_component(component),
        })),
        text_edit: Some(CompletionTextEdit::Edit(TextEdit {
            range,
            new_text: label.to_owned(),
        })),
        additional_text_edits: Some(vec![edit]),
        ..CompletionItem::default()
    })
}

/// The hint's own completions, each replacing `range`.
fn hinted(hint: &PositionalHint, range: Range) -> Vec<CompletionItem> {
    hint.completions
        .iter()
        .map(|completion| {
            let (kind, documentation) = described(hint.subject.as_ref(), completion);
            let documentation = documentation.or_else(|| completion.doc.clone());
            CompletionItem {
                label: completion.label.clone(),
                kind: Some(kind),
                detail: completion.detail.clone(),
                documentation: documentation.map(|value| {
                    Documentation::MarkupContent(MarkupContent {
                        kind: MarkupKind::Markdown,
                        value,
                    })
                }),
                text_edit: Some(CompletionTextEdit::Edit(TextEdit {
                    range,
                    new_text: completion.text.clone(),
                })),
                ..CompletionItem::default()
            }
        })
        .collect()
}

/// What `completion` is where `subject` is: its kind, and its documentation when there is more to say than its
/// detail.
fn described(
    subject: Option<&Subject>,
    completion: &Completion,
) -> (CompletionItemKind, Option<String>) {
    if let Some(function) = &completion.function {
        return (
            CompletionItemKind::FUNCTION,
            Some(markdown::function(function)),
        );
    }
    match subject {
        Some(Subject::Component { .. }) => (CompletionItemKind::CLASS, None),
        Some(Subject::Language { .. }) => (CompletionItemKind::VALUE, None),
        Some(Subject::Params { params, .. }) => {
            let param = params.iter().find(|param| param.name == completion.label);
            (CompletionItemKind::PROPERTY, param.map(markdown::param))
        }
        Some(Subject::Param { value: Some(_), .. }) => (CompletionItemKind::ENUM_MEMBER, None),
        Some(Subject::Param { .. } | Subject::Frontmatter { .. }) => {
            (CompletionItemKind::PROPERTY, None)
        }
        Some(Subject::Slot { slots, .. }) => {
            let slot = slots.iter().find(|slot| slot.name == completion.label);
            (
                CompletionItemKind::FIELD,
                slot.and_then(|slot| slot.doc.clone()),
            )
        }
        Some(Subject::Type { .. }) => (CompletionItemKind::TYPE_PARAMETER, None),
        Some(Subject::Function { .. }) => (CompletionItemKind::FUNCTION, None),
        Some(Subject::Path { .. }) => {
            syntax(completion).unwrap_or((CompletionItemKind::FIELD, None))
        }
        Some(Subject::Syntax { .. }) => {
            syntax(completion).unwrap_or((CompletionItemKind::OPERATOR, None))
        }
        _ => (CompletionItemKind::TEXT, None),
    }
}

/// The operator or literal `completion` offers, with its documentation, when it offers one.
fn syntax(completion: &Completion) -> Option<(CompletionItemKind, Option<String>)> {
    let entry = markdown::syntax_labelled(&completion.label)?;
    let kind = match entry.kind {
        compmd::syntax::SyntaxKind::Operator => CompletionItemKind::OPERATOR,
        compmd::syntax::SyntaxKind::Literal => CompletionItemKind::VALUE,
        _ => CompletionItemKind::TEXT,
    };
    Some((kind, Some(markdown::syntax(&entry))))
}

#[cfg(test)]
mod tests;
