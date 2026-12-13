//! What a host provides. The processor does no I/O: it reads the document's files, the packs, remote and `host:` data
//! and the time zones through these traits, each on its own, so a stage takes only the ones it uses and a host can
//! reuse an implementation, such as a pack store or a time zone database, in another host. `()` implements each as
//! "none", and maps implement the data traits for what a host holds in memory: `HashMap<String, String>` for files,
//! `HashMap<String, Vec<LoadedRelease>>` for packs, `HashMap<String, RemoteResponse>` for remote data by URL and
//! `HashMap<String, Json>` for host data by source. A host's object types ([`ObjectTypes`]) and its objects
//! ([`Objects`]) are its graph of linked records (spec §8.6).
//!
//! ```
//! use compmd::host::{Packs, Release};
//! use compmd::pack::{PackName, Place};
//! use semver::Version;
//!
//! /// One pack, `@acme/kit@1.0.0`, with its manifest alone.
//! struct Kit;
//!
//! impl Packs for Kit {
//!     fn releases(&self, pack: &PackName) -> Vec<Release> {
//!         let kit = Release::new(Version::new(1, 0, 0));
//!         if *pack == "@acme/kit" { vec![kit] } else { Vec::new() }
//!     }
//!
//!     fn pack_file(&self, place: &Place) -> Option<String> {
//!         let found = place.to_string() == "@acme/kit@1.0.0/package.json";
//!         found.then(|| r#"{"name": "@acme/kit", "version": "1.0.0"}"#.to_string())
//!     }
//! }
//! ```

mod declaration_error;
mod field_type;
mod object_types;
mod objects;

pub use declaration_error::DeclarationError;
pub use field_type::{FieldType, WrittenType};
pub use object_types::{Field, FieldDeclaration, ObjectType, ObjectTypes, TypeDeclaration};
pub use objects::{Objects, ReadError};

use compmd_pack::{Integrity, PackName, Place, ReleaseId};
use semver::Version;
use serde::{Deserialize, Serialize};
use serde_json::Value as Json;
use std::collections::{HashMap, HashSet};
use std::hash::BuildHasher;
use std::rc::Rc;

/// The files of the document's root folder.
pub trait Files {
    /// The file at `path` under the document's root folder, which relative paths can't leave (spec §8.6), or `None`
    /// when there is none. `path` is `/`-separated.
    fn file(&self, path: &str) -> Option<String>;

    /// Whether the root folder has a file at `path`, of any kind, a binary one too: `Some(false)` makes a `file`
    /// param that names it W134 (spec §7.3). `None`, the default, when the host doesn't have all the folder's files,
    /// as a page that hands over only some; the processor then reports nothing.
    fn has_file(&self, _path: &str) -> Option<bool> {
        None
    }
}

/// The packs a document can import (spec §6.4): npm packages with a `package.json` and a CompMD document.
pub trait Packs {
    /// Every release of `pack`, in any order.
    fn releases(&self, pack: &PackName) -> Vec<Release>;

    /// The file at `place`, in a release of a pack: `package.json`, the pack's document, or a file it imports.
    fn pack_file(&self, place: &Place) -> Option<String>;

    /// Whether the host is still getting `pack` (spec §6.4): an import of it that no release matches is pending, not
    /// F026, and its names' uses render their fallbacks marked as pending. None is, by default.
    fn pending(&self, _pack: &PackName) -> bool {
        false
    }

    /// The releases it holds that an editor may suggest to a document that doesn't import them yet, each with its
    /// description; none by default, so a host that doesn't suggest (a site) implements nothing.
    fn known(&self) -> Vec<KnownPack> {
        Vec::new()
    }
}

/// A release a pack source holds and offers, as [`Packs::known`] lists it.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct KnownPack {
    /// The release, `@acme/kit@1.4.2`.
    pub release: ReleaseId,
    /// Its `package.json`'s `description`, when it has one.
    pub description: Option<String>,
}

