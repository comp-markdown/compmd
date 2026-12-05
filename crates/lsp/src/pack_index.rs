//! The packs a pack index lists, as known packs ([the language server], decision 7; [the pack index], decision 7): the
//! components of each listed pack's newest version, from its entry (the registry companion, section 6.4), which
//! completion, auto-import and quick fixes offer for a name nothing gives a document. The index only suggests: what
//! a document imports is fetched from its registry as any pack is.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md
//! [the pack index]: https://github.com/comp-markdown/compmd/blob/main/docs/pack-index.md

mod cache;
mod client;

pub(crate) use cache::IndexCache;
pub(crate) use client::IndexClient;

use std::time::Duration;

use compmd::tree::Signature;
use compmd_host::pack::ReleaseId;
use serde::Deserialize;
use serde_json::Value;

use crate::pack_components::{PackComponent, from_of};

/// CompMD's pack index, its root: the `compmd.packs.index` setting's default.
pub(crate) const INDEX: &str = "https://index.compmd.dev/v1/";

/// How long `packs.json` is used as read, before it is read again.
pub(crate) const FRESH: Duration = Duration::from_hours(1);

/// `packs.json`, as far as the server reads it (section 6.3).
#[derive(Deserialize)]
struct Lists {
    packs: Vec<ListedPack>,
}

/// A listed pack: its name, whether it is built in, and its versions, newest first.
#[derive(Deserialize)]
struct ListedPack {
    name: String,
    #[serde(default, rename = "builtIn")]
    built_in: bool,
    versions: Vec<String>,
}

/// An entry, as far as the server reads it (section 6.4).
#[derive(Deserialize)]
struct Entry {
    description: Option<String>,
    components: Vec<EntryComponent>,
}

/// A component an entry describes: its name and its signature, as the parse tree writes it.
#[derive(Deserialize)]
struct EntryComponent {
    name: String,
    signature: Value,
}

/// What the index at `root` gives: the components it lists, and why some of it couldn't be read, for the log.
#[derive(Debug, Default)]
pub(crate) struct IndexContents {
    pub(crate) components: Vec<PackComponent>,
    pub(crate) unread: Vec<String>,
}

/// The file at `path` under `root`: kept when it is, `fresh` enough or there is no `client`; read otherwise, and
/// kept; the kept one, however old, when it can't be read. Gives why it couldn't, too.
fn file(
    (root, path): (&str, &str),
    fresh: Duration,
    client: Option<&IndexClient>,
    cache: &IndexCache,
) -> (Option<String>, Option<String>) {
    let kept = cache.get(path);
    let (Some(client), false) = (client, kept.as_ref().is_some_and(|kept| kept.age < fresh)) else {
        return (kept.map(|kept| kept.text), None);
    };
    match client.text(&format!("{root}{path}")) {
        Ok(text) => {
            cache.put(path, &text);
            (Some(text), None)
        }
        Err(why) => (kept.map(|kept| kept.text), Some(why)),
    }
}

/// The components the index at `root` lists: each listed pack's newest version's, from its entry; not the built-ins',
/// which the processor has. Read with `client`, or from `cache` alone without one (the `compmd.packs.network`
/// setting off): `packs.json` when it is older than [`FRESH`], an entry once.
pub(crate) fn indexed(
    root: &str,
    client: Option<&IndexClient>,
    cache: &IndexCache,
) -> IndexContents {
    let mut indexed = IndexContents::default();
    let (lists, why) = file((root, "packs.json"), FRESH, client, cache);
    indexed.unread.extend(why);
    let Some(lists) = lists.and_then(|text| serde_json::from_str::<Lists>(&text).ok()) else {
        return indexed;
    };
    for listed in lists.packs.iter().filter(|listed| !listed.built_in) {
        let Some(release) = listed.versions.first().and_then(|version| {
            format!("{}@{version}", listed.name)
                .parse::<ReleaseId>()
                .ok()
        }) else {
            continue;
        };
        let path = format!("packs/{}/{}.json", listed.name, release.version);
        // An entry never changes: once kept, it is never read again.
        let (entry, why) = file((root, &path), Duration::MAX, client, cache);
        indexed.unread.extend(why);
        let Some(entry) = entry.and_then(|text| serde_json::from_str::<Entry>(&text).ok()) else {
            continue;
        };
        let from = from_of(&release);
        indexed
            .components
            .extend(entry.components.into_iter().map(|component| PackComponent {
                name: component.name,
                from: from.clone(),
                description: entry.description.clone(),
                signature: Signature::from_json(&component.signature),
            }));
    }
    indexed
}

#[cfg(test)]
mod tests;
