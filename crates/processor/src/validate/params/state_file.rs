//! A writable `file` param's destination (spec §7.3): the document's own, a relative path its caller writes or a URL
//! of the host's own scheme, never a remote URL or a pack's own file (F009).

use super::literal;
use crate::diagnostic::{Code, Range};
use crate::resolve::Origin;
use crate::tree::ParamValue;
use crate::url_scheme::{is_relative, scheme};
use crate::validate::Checker;

impl Checker<'_, '_> {
    /// F009 at `at` when `value`, given the writable `file` param `key`, names a file no host may write: an `https:`
    /// or `http:` URL, or a relative path written in a pack, which names the pack's own file. Whether it is the
    /// document's own; an expression's value comes from the caller and is checked when rendering.
    pub(super) fn state_file(&mut self, key: &str, value: &ParamValue, at: Range) -> bool {
        let Some(written) = literal(value) else {
            return true;
        };
        let remote = scheme(&written).is_some_and(|scheme| scheme == "https" || scheme == "http");
        let in_pack = is_relative(&written)
            && matches!(self.resolved.document(self.id).origin, Origin::Pack(_));
        let why = if remote {
            "a server's"
        } else if in_pack {
            "the pack's own, which is published and never changes"
        } else {
            return true;
        };
        self.report(
            Code::F009,
            at,
            format!(
                "`{key}` names the file its component writes, which is the document's own, but `{written}` is {why}; the param is treated as absent"
            ),
        );
        false
    }
}

#[cfg(test)]
mod tests;
