//! A document's page in the preview: what its worker gives it, the document's request and each change, and the pages in
//! the browser that listen. It is there while one does, and a while after.

use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use serde_json::Value;

use super::events::Events;

/// How often a page listening is written to, to find whether it is still there.
const PING: Duration = Duration::from_secs(15);

/// How long a document no page listens to is kept: a page loading, or a tab that reconnects.
pub(crate) const KEPT: Duration = Duration::from_secs(60);

/// A document's page.
pub(crate) struct DocumentPage {
    pub(crate) events: Events,
    /// The document's request but its text, as JSON; `None` until it is given.
    request: Mutex<Option<String>>,
    /// When a page was last found listening, and when the pages were last written to.
    seen: Mutex<(Instant, Instant)>,
}

impl DocumentPage {
    /// The page of a document asked for `now`, nothing given to it yet.
    pub(crate) fn new(now: Instant) -> Self {
        Self {
            events: Events::default(),
            request: Mutex::default(),
            seen: Mutex::new((now, now)),
        }
    }

    /// The document's request but its text, once it is given.
    pub(crate) fn request(&self) -> Option<String> {
        self.request
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// The document's request but its text: the page fetches it when it opens, and again, told by a `reload`, when it
    /// changes.
    pub(crate) fn set_request(&self, request: &Value) {
        let json = request.to_string();
        let before = self
            .request
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .replace(json.clone());
        if before.is_some_and(|before| before != json) {
            self.events.reload();
        }
    }

    /// The document changed: its `text`, and the `line` being edited, from 1.
    pub(crate) fn change(&self, text: &str, line: usize) {
        self.events.change(text, line);
    }

    /// Whether, at `now`, no page has listened for `KEPT`.
    pub(crate) fn is_left(&self, now: Instant) -> bool {
        let mut seen = self.seen.lock().unwrap_or_else(PoisonError::into_inner);
        let (listened, pinged) = &mut *seen;
        if now.saturating_duration_since(*pinged) >= PING {
            *pinged = now;
            self.events.ping();
        }
        if self.events.is_listened() {
            *listened = now;
        }
        now.saturating_duration_since(*listened) >= KEPT
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_no_one_listens_to_is_left_after_a_while() {
        let start = Instant::now();
        let page = DocumentPage::new(start);
        assert!(!page.is_left(start + KEPT / 2), "it may be loading");
        page.events.listen(Box::new(Vec::new()));
        assert!(!page.is_left(start + KEPT * 2), "one listens");
        assert!(!page.is_left(start + KEPT * 9), "for as long as it does");
        let page = DocumentPage::new(start);
        assert!(page.is_left(start + KEPT));
    }
}