impl KnownPack {
    /// `release`, described as `manifest`, its `package.json`'s text, says.
    #[must_use]
    pub fn described(release: ReleaseId, manifest: Option<&str>) -> Self {
        let description = manifest
            .and_then(|text| serde_json::from_str::<Json>(text).ok())
            .and_then(|manifest| manifest.get("description")?.as_str().map(str::to_owned));
        Self {
            release,
            description,
        }
    }
}

/// Remote data (the `remote data` feature, spec §8.6).
pub trait Fetch {
    /// What the host fetched for `url`, or `None` when it couldn't. Only `https:` URLs of origins the host allows
    /// reach this; the host fetches without credentials, and decides how long a copy is kept (`cache`).
    fn fetch(&self, url: &str) -> Option<RemoteResponse>;

    /// Whether the host is still getting `url` (spec §8.6): when it can't give it yet, the import loads its
    /// `fallback` or `null`, without F026. None is, by default.
    fn pending(&self, _url: &str) -> bool {
        false
    }
}

/// Data a host provides (spec §8.6).
pub trait Data {
    /// The data `source` names, as JSON, or `None` when the host doesn't provide it. `source` is what follows
    /// `host:` in a `from`, such as `tasks?status=open`.
    fn data(&self, source: &str) -> Option<Json>;

    /// Whether the host is still getting `source`, as [`Fetch::pending`] for a URL. None is, by default.
    fn pending(&self, _source: &str) -> bool {
        false
    }

    /// The host's objects (spec §8.6), when it gives `host:` sources as objects of the types it declared to the
    /// processor (`Processor::declaring`): a source's data is then `{"$object": "Book", "id": "book-17"}`, or a list
    /// of them, and their fields are read from these when an expression reads them. None by default.
    fn objects(&self) -> Option<Rc<dyn Objects>> {
        None
    }
}

/// The time zones the host knows: the browser's `Intl`, an app's own zone data. The crate carries none.
pub trait Time {
    /// The offset of `zone` from UTC at `at`, in seconds east of UTC, or `None` when the zone is unknown. `zone` is
    /// `md.tz`: an IANA name such as `Europe/Berlin`, or `UTC`; `at` is in seconds since 1970-01-01T00:00:00Z.
    fn offset(&self, zone: &str, at: i64) -> Option<i32>;
}

/// A release of a pack, as a registry lists it.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[non_exhaustive]
pub struct Release {
    /// Its version.
    pub version: Version,
    /// The integrity hash the registry publishes for it (`sha512-…`), which an import's `integrity` must equal.
    #[serde(default)]
    pub integrity: Option<Integrity>,
    /// Why its files can't be used, when the host found they don't match its integrity: an import that resolves to
    /// it is F035 with this reason.
    #[serde(default)]
    pub broken: Option<String>,
}

impl Release {
    /// The release `version`, with no integrity and not broken; set [`integrity`](Self::integrity) when the registry
    /// publishes one.
    #[must_use]
    pub fn new(version: Version) -> Self {
        Self {
            version,
            integrity: None,
            broken: None,
        }
    }

    /// It with the integrity hash the registry publishes, `integrity`.
    #[must_use]
    pub fn with_integrity(self, integrity: Option<Integrity>) -> Self {
        Self { integrity, ..self }
    }
}

impl LoadedRelease {
    /// `release`, with its `files` by path.
    #[must_use]
    pub fn new(release: Release, files: HashMap<String, String>) -> Self {
        Self { release, files }
    }
}

/// A release of a pack with all its files, as an in-memory host holds it: `HashMap<String, Vec<LoadedRelease>>` is a
/// registry of packs by name.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[non_exhaustive]
pub struct LoadedRelease {
    /// The release.
    #[serde(flatten)]
    pub release: Release,
    /// Its files by path: `package.json`, the pack's document, and what it imports.
    pub files: HashMap<String, String>,
}

