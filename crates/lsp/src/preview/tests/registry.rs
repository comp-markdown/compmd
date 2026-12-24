//! The registries the document's configuration names, passed on under `registry/`.

use std::time::Duration;

use compmd_host::registry::{Client, LocalRegistry, Options, ServedPack};

use super::*;

#[test]
fn the_registries_are_passed_on_under_registry() {
    let preview = TestPreview::start();
    let (_, port, path) = preview.show(Path::new("/no/project"), "a.comp.md");
    let registry_of = |path: &str| route_of(path, "registry").replace("a.comp.md", "");
    assert_eq!(
        get(port, &format!("{}@kit%2fnotes", registry_of(&path))).0,
        404,
        "no registry named"
    );
    let notes = ServedPack::new("@kit/notes").version("1.0.0", &[("package.json", "{}")]);
    let registry = LocalRegistry::serve(&[notes]).expect("served");
    let options = Options::new([("@kit".to_owned(), registry.url().to_owned())].into());
    let proxy = Proxy::new(options, Client::new(Duration::from_secs(10)));
    let (_, port, again) =
        preview.show_with(Path::new("/no/project"), false, Some(proxy), "a.comp.md");
    assert_eq!(again, path, "the same page, its registries as they are now");
    let base = registry_of(&path);
    let (status, _, body) = get(port, &format!("{base}@kit%2fnotes"));
    assert_eq!(status, 200, "{body}");
    let metadata: Value = serde_json::from_str(&body).expect("JSON");
    let tarball = metadata["versions"]["1.0.0"]["dist"]["tarball"]
        .as_str()
        .unwrap_or_default();
    assert_eq!(
        tarball,
        format!("http://127.0.0.1:{port}{base}-/tarball/@kit/notes/1.0.0")
    );
    let (status, _, _) = get(port, &format!("{base}-/tarball/@kit/notes/1.0.0"));
    assert_eq!(status, 200);
}
