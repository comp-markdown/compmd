//! How a resolution goes round with its host: libraries shared between packs, packs given up on at any step,
//! answers it doesn't wait for, and the JSON the steps and answers travel as.

use super::*;

#[test]
fn a_library_resolves_to_the_version_every_range_matches_and_a_release_is_fetched_once() {
    let library = |range: &str| MissingPack {
        library: true,
        ..import("@kit/d3", range)
    };
    let mut host = Host {
        imports: vec![import("@kit/charts", "1"), import("@kit/maps", "1")],
        ..Host::default()
    }
    .with_releases(&[
        ("@kit/charts", "1.0.0", MERMAID),
        ("@kit/maps", "1.0.0", MERMAID),
        ("@kit/d3", "7.8.0", MERMAID),
        ("@kit/d3", "7.9.0", MERMAID),
        ("@kit/d3", "8.0.0", MERMAID),
    ]);
    host.brings
        .insert("@kit/charts".into(), vec![library("^7")]);
    host.brings
        .insert("@kit/maps".into(), vec![library(">=7.8")]);
    let resolved = host.resolve(npm());
    assert_eq!(
        resolved.releases[&name("@kit/d3")]
            .iter()
            .map(|release| release.version.to_string())
            .collect::<Vec<_>>(),
        ["7.9.0"]
    );
    assert_eq!(
        host.log
            .iter()
            .filter(|line| line.contains("@kit/d3/-/"))
            .count(),
        1,
        "fetched once: {:?}",
        host.log
    );
}

#[test]
fn a_pack_given_up_on_is_a_problem_and_answers_after_change_nothing() {
    let given_up = [Problem {
        pack: name("@kit/mermaid"),
        message: "`@kit/mermaid` didn't come within 30 s".into(),
    }];
    for step in ["keptVersions", "versions", "tarball"] {
        let mut host = mermaid_host();
        host.give_up = vec![(name("@kit/mermaid"), step)];
        let resolved = host.resolve(npm());
        assert_eq!(resolved.problems, given_up, "given up at {step}");
        assert_eq!(resolved.releases, BTreeMap::new(), "given up at {step}");
    }
    let mut pinned = mermaid_host();
    pinned.imports = vec![MissingPack {
        integrity: Some("sha512-other".parse().expect("an integrity")),
        ..import("@kit/mermaid", "1.2.0")
    }];
    pinned.give_up = vec![(name("@kit/mermaid"), "kept")];
    assert_eq!(
        pinned.resolve(npm()).problems,
        given_up,
        "given up while its kept files come"
    );
}

#[test]
fn an_answer_to_no_step_or_of_the_wrong_kind_changes_nothing() {
    let mut resolution = Resolution::new(npm());
    resolution.give(99, Answer::Done);
    let NextSteps::Steps(steps) = resolution.next_steps() else {
        panic!("steps");
    };
    resolution.give(steps[0].id(), Answer::Done);
    assert!(
        matches!(resolution.next_steps(), NextSteps::Steps(steps) if steps.is_empty()),
        "the wrong answer, ignored"
    );
}

/// Whether a resolution of `@kit/mermaid@1` finishes when its host answers each step after the first with
/// `answer`: `false` when it is left with no step to give and nothing resolved.
fn finishes_with(answer: impl Fn(&Step) -> Answer) -> bool {
    let mut resolution = Resolution::new(npm());
    let mut first = true;
    loop {
        let NextSteps::Steps(steps) = resolution.next_steps() else {
            return true;
        };
        if steps.is_empty() {
            return false;
        }
        for step in steps {
            let given = if first {
                Answer::Missing {
                    packs: vec![import("@kit/mermaid", "1")],
                }
            } else {
                answer(&step)
            };
            first = false;
            resolution.give(step.id(), given);
        }
    }
}

#[test]
fn a_fetch_answered_with_the_wrong_kind_waits_for_nothing() {
    let release = VersionInfo {
        version: Version::new(1, 2, 0),
        tarball: format!("{NPM}@kit/mermaid/-/1.2.0.tgz"),
        integrity: Some("sha512-abc".into()),
        unpacked_size: Some(10),
    };
    let host = |tarball: Answer| {
        let release = release.clone();
        move |step: &Step| match step {
            Step::KeptVersions { .. } => Answer::KeptVersions { kept: None },
            Step::Versions { .. } => Answer::Versions {
                versions: vec![release.clone()],
                max_age: 0,
            },
            Step::Kept { .. } => Answer::Kept { files: None },
            Step::Tarball { .. } => tarball.clone(),
            Step::Missing { .. } => Answer::Missing { packs: vec![] },
            _ => Answer::Done,
        }
    };
    let failed = Answer::Failed {
        message: "reset".into(),
    };
    assert!(
        finishes_with(host(failed)),
        "a tarball's failure resolves it"
    );
    assert!(
        !finishes_with(host(Answer::Done)),
        "a tarball answered `done`"
    );
    let versions_answered_done = |step: &Step| match step {
        Step::KeptVersions { .. } => Answer::KeptVersions { kept: None },
        _ => Answer::Done,
    };
    assert!(
        !finishes_with(versions_answered_done),
        "versions answered `done`"
    );
}

#[test]
fn steps_and_answers_are_json_a_host_in_javascript_passes() {
    let step = Step::Tarball {
        id: 3,
        registry: NPM.into(),
        version: VersionInfo {
            version: Version::new(1, 0, 0),
            tarball: "https://registry.npmjs.org/x.tgz".into(),
            integrity: None,
            unpacked_size: Some(10),
        },
        max_bytes: 10,
    };
    assert_eq!(
        serde_json::to_value(&step).expect("JSON"),
        json!({ "kind": "tarball", "id": 3, "registry": NPM, "version": { "version": "1.0.0", "tarball": "https://registry.npmjs.org/x.tgz", "unpackedSize": 10 }, "maxBytes": 10 })
    );
    let answer: Answer = serde_json::from_value(
        json!({ "kind": "versions", "versions": [{ "version": "1.0.0", "tarball": "x.tgz" }], "maxAge": 60 }),
    )
    .expect("an answer");
    assert_eq!(
        answer,
        Answer::Versions {
            versions: vec![VersionInfo {
                version: Version::new(1, 0, 0),
                tarball: "x.tgz".into(),
                integrity: None,
                unpacked_size: None,
            }],
            max_age: 60
        }
    );
    let missing: Answer = serde_json::from_value(json!({ "kind": "missing", "packs": [{ "pack": "@kit/d3", "range": "^7", "library": true }] })).expect("an answer");
    assert_eq!(
        missing,
        Answer::Missing {
            packs: vec![MissingPack {
                library: true,
                ..import("@kit/d3", "^7")
            }]
        }
    );
}
