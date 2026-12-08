//! How long a request the server makes over the network may take.

use std::time::Duration;

/// One request's limit, its body read whole: to a registry, the server's own or one the preview's page asks through
/// `registry/`, and to the pack index. A request that answers sooner returns at once.
pub(crate) const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);