/// What a render needs that the host hasn't given, for it to get before it processes or loads: each once, in the
/// order they are first written.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct MissingResources {
    /// The `https:` URLs [`Fetch`] will be asked for, their values filled in.
    pub remote: Vec<String>,
    /// The sources [`Data`] will be asked for, without `host:`.
    pub host: Vec<String>,
    /// The `https:` URLs not fetched because their origin isn't one the host allows (F028), their values filled in:
    /// for a host that asks the reader about new origins before it fetches (spec §8.6), then validates again with the
    /// ones allowed.
    pub disallowed: Vec<String>,
    /// The packs imported, by the document or by a pack it loaded, that no release in [`Packs`] matches, for a host
    /// that gets packs from a registry (spec §6.4) to fetch before it resolves again; then the library packs those
    /// packs name in `peerDependencies` that none matches (companion, section 5). Packs the host's policy refuses
    /// aren't listed, nor are imports that name no pack.
    pub packs: Vec<NeededPack>,
}

/// What a render treated as pending (spec §6.4, §8.6): of what it needed, what the host said it was still getting,
/// for a host's UI ("loading 1 pack"). Each once, in the order they are first written.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct PendingResources {
    /// The packs.
    pub packs: Vec<PackName>,
    /// The `https:` URLs, their values filled in.
    pub remote: Vec<String>,
    /// The `host:` sources, without `host:`.
    pub host: Vec<String>,
}

/// What a host keys its cached copy of a data import's source by (spec §8.6): the source's final URL or path, its
/// inputs filled in, so a copy is reused only for the same values.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[non_exhaustive]
pub struct CacheKey {
    /// The import's name, its `as`: `sales` for `md.data.sales`.
    #[serde(rename = "as")]
    pub name: String,
    /// An `https:` URL, a `host:` source with `host:`, or a file's path: in the root folder (`data/sales.csv`) or in
    /// a pack (`@acme/kit@1.4.2/icons.json`).
    pub key: String,
}

/// A pack import, or a library a pack names, that [`Packs`] has no release for.
#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize)]
#[non_exhaustive]
pub struct NeededPack {
    /// The pack, `@acme/kit`.
    pub pack: PackName,
    /// The version or range after the name, as written (`1`, `^1.4.2`, `1.4.2`); `*` when none is. For a library,
    /// the range in `peerDependencies`.
    pub range: String,
    /// The import's `integrity`, when it pins one with an exact version: the release's tarball must have this hash.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub integrity: Option<Integrity>,
    /// Whether it is a library pack a pack names, of which the processor takes the newest release that matches every
    /// range asked for it: a host that fetches one fetches that version when the registry has it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub library: bool,
}

impl NeededPack {
    /// An import of `pack` at `range`, pinning no integrity: what a host asking for a pack names.
    #[must_use]
    pub fn new(pack: PackName, range: impl Into<String>) -> Self {
        Self {
            pack,
            range: range.into(),
            integrity: None,
            library: false,
        }
    }
}

/// The newest of the versions a range takes, as the processor reads an import's: a host that fetches the packs
/// [`MissingResources`] lists picks a version with this, so the processor takes the release it was given. It is `compmd-pack`'s,
/// which hosts that don't link the processor have too.
pub use compmd_pack::newest_matching;

/// What a remote source gave.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
#[non_exhaustive]
pub struct RemoteResponse {
    /// The body, as text.
    pub text: String,
    /// The `Content-Type` header, which decides the format; without one, the URL's extension does.
    pub content_type: Option<String>,
}

impl RemoteResponse {
    /// A body, `text`, with its `Content-Type` header, if it had one.
    #[must_use]
    pub fn new(text: impl Into<String>, content_type: Option<String>) -> Self {
        Self {
            text: text.into(),
            content_type,
        }
    }
}

/// No files.
impl Files for () {
    fn file(&self, _path: &str) -> Option<String> {
        None
    }
}

/// Files held in memory, as a browser hands them over.
impl<S: BuildHasher> Files for HashMap<String, String, S> {
    fn file(&self, path: &str) -> Option<String> {
        self.get(path).cloned()
    }
}

/// No packs.
impl Packs for () {
    fn releases(&self, _pack: &PackName) -> Vec<Release> {
        Vec::new()
    }

