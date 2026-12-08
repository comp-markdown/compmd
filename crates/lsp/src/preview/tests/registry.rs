//! The registries the document's configuration names, passed on under `registry/`.

use std::time::Duration;

use compmd_host::registry::{Client, LocalRegistry, Options, ServedPack};

use super::*;

#[test]
fn the_registries_are_passed_on_under_registry() {
    let without = preview(None);
    let (port, token) = page_of(&without);
    assert_eq!(
        get(port, &format!("{token}registry/@kit%2fnotes")).0,
        404,
        "no registry named"
    );
    let notes = ServedPack::new("@kit/notes").version("1.0.0", &[("package.json", "{}")]);
    let registry = LocalRegistry::serve(&[notes]).expect("served");
    let options = Options::new([("@kit".to_owned(), registry.url().to_owned())].into());
    let with = preview(Some(Proxy::new(
        options,
        Client::new(Duration::from_secs(10)),
    )));
    let (port, token) = page_of(&with);
    let (status, _, body) = get(port, &format!("{token}registry/@kit%2fnotes"));
    assert_eq!(status, 200, "{body}");
    let metadata: Value = serde_json::from_str(&body).expect("JSON");
    let tarball = metadata["versions"]["1.0.0"]["dist"]["tarball"]
        .as_str()
        .unwrap_or_default();
    assert_eq!(
        tarball,
        format!("http://127.0.0.1:{port}{token}registry/-/tarball/@kit/notes/1.0.0")
    );
    let (status, _, _) = get(port, &format!("{token}registry/-/tarball/@kit/notes/1.0.0"));
    assert_eq!(status, 200);
}
