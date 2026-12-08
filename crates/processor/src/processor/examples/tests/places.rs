//! Where an example's diagnostics are in the processed document.

use super::*;

#[test]
fn an_examples_diagnostics_and_their_fixes_are_where_its_text_is_in_the_document() {
    let processor = expanded(INDENTED, &expand::Options::default());
    assert_eq!(codes_at(&processor), ["F008 4:12", "F014 5:13"]);
    let fix = processor.diagnostics()[0].fix.clone().expect("a fix");
    assert_eq!(
        (
            fix.range.start.line,
            fix.range.start.column,
            fix.text.as_str()
        ),
        (4, 12, "padding")
    );
}

#[test]
fn an_examples_related_places_are_in_the_document_too() {
    let text = "- In a list item:\n\n  ```compmd {render=output}\n  ::: box\n  Tide tables.\n  ::: /grid\n  ```\n";
    let processor = validated(text);
    assert_eq!(codes_at(&processor), ["F003 6:3"]);
    let related = &processor.diagnostics()[0].related[0];
    assert_eq!(
        (related.range.start.line, related.range.start.column),
        (4, 3),
        "opened here"
    );
}

/// An example's lines, after line 10 of the processed document and indented by two.
fn in_a_list_item() -> Place {
    Place::Lines {
        before: 10,
        indent: 2,
        starts: Vec::new(),
    }
}

#[test]
fn a_diagnostic_in_another_file_stays_and_its_related_places_in_the_example_move() {
    let mut elsewhere = Diagnostic::new(Code::F026, Location::new(1, 1), "a pack")
        .with_related(Location::new(2, 3), "imported here");
    elsewhere.file = Some("parts.comp.md".into());
    let moved = in_a_list_item().diagnostic(&elsewhere);
    assert_eq!(
        (moved.range.start, moved.related[0].range.start),
        (Location::new(1, 1), Location::new(12, 5))
    );
}

#[test]
fn a_failure_in_the_components_body_keeps_its_related_places_in_the_document() {
    let mut failing = Diagnostic::new(Code::F025, Location::new(8, 1), "not a list")
        .with_related(Location::new(1, 5), "given here")
        .with_related(Location::new(3, 1), "declared here")
        .with_related(Location::new(4, 1), "imported here");
    failing.file = Some("notes.comp.md".into());
    failing.stage = DiagnosticStage::Evaluate;
    failing.related[1].file = Some("notes.comp.md".into());
    failing.related[2].file = Some("parts.comp.md".into());
    let moved = in_a_list_item()
        .documenting(&failing, "notes.comp.md")
        .expect("reported");
    let related: Vec<_> = moved
        .related
        .iter()
        .map(|related| (related.file.as_deref(), related.range.start))
        .collect();
    assert_eq!(moved.file, None);
    assert_eq!(
        related,
        [
            (None, Location::new(11, 7)),
            (None, Location::new(3, 1)),
            (Some("parts.comp.md"), Location::new(4, 1))
        ]
    );
}
