//! What the check of a host's declarations of object types refuses (spec §8.6).

use std::fmt;

/// A mistake in a host's declarations of object types: the host's, not a document's, so the processing refuses them.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct DeclarationError {
    /// Where it is: a type, `Book`, or a field, `Book.rating`, as declared.
    pub place: String,
    /// What is wrong.
    pub reason: String,
}

impl fmt::Display for DeclarationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "`{}`: {}", self.place, self.reason)
    }
}

impl std::error::Error for DeclarationError {}
