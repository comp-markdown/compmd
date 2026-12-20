//! The guides for AI agents: `spec/llms.txt`, the short index, carries a copy of the ten rules for an agent that never
//! follows its link to `spec/llms-full.txt`, the full guide. The copy is the full guide's, word for word.

use std::fs;
use std::path::Path;

fn read(file: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .join(file);
    fs::read_to_string(&path).unwrap_or_else(|error| panic!("{file}: {error}"))
}

/// The lines of `text`'s `## The ten rules` section, up to its next heading.
fn ten_rules(text: &str) -> Vec<&str> {
    text.lines()
        .skip_while(|line| *line != "## The ten rules")
        .skip(1)
        .take_while(|line| !line.starts_with("## "))
        .filter(|line| !line.trim().is_empty())
        .collect()
}

#[test]
fn the_index_has_the_full_guides_ten_rules_word_for_word() {
    let full = read("spec/llms-full.txt");
    let rules = ten_rules(&full);
    assert_eq!(
        rules.len(),
        10,
        "llms-full.txt has its ten rules under `## The ten rules`"
    );
    assert_eq!(
        ten_rules(&read("spec/llms.txt")),
        rules,
        "llms.txt's ten rules are llms-full.txt's"
    );
}

#[test]
fn the_ten_rules_end_at_the_next_heading() {
    let text = "## The ten rules\n\n1. One.\n\n2. Two.\n\n## Docs\n\n- a link\n";
    assert_eq!(ten_rules(text), ["1. One.", "2. Two."]);
}
