//! W134 for a `file` param naming no file of the root folder, when the host has the folder's files.

use crate::host::Files;
use crate::resolve::Ambient;
use crate::testing::{codes_at, parsed};

/// A host component `chart` whose `src` is a file.
const CHART: &str = "```jsx component=chart runtime=react@19\nexport default () => null;\n```\n\n```compmd component=chart signature\nparams:\n  src: file\n```\n\n";

/// A root folder whose one file is `tides.csv`, which the host has whole.
struct Folder;

impl Files for Folder {
    fn file(&self, path: &str) -> Option<String> {
        (path == "tides.csv").then(|| "a\n1\n".to_string())
    }

    fn has_file(&self, path: &str) -> Option<bool> {
        Some(path == "tides.csv")
    }
}

#[test]
fn a_file_param_written_in_a_pack_names_the_packs_file_and_isnt_checked() {
    let index = format!(
        "---\nmd:\n  export:\n    names: [tides]\n---\n\n{CHART}```compmd component=tides\n---\n:: chart[Tides] {{src=./tides-2026.csv}}\n```\n"
    );
    let packs: std::collections::HashMap<String, Vec<crate::host::LoadedRelease>> =
        serde_json::from_value(serde_json::json!({ "@acme/kit": [{
            "version": "1.0.0",
            "files": {
                "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
                "index.comp.md": index,
            },
        }] }))
        .expect("packs");
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: [tides]\n---\n\n:: tides[Tides]\n";
    let processor = parsed(text)
        .resolve(Folder, packs, &Ambient::default())
        .validate(&[]);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
}

#[test]
fn a_file_param_naming_no_file_of_the_folder_is_w134() {
    let uses = ":: chart[Tides] {src=./tides.csv?v=2}\n\n:: chart[Ports] {src=./ports.csv#top}\n\n:: chart[Beyond] {src=../../../outside.csv}\n";
    let processor = parsed(&format!("{CHART}{uses}"))
        .resolve(Folder, (), &Ambient::default())
        .validate(&[]);
    assert_eq!(
        codes_at(&processor),
        ["W134 12:22"],
        "a query or a fragment isn't the file's; a path out of the folder names none of its files"
    );
}
