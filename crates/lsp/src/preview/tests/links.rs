//! Links between a project's documents: a relative link and a wiki link lead to the other document's page, which the
//! language server is asked for, for as long as a page shows it.

use crate::links::wiki_links::WikiLinks;
use crate::preview::document_page::KEPT;
use crate::preview::file_watch::SETTLED;
use crate::project_index::IndexedFile;

use super::*;

/// A project with `index.md`, and `notes/tides.comp.md`, which has a heading *High water*.
fn project() -> PathBuf {
    let root = folder();
    fs::create_dir_all(root.join("notes")).expect("a folder");
    fs::write(root.join("index.md"), "# Index\n").expect("written");
    fs::write(
        root.join("notes/tides.comp.md"),
        "# Tides\n\n## High water\n",
    )
    .expect("written");
    root
}

/// What the preview asks of the document `notes/tides.comp.md` of the project in `root`.
fn tides(root: &Path) -> PreviewedDocument {
    PreviewedDocument {
        root: root.to_path_buf(),
        own: false,
        path: root.join("notes").join("tides.comp.md"),
    }
}

#[test]
fn a_link_leads_to_the_other_documents_page_which_is_asked_for_once() {
    let root = project();
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(&root, "index.md");
    let linked = path.replace("index.md", "notes/tides.comp.md");
    let (status, head, page) = go_to(port, &linked);
    assert_eq!(status, 200);
    assert!(
        head.contains("text/html") && page.contains("__COMPMD__"),
        "{page}"
    );
    let _listening = listen(port, &linked);
    assert_eq!(
        preview.asked.try_iter().collect::<Vec<_>>(),
        [PreviewAsk::Document(tides(&root))]
    );
    let (_, head, text) = get(port, &linked);
    assert_eq!(
        text, "# Tides\n\n## High water\n",
        "a page reads the file itself"
    );
    assert!(!head.contains("text/html"), "{head}");
    assert_eq!(
        preview.preview.shown(&tides(&root).path),
        Some(tides(&root))
    );
    assert_eq!(preview.preview.shown(&root.join("other.md")), None);
}

#[test]
fn a_link_to_no_document_of_the_project_says_so() {
    let root = project();
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(&root, "index.md");
    let linked = |to: &str| path.replace("index.md", to);
    let (status, _, why) = go_to(port, &linked("notes/wind%20rose.md"));
    assert_eq!(
        (status, why.as_str()),
        (404, "there is no notes/wind rose.md in the project")
    );
    assert_eq!(get(port, &route_of(&linked("wind.md"), "events")).0, 404);
    assert_eq!(go_to(port, &linked("../secret.md")).0, 404);
    assert!(preview.asked.is_empty(), "nothing to show");
}

#[test]
fn a_page_of_the_projects_own_runs_no_script() {
    let root = project();
    fs::write(root.join("page.html"), "<script>1</script>").expect("written");
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(&root, "index.md");
    let (status, head, _) = go_to(port, &path.replace("index.md", "page.html"));
    assert_eq!(status, 200);
    assert!(
        head.to_ascii_lowercase()
            .contains("content-security-policy: sandbox"),
        "{head}"
    );
}

#[test]
fn a_wiki_link_leads_where_the_project_index_resolves_it() {
    let root = project();
    let preview = TestPreview::start();
    let index = ProjectIndex::new(root.clone());
    let tides = root.join("notes/tides.comp.md");
    index.set(
        tides.clone(),
        IndexedFile::read(&tides, "# Tides\n\n## High water\n", true),
    );
    let packs = ProjectPacks {
        store: Arc::new(NoStore),
        proxy: None,
    };
    let (_, address) = preview.preview.show(&index, false, packs, "index.md");
    let (port, path) = page_of(&address);
    let wiki = route_of(&path, "wiki");
    assert_eq!(given(port, &path)["routes"]["wiki"], wiki.as_str());
    let (status, head, _) = go_to(port, &format!("{wiki}?to=Tides%23high%20water"));
    assert_eq!(status, 302);
    let to = path.replace("index.md", "notes/tides.comp.md#high-water");
    assert!(head.contains(&format!("Location: {to}\r\n")), "{head}");
    let (_, head, _) = go_to(port, &format!("{wiki}?to=tides%23Neap"));
    let to = path.replace("index.md", "notes/tides.comp.md");
    assert!(
        head.contains(&format!("Location: {to}\r\n")),
        "no such heading: {head}"
    );
    assert_eq!(go_to(port, &format!("{wiki}?to=Wind")).0, 404);
    index.set_wiki_links(WikiLinks {
        followed: false,
        ..index.wiki_links()
    });
    assert_eq!(given(port, &path)["routes"]["wiki"], Value::Null);
}

#[test]
fn a_document_shown_is_asked_for_again_when_its_file_changes_and_let_go_when_no_page_shows_it() {
    let root = project();
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(&root, "index.md");
    let _index = listen(port, &path);
    go_to(port, &path.replace("index.md", "notes/tides.comp.md"));
    let asked = || {
        preview
            .asked
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("asked")
    };
    assert_eq!(asked(), PreviewAsk::Document(tides(&root)));
    fs::write(root.join("notes/tides.comp.md"), "# Tides, by the moon\n").expect("written");
    let now = Instant::now();
    preview.look.send(now).expect("looked");
    preview.look.send(now + SETTLED).expect("looked");
    assert_eq!(asked(), PreviewAsk::Changed(tides(&root)));
    preview.look.send(now + KEPT * 2).expect("looked");
    assert_eq!(asked(), PreviewAsk::Left(tides(&root)), "and not the index");
    assert_eq!(preview.preview.shown(&tides(&root).path), None);
    assert!(preview.preview.shown(&root.join("index.md")).is_some());
}
