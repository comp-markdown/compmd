//! The pack index's files over HTTPS, with `ureq` (the registry companion, section 6).

use std::time::Duration;

use ureq::Agent;

/// A client of a pack index: blocking, so the server runs it on its fetch thread.
#[derive(Clone, Debug)]
pub(crate) struct IndexClient {
    agent: Agent,
}

impl IndexClient {
    /// A client whose every request, its body read whole, takes at most `timeout`.
    pub(crate) fn new(timeout: Duration) -> Self {
        let config = Agent::config_builder()
            .timeout_global(Some(timeout))
            .http_status_as_error(false)
            .build();
        Self {
            agent: config.into(),
        }
    }

    /// The text at `url`.
    ///
    /// # Errors
    ///
    /// When it gives no answer, answers other than 2xx, or its body can't be read.
    pub(crate) fn text(&self, url: &str) -> Result<String, String> {
        let mut response = self
            .agent
            .get(url)
            .call()
            .map_err(|error| format!("{url}: {error}"))?;
        let status = response.status().as_u16();
        if !(200..=299).contains(&status) {
            return Err(format!("{url} answered {status}"));
        }
        response
            .body_mut()
            .read_to_string()
            .map_err(|error| format!("{url}: {error}"))
    }
}
