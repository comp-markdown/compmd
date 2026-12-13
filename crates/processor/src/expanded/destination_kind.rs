//! Which of `file` and `url` a destination param of the expanded tree is (spec §7.3, §12.3).

use serde::Serialize;

/// Which of the two a destination param is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
#[non_exhaustive]
pub enum DestinationKind {
    /// A file the component draws from or offers: the renderer gets it and gives the component the file.
    File,
    /// A page the component shows in a frame of its own: the component gets the address.
    Url,
}
