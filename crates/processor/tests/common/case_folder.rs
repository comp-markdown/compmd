//! A case's folder as the processor's files: a host that has all of them, as a command line does, so a `file` param
//! that names none of them is W134 (spec §7.3).

use compmd::host::Files;
use std::collections::HashMap;
use std::rc::Rc;

/// The files of a case's folder, by their `/`-separated paths; every file of a case is text.
pub(crate) struct CaseFolder(pub(crate) Rc<HashMap<String, String>>);

impl Files for CaseFolder {
    fn file(&self, path: &str) -> Option<String> {
        self.0.get(path).cloned()
    }

    fn has_file(&self, path: &str) -> Option<bool> {
        Some(self.0.contains_key(path))
    }
}
