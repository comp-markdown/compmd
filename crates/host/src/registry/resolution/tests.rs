//! The resolution driven by a host in memory: a registry's metadata and tarballs, a cache, and a stand-in for the
//! processor's `sources`, as `@compmd/registry`'s `resolve.test.ts` drives the TypeScript resolver.

use std::collections::{BTreeMap, BTreeSet};

use serde_json::json;

use super::*;
use crate::registry::integrity::integrity_of;
use crate::registry::step::KeptVersions;
use crate::registry::tar::tests::tarball;
use crate::registry::{DEFAULT_MAX_PACK_SIZE, answered_versions, metadata_url, off_origin};

mod fixtures;
mod policy;
mod registry;
mod rounds;

const NPM: &str = "https://registry.npmjs.org/";

fn name(text: &str) -> PackName {
    text.parse().expect("a pack's name")
}

fn import(pack: &str, range: &str) -> MissingPack {
    MissingPack {
        pack: name(pack),
        range: range.into(),
        integrity: None,
        library: false,
    }
}

/// A release in the registry: its pack, its version, and its files by path.
type ReleaseFiles<'a> = (&'a str, &'a str, &'a [(&'a str, &'a [u8])]);

/// What an npm registry answers a request with: its status and body, or no answer, with why.
type RegistryAnswer = Result<(u16, String), String>;