    fn pack_file(&self, _place: &Place) -> Option<String> {
        None
    }
}

/// Packs held in memory, by name.
impl<S: BuildHasher> Packs for HashMap<String, Vec<LoadedRelease>, S> {
    fn releases(&self, pack: &PackName) -> Vec<Release> {
        self.get(pack.as_str())
            .into_iter()
            .flatten()
            .map(|loaded| loaded.release.clone())
            .collect()
    }

    fn pack_file(&self, place: &Place) -> Option<String> {
        self.get(place.release.pack.as_str())?
            .iter()
            .find(|loaded| loaded.release.version == place.release.version)?
            .files
            .get(place.path.as_str())
            .cloned()
    }

    /// Every release it holds, by name, then version.
    fn known(&self) -> Vec<KnownPack> {
        let mut known: Vec<KnownPack> = self
            .iter()
            .filter_map(|(name, releases)| Some((name.parse::<PackName>().ok()?, releases)))
            .flat_map(|(pack, releases)| {
                releases.iter().map(move |loaded| {
                    let release = ReleaseId {
                        pack: pack.clone(),
                        version: loaded.release.version.clone(),
                    };
                    KnownPack::described(
                        release,
                        loaded.files.get("package.json").map(String::as_str),
                    )
                })
            })
            .collect();
        known.sort_by(|a, b| {
            (a.release.pack.as_str(), &a.release.version)
                .cmp(&(b.release.pack.as_str(), &b.release.version))
        });
        known
    }
}

/// No remote data: every URL fails, so data imports from URLs load their fallback.
impl Fetch for () {
    fn fetch(&self, _url: &str) -> Option<RemoteResponse> {
        None
    }
}

/// Remote data fetched beforehand, by URL.
impl<S: BuildHasher> Fetch for HashMap<String, RemoteResponse, S> {
    fn fetch(&self, url: &str) -> Option<RemoteResponse> {
        self.get(url).cloned()
    }
}

/// No host data: every `host:` source is missing.
impl Data for () {
    fn data(&self, _source: &str) -> Option<Json> {
        None
    }
}

/// Host data held in memory, by source without `host:`.
impl<S: BuildHasher> Data for HashMap<String, Json, S> {
    fn data(&self, source: &str) -> Option<Json> {
        self.get(source).cloned()
    }
}

/// Files a host shares with the processor and keeps a handle to.
impl<T: Files + ?Sized> Files for Rc<T> {
    fn file(&self, path: &str) -> Option<String> {
        (**self).file(path)
    }

    fn has_file(&self, path: &str) -> Option<bool> {
        (**self).has_file(path)
    }
}

/// Packs a host shares with the processor.
impl<T: Packs + ?Sized> Packs for Rc<T> {
    fn releases(&self, pack: &PackName) -> Vec<Release> {
        (**self).releases(pack)
    }

    fn pack_file(&self, place: &Place) -> Option<String> {
        (**self).pack_file(place)
    }

    fn pending(&self, pack: &PackName) -> bool {
        (**self).pending(pack)
    }

    fn known(&self) -> Vec<KnownPack> {
        (**self).known()
    }
}

/// Remote data a host shares with the processor.
impl<T: Fetch + ?Sized> Fetch for Rc<T> {
    fn fetch(&self, url: &str) -> Option<RemoteResponse> {
        (**self).fetch(url)
    }

    fn pending(&self, url: &str) -> bool {
        (**self).pending(url)
    }
}

/// Host data a host shares with the processor.
impl<T: Data + ?Sized> Data for Rc<T> {
    fn data(&self, source: &str) -> Option<Json> {
        (**self).data(source)
    }

    fn pending(&self, source: &str) -> bool {
        (**self).pending(source)
    }

    fn objects(&self) -> Option<Rc<dyn Objects>> {
        (**self).objects()
    }
}

