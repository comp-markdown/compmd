use std::fs;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

use crossbeam_channel::unbounded;
use lsp_types::NumberOrString;

use super::*;

mod object_types;
mod preview;
mod processing;
mod recovery;

/// A new, empty folder for one test's project.
fn project() -> PathBuf {
    static NEXT: AtomicUsize = AtomicUsize::new(0);
    let dir = std::env::temp_dir().join(format!(
        "compmd-lsp-worker-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("a folder");
    dir
}

/// A worker for `text`, the document `a.comp.md` in `root`: its job queue and what it posts. Its build has no
/// preview page.
fn worker(root: &Path, text: &str) -> (Sender<Job>, Receiver<Output>) {
    worker_with(root, text, SettingTypes::default())
}

/// [`worker`], with the host's object types the setting gives, `setting_types`.
fn worker_with(
    root: &Path,
    text: &str,
    setting_types: SettingTypes,
) -> (Sender<Job>, Receiver<Output>) {
    worker_processing(
        root,
        text,
        setting_types,
        Arc::new(crate::compmd_processor::CompmdProcessor),
    )
}

/// [`worker_with`], its document processed by `processor`.
fn worker_processing(
    root: &Path,
    text: &str,
    setting_types: SettingTypes,
    processor: Arc<dyn DocumentProcessor>,
) -> (Sender<Job>, Receiver<Output>) {
    let path = root.join("a.comp.md");
    let uri: Uri = url::Url::from_file_path(&path)
        .expect("a file URL")
        .as_str()
        .parse()
        .expect("a URI");
    let document = Document {
        uri,
        path,
        root: root.to_owned(),
        own: true,
        saved: false,
        index: crate::project_index::ProjectIndex::new(root.to_path_buf()),
        text: text.to_owned(),
        version: 1,
        setting_types,
    };
    let (jobs, received) = unbounded();
    let (output, posted) = unbounded();
    let (sender, registry) = (
        jobs.clone(),
        RegistryPacks::start(
            root.join("cache"),
            "http://127.0.0.1:9/",
            "http://127.0.0.1:9/v1/",
        ),
    );
    thread::spawn(move || {
        let queue = Queue {
            jobs: &received,
            sender,
        };
        run_worker(
            document,
            crate::client::Client::new(Encoding::Utf16, None),
            OpenTexts::default(),
            queue,
            output,
            registry,
            WorkerBackends {
                previews: crate::previews::Previews::new(|| None),
                processor,
            },
        );
    });
    (jobs, posted)
}

/// The codes of the next diagnostics posted, and their version.
fn codes(posted: &Receiver<Output>) -> (Option<i32>, Vec<String>) {
    loop {
        match posted.recv().expect("posted") {
            Output::Diagnostics {
                version,
                diagnostics,
                ..
            } => {
                let codes = diagnostics
                    .into_iter()
                    .map(|diagnostic| match diagnostic.code {
                        Some(NumberOrString::String(code)) => code,
                        _ => diagnostic.message,
                    })
                    .collect();
                return (version, codes);
            }
            Output::Log(_)
            | Output::Message(_)
            | Output::Response(_)
            | Output::Preview { .. }
            | Output::DrawingMoved
            | Output::ValuesChanged => {}
        }
    }
}

#[test]
fn a_document_is_named_by_its_path_in_its_root() {
    assert_eq!(
        relative(Path::new("/site/posts/a.comp.md"), Path::new("/site")),
        "posts/a.comp.md"
    );
    assert_eq!(
        relative(Path::new("/elsewhere/a.comp.md"), Path::new("/site")),
        "a.comp.md"
    );
    assert_eq!(relative(Path::new("/"), Path::new("/site")), "");
    assert!(now() > 0);
}