/// A host whose registry speaks npm's protocol, as a Rust host's does: what the request imports, the registry's
/// metadata and tarballs, the cache, and what it did.
#[derive(Default)]
struct Host {
    imports: Vec<MissingPack>,
    /// What a pack's release brings in turn, once added: its library packs.
    brings: BTreeMap<String, Vec<MissingPack>>,
    /// The registry's answers to metadata requests, by URL.
    metadata: BTreeMap<String, RegistryAnswer>,
    tarballs: BTreeMap<String, Answer>,
    kept_versions: BTreeMap<String, KeptVersions>,
    kept_files: BTreeMap<String, Files>,
    have: BTreeSet<PackName>,
    refused: BTreeSet<PackName>,
    /// Each fetch and keep, in order.
    log: Vec<String>,
    /// Packs to give up on, each at the first step of the kind named, as its JSON names it (`"keptVersions"`).
    give_up: Vec<(PackName, &'static str)>,
}

impl Host {
    /// A registry with each of `releases`: a pack, its version, its files, and the metadata to change.
    fn with_releases(mut self, releases: &[ReleaseFiles<'_>]) -> Self {
        let mut by_pack: BTreeMap<String, serde_json::Map<String, serde_json::Value>> =
            BTreeMap::new();
        for (pack, version, files) in releases {
            let bytes = tarball(files);
            let url = format!("{NPM}{pack}/-/{version}.tgz");
            let size: usize = files.iter().map(|(_, data)| data.len()).sum();
            by_pack.entry((*pack).to_owned()).or_default().insert(
                (*version).to_owned(),
                json!({ "dist": { "tarball": url, "integrity": integrity_of(&bytes), "unpackedSize": size } }),
            );
            self.tarballs.insert(url, Answer::Tarball { bytes });
        }
        for (pack, versions) in by_pack {
            let body = json!({ "name": pack, "versions": versions }).to_string();
            self.metadata
                .insert(metadata_url(NPM, &name(&pack)), Ok((200, body)));
        }
        self
    }

    /// The metadata of `pack` as `edit` changes it.
    fn edit_metadata(&mut self, pack: &str, edit: impl FnOnce(&mut serde_json::Value)) {
        let url = metadata_url(NPM, &name(pack));
        let Some(Ok((_, body))) = self.metadata.get_mut(&url) else {
            panic!("no metadata for {pack}");
        };
        let mut value: serde_json::Value = serde_json::from_str(body).expect("JSON");
        edit(&mut value);
        *body = value.to_string();
    }

    fn perform(&mut self, step: &Step, resolution: &mut Resolution) -> Answer {
        let json = serde_json::to_value(step).expect("JSON");
        let kind = json["kind"].as_str().unwrap_or_default();
        if let Some(late) = self.give_up.iter().position(|(_, at)| *at == kind) {
            let (pack, _) = self.give_up.remove(late);
            resolution.give_up(&pack, Duration::from_secs(30));
        }
        match step {
            Step::Missing {
                releases, refused, ..
            } => {
                self.have
                    .extend(releases.iter().map(|(pack, _)| pack.clone()));
                self.refused.extend(refused.keys().cloned());
                let brought = self
                    .have
                    .iter()
                    .filter_map(|pack| self.brings.get(pack.as_str()))
                    .flatten()
                    .cloned();
                let packs = self
                    .imports
                    .iter()
                    .cloned()
                    .chain(brought)
                    .filter(|needed| {
                        !self.have.contains(&needed.pack) && !self.refused.contains(&needed.pack)
                    })
                    .collect();
                Answer::Missing { packs }
            }
            Step::KeptVersions { registry, pack, .. } => Answer::KeptVersions {
                kept: self
                    .kept_versions
                    .get(&format!("{registry}{pack}"))
                    .cloned(),
            },
            Step::Versions { registry, pack, .. } => {
                let url = metadata_url(registry, pack);
                self.log.push(format!("versions {url}"));
                let served = self
                    .metadata
                    .get(&url)
                    .cloned()
                    .unwrap_or(Ok((404, String::new())));
                let answered = served.and_then(|(status, body)| {
                    let max_age = if status == 200 { 300 } else { 0 };
                    answered_versions(registry, pack, status, &body)
                        .map(|versions| (versions, max_age))
                });
                match answered {
                    Ok((versions, max_age)) => Answer::Versions { versions, max_age },
                    Err(message) => Answer::Failed { message },
                }
            }
            Step::KeepVersions {
                pack,
                versions,
                max_age,
                ..
            } => {
                self.log
                    .push(format!("keep versions {pack} {} {max_age}", versions.len()));
                Answer::Done
            }
            Step::Kept { release, .. } => Answer::Kept {
                files: self.kept_files.get(&release.key()).cloned(),
            },
            Step::Tarball {
                registry,
                version,
                max_bytes,
                ..
            } => {
                assert_eq!(*max_bytes, DEFAULT_MAX_PACK_SIZE);
                let url = &version.tarball;
                if let Some(message) = off_origin(url, registry) {
                    return Answer::Failed { message };
                }
                self.log.push(format!("tarball {url}"));
                self.tarballs.get(url).cloned().unwrap_or(Answer::Failed {
                    message: format!("{url} answered 404"),
                })
            }
            Step::Keep { verified, .. } => {
                let release = verified.release();
                self.log
                    .push(format!("keep {}@{}", release.pack, release.version));
                Answer::Done
            }
        }
    }

    /// Resolves with `options`, as a host drives it.
    fn resolve(&mut self, options: Options) -> ResolvedPacks {
        let mut resolution = Resolution::new(options);
        loop {
            match resolution.next_steps() {
                NextSteps::Steps(steps) => {
                    assert!(!steps.is_empty(), "a resolution that isn't done has steps");
                    for step in steps {
                        let answer = self.perform(&step, &mut resolution);
                        resolution.give(step.id(), answer);
                    }
                }
                NextSteps::Done(resolved) => return resolved,
            }
        }
    }
}

fn npm() -> Options {
    Options::new(BTreeMap::from([("*".to_owned(), NPM.to_owned())]))
}

/// A host importing `@kit/mermaid@1` from a registry with its release 1.2.0.
fn mermaid_host() -> Host {
    Host {
        imports: vec![import("@kit/mermaid", "1")],
        ..Host::default()
    }
    .with_releases(&[("@kit/mermaid", "1.2.0", MERMAID)])
}

/// A pack with a document and a built module, and an icon.
const MERMAID: &[(&str, &[u8])] = &[
    (
        "package.json",
        br#"{"name": "@kit/mermaid", "version": "1.2.0"}"#,
    ),
    ("index.comp.md", b"# Mermaid"),
    ("dist/mermaid.js", b"export default 1;"),
    ("icons/logo.png", &[0x89, 0x50, 0xff, 0x00]),
];
