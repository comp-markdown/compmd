//! What the expanded tree says of a `file` or `url` param (spec §12.3), so a renderer finds every file a use needs,
//! and how, from the tree alone.

use super::DestinationKind;
use serde::Serialize;

/// A `file` or `url` param's marks in the expanded tree, beside its value, the destination resolved.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct ParamDestination {
    /// `file` or `url`.
    pub destination: DestinationKind,
    /// Whether the value is the place of a pack's file.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub pack: bool,
    /// A `file` param's `accept`, as its declaration gives it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub accept: Option<Vec<String>>,
    /// `Some(false)` for a `file` param declared `read: false`, whose component gets the file's details only; never
    /// `Some(true)`, the default.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read: Option<bool>,
    /// Whether the `file` param is writable (spec §7.3): its file is the use's state file, which the renderer writes
    /// back on the component's `save` (spec §7.4).
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub write: bool,
}