/// A host's packs, remote data or host data, `held`, with the sources it is still getting, `pending` (spec §6.4,
/// §8.6): pack names, URLs, or `host:` sources without `host:`.
///
/// ```
/// use compmd::host::{Packs, WithPending};
/// use std::collections::HashSet;
///
/// let packs = WithPending { held: (), pending: HashSet::from(["@kit/mermaid".to_string()]) };
/// assert!(packs.pending(&"@kit/mermaid".parse()?));
/// assert!(!packs.pending(&"@kit/charts".parse()?));
/// # Ok::<(), compmd::pack::InvalidInput>(())
/// ```
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct WithPending<T> {
    /// What the host holds.
    pub held: T,
    /// What it is still getting.
    pub pending: HashSet<String>,
}

impl<T: Packs> Packs for WithPending<T> {
    fn releases(&self, pack: &PackName) -> Vec<Release> {
        self.held.releases(pack)
    }

    fn pack_file(&self, place: &Place) -> Option<String> {
        self.held.pack_file(place)
    }

    fn pending(&self, pack: &PackName) -> bool {
        self.pending.contains(pack.as_str())
    }

    fn known(&self) -> Vec<KnownPack> {
        self.held.known()
    }
}

impl<T: Fetch> Fetch for WithPending<T> {
    fn fetch(&self, url: &str) -> Option<RemoteResponse> {
        self.held.fetch(url)
    }

    fn pending(&self, url: &str) -> bool {
        self.pending.contains(url)
    }
}

impl<T: Data> Data for WithPending<T> {
    fn data(&self, source: &str) -> Option<Json> {
        self.held.data(source)
    }

    fn pending(&self, source: &str) -> bool {
        self.pending.contains(source)
    }

    fn objects(&self) -> Option<Rc<dyn Objects>> {
        self.held.objects()
    }
}

