use std::path::PathBuf;

use super::*;

const NPM: &str = "https://registry.npmjs.org/";

/// A folder for one test's project, with `files`.
fn project(name: &str, files: &[(&str, &str)]) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "compmd-lsp-add-registry-{}-{name}",
        std::process::id()
    ));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("a folder");
    for (path, text) in files {
        fs::write(dir.join(path), text).expect("written");
    }
    dir
}

/// The text of `file` in `root` once `add` is written.
fn written(add: &AddRegistry, root: &Path, file: &str) -> String {
    add.write().expect("written");
    fs::read_to_string(root.join(file)).expect("the file")
}

#[test]
fn a_configuration_without_registries_gets_them_and_direct_without_a_proxy() {
    let root = project(
        "direct",
        &[("compmd.config.json", "{\n  \"imports\": \"any\"\n}\n")],
    );
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!((add.file, add.fetch), (CONFIG_FILE, Fetch::Direct));
    assert_eq!(
        written(&add, &root, CONFIG_FILE),
        "{\n  \"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\" },\n  \"fetch\": \"direct\",\n  \"imports\": \"any\"\n}\n"
    );
    assert!(add.question().contains("compmd.config.json names it"));
    assert!(add.question().contains("which sees their addresses"));
    assert_eq!(
        add.title(),
        "Add npm for `@comp-markdown` to compmd.config.json"
    );
    assert_eq!(
        add.written(),
        format!(
            "Added npm for `@comp-markdown` to {}",
            root.join(CONFIG_FILE).display()
        )
    );
}

#[test]
fn registries_already_named_get_one_more_and_their_host_fetches_it() {
    let config = "{ \"registries\": { \"@kit\": \"https://npm.kit.example/\" } }";
    let root = project("named", &[("compmd.config.json", config)]);
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!(add.fetch, Fetch::Host);
    assert_eq!(
        written(&add, &root, CONFIG_FILE),
        "{ \"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\", \"@kit\": \"https://npm.kit.example/\" } }"
    );
    assert!(
        add.question()
            .contains("your site's host then fetches them")
    );
}

#[test]
fn a_configuration_in_package_json_is_written_there_and_vite_proxies() {
    let manifest = "{\n  \"name\": \"site\",\n  \"devDependencies\": { \"@compmd/vite\": \"^0.11.0\" },\n  \"compmd\": {}\n}\n";
    let root = project("manifest", &[("package.json", manifest)]);
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!((add.file, add.fetch), ("package.json", Fetch::Host));
    assert!(
        written(&add, &root, "package.json").contains(
            "\"compmd\": {\n  \"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\" }\n}"
        )
    );
}

#[test]
fn what_the_configuration_says_of_fetch_stays() {
    let root = project(
        "stated",
        &[("compmd.config.json", "{\"fetch\": \"direct\"}")],
    );
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!(add.fetch, Fetch::Direct);
    assert_eq!(
        written(&add, &root, CONFIG_FILE),
        "{\"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\" },\"fetch\": \"direct\"}"
    );
    let root = project("host", &[("compmd.config.json", "{\"fetch\": \"host\"}")]);
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!(add.fetch, Fetch::Host);
}

#[test]
fn without_a_configuration_or_with_an_empty_one_one_is_written() {
    let manifest = r#"{"dependencies": {"@compmd/vite": "^0.11.0"}}"#;
    let root = project("created", &[("package.json", manifest)]);
    let add = AddRegistry::of(&root, NPM).expect("a change");
    assert_eq!((add.file, add.fetch), (CONFIG_FILE, Fetch::Host));
    assert_eq!(
        written(&add, &root, CONFIG_FILE),
        "{\n  \"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\" }\n}\n"
    );
    let empty = project("empty", &[("compmd.config.json", "")]);
    let add = AddRegistry::of(&empty, NPM).expect("a change");
    assert_eq!(add.fetch, Fetch::Direct, "no proxy");
    assert_eq!(
        written(&add, &empty, CONFIG_FILE),
        "{\n  \"registries\": { \"@comp-markdown\": \"https://registry.npmjs.org/\" },\n  \"fetch\": \"direct\"\n}\n"
    );
}

#[test]
fn a_configuration_that_isnt_an_object_has_no_change() {
    let root = project("broken", &[("compmd.config.json", "[]")]);
    assert!(AddRegistry::of(&root, NPM).is_none());
}

#[test]
fn a_file_that_cant_be_written_says_why() {
    let root = project("unwritable", &[]);
    let add = AddRegistry::of(&root.join("gone"), NPM).expect("a change");
    assert!(add.write().is_err());
}
