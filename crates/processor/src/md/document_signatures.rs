//! The types of what a document's expressions call: the `md.` functions, and the functions the document defines
//! and imports (spec §7.9).

use super::Signatures;
use crate::cel::{FunctionScope, FunctionTypes, Type};

/// The types of the `md.` functions and of a document's functions, for checking its expressions.
#[derive(Clone, Copy, Debug)]
pub struct DocumentSignatures<'a> {
    functions: &'a FunctionScope,
}

impl<'a> DocumentSignatures<'a> {
    /// The types of the `md.` functions and of `functions`, a document's.
    #[must_use]
    pub fn new(functions: &'a FunctionScope) -> Self {
        Self { functions }
    }
}

impl FunctionTypes for DocumentSignatures<'_> {
    fn result_type(&self, name: &str, args: &[Type]) -> Result<Type, String> {
        Signatures.result_type(name, args)
    }

    fn defined(&self) -> Option<&FunctionScope> {
        Some(self.functions)
    }
}