/// No time zone data: only `UTC` is known.
impl Time for () {
    fn offset(&self, zone: &str, _at: i64) -> Option<i32> {
        (zone == "UTC").then_some(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn name(text: &str) -> PackName {
        text.parse().expect("a pack's name")
    }

    fn place(text: &str) -> Place {
        text.parse().expect("a place")
    }

    #[test]
    fn the_unit_host_has_nothing_but_utc() {
        assert_eq!(().file("a.comp.md"), None);
        assert_eq!(().releases(&name("@acme/kit")), Vec::new());
        assert_eq!(().pack_file(&place("@acme/kit@1.0.0/a")), None);
        assert_eq!(().fetch("https://a.org/x.json"), None);
        assert_eq!(().data("tasks"), None);
        assert_eq!(().offset("UTC", 0), Some(0));
        assert_eq!(().offset("Europe/Berlin", 0), None);
    }

    #[test]
    fn only_a_host_with_the_whole_folder_says_whether_a_file_is_there() {
        /// A folder of one file, which it knows it holds all of.
        struct Folder;
        impl Files for Folder {
            fn file(&self, _path: &str) -> Option<String> {
                None
            }

            fn has_file(&self, path: &str) -> Option<bool> {
                Some(path == "minutes.pdf")
            }
        }
        let shared = Rc::new(Folder);
        assert_eq!(shared.has_file("minutes.pdf"), Some(true));
        assert_eq!(shared.has_file("budget.xlsx"), Some(false));
        assert_eq!(shared.file("minutes.pdf"), None);
        let handed_over: HashMap<String, String> = HashMap::new();
        assert_eq!(handed_over.has_file("minutes.pdf"), None);
        assert_eq!(().has_file("minutes.pdf"), None);
    }

    #[test]
    fn packs_in_memory_serve_their_releases() {
        let packs: HashMap<String, Vec<LoadedRelease>> = serde_json::from_value(json!({
            "@acme/charts": [
                { "version": "1.4.2", "integrity": "sha512-x", "files": { "package.json": "{}" } },
                { "version": "1.5.0", "files": {} }
            ]
        }))
        .expect("packs");
        let releases = packs.releases(&name("@acme/charts"));
        assert_eq!(releases.len(), 2);
        assert_eq!(
            releases[0].integrity,
            Some("sha512-x".parse().expect("an integrity"))
        );
        assert_eq!(
            packs.pack_file(&place("@acme/charts@1.4.2/package.json")),
            Some("{}".to_string())
        );
        assert_eq!(packs.pack_file(&place("@acme/charts@2.0.0/a")), None);
        assert_eq!(packs.releases(&name("@acme/maps")), Vec::new());
    }

    #[test]
    fn packs_in_memory_are_known_with_their_descriptions_by_name_then_version() {
        let packs: HashMap<String, Vec<LoadedRelease>> = serde_json::from_value(json!({
            "@acme/maps": [{ "version": "2.0.0", "files": { "package.json": "{\"description\": \"Maps.\"}" } }],
            "@acme/charts": [
                { "version": "1.5.0", "files": { "package.json": "not JSON" } },
                { "version": "1.4.2", "files": {} }
            ],
            "not a name": [{ "version": "1.0.0", "files": {} }]
        }))
        .expect("packs");
        let known: Vec<(String, Option<String>)> = packs
            .known()
            .into_iter()
            .map(|known| (known.release.to_string(), known.description))
            .collect();
        assert_eq!(
            known,
            [
                ("@acme/charts@1.4.2".to_string(), None),
                ("@acme/charts@1.5.0".to_string(), None),
                ("@acme/maps@2.0.0".to_string(), Some("Maps.".to_string())),
            ]
        );
        assert_eq!(().known(), Vec::new(), "none by default");
        let pending = WithPending {
            held: Rc::new(packs),
            pending: HashSet::new(),
        };
        assert_eq!(pending.known().len(), 3, "through what holds them");
    }

    #[test]
    fn the_newest_matching_version_is_the_processors_choice() {
        let versions =
            ["1.0.0", "1.2.0", "2.0.0-beta.1"].map(|v| Version::parse(v).expect("a version"));
        assert_eq!(
            newest_matching("*", &versions),
            Some(&versions[1]),
            "not a prerelease"
        );
        assert_eq!(newest_matching("~1.0", &versions), Some(&versions[0]));
        assert_eq!(newest_matching("soon", &versions), None);
        assert_eq!(newest_matching("1", &[]), None);
    }

    #[test]
    fn data_in_memory_is_served_by_url_and_source() {
        let fetched = RemoteResponse {
            text: "{}".to_string(),
            content_type: Some("application/json".to_string()),
        };
        let remote = HashMap::from([("https://a.org/x.json".to_string(), fetched.clone())]);
        assert_eq!(remote.fetch("https://a.org/x.json"), Some(fetched));
        assert_eq!(remote.fetch("https://a.org/y.json"), None);
        let host = HashMap::from([("tasks".to_string(), json!([1]))]);
        assert_eq!(host.data("tasks"), Some(json!([1])));
        assert_eq!(host.data("notes"), None);
    }

    #[test]
    fn a_shared_host_serves_what_it_holds() {
        let files = Rc::new(HashMap::from([("a".to_string(), "A".to_string())]));
        assert_eq!(files.file("a"), Some("A".to_string()));
        let none = Rc::new(());
        assert_eq!(none.releases(&name("@acme/kit")), Vec::new());
        assert_eq!(none.pack_file(&place("@acme/kit@1.0.0/a")), None);
        assert_eq!(none.fetch("https://a.org/x.json"), None);
        assert_eq!(none.data("tasks"), None);
    }

    #[test]
    fn a_host_in_memory_is_getting_nothing_and_has_no_objects_shared_or_not() {
        let remote: Rc<HashMap<String, RemoteResponse>> = Rc::default();
        let data: Rc<HashMap<String, Json>> = Rc::default();
        assert!(!remote.pending("https://a.org/x.json"));
        assert!(!data.pending("tasks"));
        assert!(data.objects().is_none());
        let getting = Rc::new(WithPending {
            held: HashMap::<String, Json>::new(),
            pending: HashSet::from(["tasks".to_string()]),
        });
        assert!(getting.pending("tasks"));
        assert!(getting.objects().is_none());
    }
}
