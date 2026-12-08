//! W134 (spec §7.3): a `file` param's relative destination, written in a document of the root folder, that names no
//! file of it, for a host that has the folder's files ([`Files::has_file`](crate::host::Files::has_file)).

use super::literal;
use crate::diagnostic::{Code, Location};
use crate::resolve::Origin;
use crate::tree::ParamValue;
use crate::url_scheme::is_relative;
use crate::validate::Checker;

impl Checker<'_, '_> {
    /// W134 at `at` when `value`, given a `file` param, is a relative path to no file of the root folder. A value
    /// written in a pack names the pack's file, and an expression's is known only when rendering: neither is checked.
    pub(super) fn missing_file(&mut self, value: &ParamValue, at: Location) {
        let Some(written) = literal(value).filter(|written| is_relative(written)) else {
            return;
        };
        let Origin::File(document) = &self.resolved.document(self.id).origin else {
            return;
        };
        let path = &written[..written.find(['?', '#']).unwrap_or(written.len())];
        let Some(file) = document.join(path) else {
            return;
        };
        if self.files.has_file(file.as_str()) == Some(false) {
            self.report(
                Code::W134,
                at,
                format!("`{written}` names no file here; the component shows its fallback until it is there"),
            );
        }
    }
}

#[cfg(test)]
mod tests;
