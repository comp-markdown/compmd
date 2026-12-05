//! The quick fix of an import of one of CompMD's own packs its site can't load ([the language server], decision 4 and
//! Q4): the command that adds their registry to the configuration, `compmd.addRegistry`, with the document's URI,
//! offered with the cursor anywhere on the import's line.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use lsp_types::{CodeAction, CodeActionKind, Command, Range};
use serde_json::Value;

use super::RequestContext;
use crate::own_packs::UnregisteredOwnImports;

/// The command that adds the registry to the configuration of a document's project, its URI its one argument.
pub(crate) const COMMAND: &str = "compmd.addRegistry";

/// The fix of each such import's warning on the lines of `range`.
pub(super) fn fixes(range: Range, asked: &RequestContext) -> Vec<CodeAction> {
    let Some(UnregisteredOwnImports {
        add: Some(add),
        warnings,
    }) = asked.unregistered
    else {
        return Vec::new();
    };
    let lines = range.start.line..=range.end.line;
    warnings
        .iter()
        .filter(|warning| lines.contains(&warning.range.start.line))
        .map(|warning| CodeAction {
            title: add.title(),
            kind: Some(CodeActionKind::QUICKFIX),
            diagnostics: Some(vec![warning.clone()]),
            command: Some(Command {
                title: add.title(),
                command: COMMAND.to_owned(),
                arguments: Some(vec![Value::String(asked.uri.as_str().to_owned())]),
            }),
            is_preferred: Some(true),
            ..CodeAction::default()
        })
        .collect()
}
