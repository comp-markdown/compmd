//! The language server's one preview ([the language server], decision 13), which its documents' workers share: started
//! when the first document is shown, and stopped with the language server.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::path::Path;
use std::sync::atomic::{AtomicU16, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use crossbeam_channel::{Receiver, Sender, unbounded};

use crate::preview::{LookInterval, Preview, PreviewAsk, PreviewFiles, PreviewedDocument};

/// Where the preview's page and bundle come from: what the binary embeds ([`PreviewFiles::embedded`]), or a test's.
pub(crate) type PreviewSource = fn() -> Option<Result<PreviewFiles, String>>;

/// The preview, once it runs; cheap to clone, each clone the same preview.
#[derive(Clone)]
pub(crate) struct Previews {
    source: PreviewSource,
    /// The port the settings ask for, 0 for one the system chooses.
    port: Arc<AtomicU16>,
    running: Arc<Mutex<Option<Arc<Preview>>>>,
    asks: Sender<PreviewAsk>,
    asked: Receiver<PreviewAsk>,
}

impl Previews {
    /// A preview that doesn't run yet, its page and bundle from `source` when it starts.
    pub(crate) fn new(source: PreviewSource) -> Self {
        let (asks, asked) = unbounded();
        Self {
            source,
            port: Arc::default(),
            running: Arc::default(),
            asks,
            asked,
        }
    }

    /// The pages' port from now on, the frames' the next one; ports the system chooses for `None` or 0. A preview that
    /// runs keeps the ports it has.
    pub(crate) fn set_port(&self, port: Option<u16>) {
        self.port.store(port.unwrap_or_default(), Ordering::Relaxed);
    }

    /// What to tell the writer of the running preview's ports, when they aren't the ones asked for.
    pub(crate) fn port_notice(&self) -> Option<String> {
        self.lock().as_ref()?.port_notice().map(str::to_owned)
    }

    /// What the preview asks of the language server.
    pub(crate) fn asked(&self) -> Receiver<PreviewAsk> {
        self.asked.clone()
    }

    fn lock(&self) -> MutexGuard<'_, Option<Arc<Preview>>> {
        self.running.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The preview, started when it doesn't run.
    ///
    /// # Errors
    ///
    /// Why it can't be started: a build without the preview, or a port or a token it can't have.
    pub(crate) fn started(&self) -> Result<Arc<Preview>, String> {
        let mut running = self.lock();
        if let Some(preview) = running.as_ref() {
            return Ok(Arc::clone(preview));
        }
        let files = (self.source)().ok_or_else(|| {
            "this build of compmd-lsp has no preview: its page wasn't built".to_owned()
        })??;
        let preview = Preview::start(
            files,
            self.port.load(Ordering::Relaxed),
            self.asks.clone(),
            Box::new(LookInterval::default()),
        )
        .map(Arc::new)
        .map_err(|error| format!("the preview can't be started: {error}"))?;
        *running = Some(Arc::clone(&preview));
        Ok(preview)
    }

    /// The document at `path` as the preview shows it, when a page does.
    pub(crate) fn shown(&self, path: &Path) -> Option<PreviewedDocument> {
        self.lock().as_ref()?.shown(path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_build_without_the_preview_says_so() {
        let previews = Previews::new(|| None);
        assert!(
            previews
                .started()
                .is_err_and(|why| why.contains("has no preview"))
        );
        assert_eq!(previews.shown(Path::new("/site/a.md")), None);
        let broken = Previews::new(|| Some(Err("the bundle can't be used".to_owned())));
        assert_eq!(
            broken.started().err().as_deref(),
            Some("the bundle can't be used")
        );
    }
}
