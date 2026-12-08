use compmd::Processor;
use compmd::processor::Expanded;
use lsp_types::{Position, Range, TextEdit};

use super::formatting;
use crate::features::testing::{asking, processed};

/// The edits that format `text`, or the lines of `range`.
fn edits(text: &str, range: Option<Range>) -> Vec<TextEdit> {
    edits_of(text, &processed(text), range)
}

/// The edits that format `text`, processed as `processor`, or the lines of `range`.
fn edits_of(text: &str, processor: &Processor<Expanded>, range: Option<Range>) -> Vec<TextEdit> {
    asking(text, processor, &[], |asked| formatting(range, asked))
}

/// `text` with `edits` made, their positions in UTF-16 as the tests' client counts them.
fn applied(text: &str, edits: &[TextEdit]) -> String {
    let chars: Vec<char> = text.chars().collect();
    let offset = |position: Position| crate::encoding::Encoding::Utf16.offset(text, position);
    let mut edits = edits.to_vec();
    edits.sort_by_key(|edit| std::cmp::Reverse(offset(edit.range.start)));
    let mut chars = chars;
    for edit in edits {
        let (start, end) = (offset(edit.range.start), offset(edit.range.end));
        chars.splice(start..end, edit.new_text.chars());
    }
    chars.into_iter().collect()
}

/// `text` formatted whole.
fn formatted(text: &str) -> String {
    applied(text, &edits(text, None))
}

const CARD: &str = "```compmd component=card\nparams:\n  title: string = \"\"\n  tone: info | warn = info\nslots: [default, footer]\n---\n{{md.slot}}\n```\n\n";

#[test]
fn the_document_has_its_tables_aligned_or_those_its_range_meets() {
    let text = "| a | bb |\n|-|-|\n\nText.\n\n| c |\n|-|\n";
    let all = edits(text, None);
    assert_eq!(
        all.iter()
            .map(|edit| edit.range.start.line)
            .collect::<Vec<_>>(),
        [0, 0, 1, 5, 6],
        "only the lines that change"
    );
    let lines = |first, last| Some(Range::new(Position::new(first, 0), Position::new(last, 0)));
    assert_eq!(edits(text, lines(5, 5)).len(), 2);
    assert_eq!(edits(text, lines(2, 4)), []);
    assert_eq!(edits(text, lines(1, 6)).len(), all.len());
    assert_eq!(edits("No table.\n", None), []);
}

#[test]
fn a_component_line_has_one_space_where_the_syntax_takes_one() {
    assert_eq!(
        formatted(&format!(
            "{CARD}:::   card   {{  title=\"A\"   tone=warn }}\nText.\n\n::   #footer\nFoot.\n:::   /card\n"
        )),
        format!(
            "{CARD}::: card {{title=\"A\" tone=warn}}\nText.\n\n:: #footer\nFoot.\n::: /card\n"
        )
    );
    assert_eq!(
        formatted(&format!("{CARD}::  card[Some text]   {{title=\"A\"}}   \n")),
        format!("{CARD}:: card[Some text] {{title=\"A\"}}\n")
    );
}

#[test]
fn values_are_left_as_written() {
    let text =
        format!("{CARD}::: card {{title=\"A   b\" tone=(1  +  2) data=[1,  2]}}\n::: /card\n");
    assert_eq!(formatted(&text), text);
}

#[test]
fn continuation_lines_take_their_openers_indentation() {
    assert_eq!(
        formatted(&format!(
            "{CARD}  ::: card\n  :::   +   title=\"A\"    tone=warn\n::: /card\n"
        )),
        format!("{CARD}::: card\n::: + title=\"A\" tone=warn\n::: /card\n")
    );
}

#[test]
fn a_list_items_indentation_is_kept() {
    let text = format!("{CARD}- Item\n\n  :::  card {{title=\"A\"}}\n  Text.\n  :::  /card\n");
    assert_eq!(
        formatted(&text),
        format!("{CARD}- Item\n\n  ::: card {{title=\"A\"}}\n  Text.\n  ::: /card\n")
    );
}

#[test]
fn an_inline_components_params_have_no_space_inside_their_braces() {
    let badge = "```compmd component=badge\nparams:\n  tone: string = \"\"\n  count: number = 0\n---\n{{md.fallback}}\n```\n\n";
    assert_eq!(
        formatted(&format!(
            "{badge}Mail :badge[new]{{  tone=info   count=2 }} today.\n"
        )),
        format!("{badge}Mail :badge[new]{{tone=info count=2}} today.\n")
    );
}

#[test]
fn a_definitions_info_string_has_its_words_one_space_apart() {
    assert_eq!(
        formatted("```compmd   component=card    {  padding=s }\n---\nx\n```\n"),
        "```compmd component=card {padding=s}\n---\nx\n```\n"
    );
}

#[test]
fn a_blank_line_between_a_component_line_and_text_and_no_other() {
    assert_eq!(
        formatted(&format!(
            "{CARD}Text.\n::: card\nInside.\n::: /card\nAfter.\n"
        )),
        format!("{CARD}Text.\n\n::: card\nInside.\n::: /card\n\nAfter.\n")
    );
    let spaced =
        format!("{CARD}::: card\n\n\n::: card\nInside.\n::: /card\n::: /card\n\n\n\nAfter.\n");
    assert_eq!(
        formatted(&spaced),
        spaced,
        "spacing between components is the writer's"
    );
}

#[test]
fn markdowns_own_text_and_whitespace_stay_as_written() {
    let text = "# Notes  \n\nA line with a hard break  \nand   spaces.\n\n- item\n";
    assert_eq!(edits(text, None), []);
}

#[test]
fn a_range_formats_only_the_lines_it_meets() {
    let text = format!("{CARD}:::  card\n:::  /card\n\n:::  card\n:::  /card\n");
    let first = u32::try_from(CARD.matches('\n').count()).expect("lines");
    let range = Range::new(Position::new(first, 0), Position::new(first + 1, 0));
    assert_eq!(
        applied(&text, &edits(&text, Some(range))),
        format!("{CARD}::: card\n::: /card\n\n:::  card\n:::  /card\n")
    );
}

#[test]
fn an_opener_with_text_after_its_name_is_left_alone_with_its_closer() {
    for text in [
        format!("{CARD}::  card[x]  more\n"),
        format!("{CARD}:::  card  more\n:::  /card\n"),
        format!("{CARD}:::  card {{title=A}}  more\n:::  /card\n"),
        format!("{CARD}::  card[x] {{title=A}}  more\n"),
    ] {
        assert_eq!(formatted(&text), text, "F016 or F011, written as it is");
    }
}

#[test]
fn a_line_recovery_made_is_left_alone() {
    let text = format!("{CARD}:::  card {{title=\"A\"\n::: /card\n");
    let after = formatted(&text);
    assert!(after.contains(":::  card {title=\"A\"\n"), "{after}");
}

/// A document with each kind of place the formatter touches, each written loosely: frontmatter, a code renderer's
/// definition, plain text, a box opened right after a paragraph and followed by one, a table, and a block the
/// renderer renders.
const LOOSE: &str = "---\ntitle: Harbour notes\n---\n\n```compmd   component=shout\nrenders: shout\n---\n**{{code}}**\n```\n\nThe ferry leaves at nine.\n:::  box   {padding=m}\nBring a coat.\n:::   /box\nThe boat is blue.\n\n| a | bb |\n|-|-|\n| ccc | d |\n\n```shout\nall aboard\n```\n";

#[test]
fn formatting_twice_changes_nothing_the_second_time_and_keeps_the_documents_meaning() {
    let before = processed(LOOSE);
    let once = applied(LOOSE, &edits_of(LOOSE, &before, None));
    let after = processed(&once);
    assert_eq!(
        once,
        "---\ntitle: Harbour notes\n---\n\n```compmd component=shout\nrenders: shout\n---\n**{{code}}**\n```\n\nThe ferry leaves at nine.\n\n::: box {padding=m}\nBring a coat.\n::: /box\n\nThe boat is blue.\n\n| a   | bb  |\n| --- | --- |\n| ccc | d   |\n\n```shout\nall aboard\n```\n"
    );
    assert_eq!(
        applied(&once, &edits_of(&once, &after, None)),
        once,
        "idempotent"
    );
    assert_eq!(meaning(&after), meaning(&before), "the same meaning");
}

/// What `processor` gave, places aside: its expanded tree and its diagnostics' codes, W108 left out, which the
/// formatter fixes.
fn meaning(processor: &Processor<Expanded>) -> (serde_json::Value, Vec<String>) {
    fn without_places(value: &mut serde_json::Value) {
        match value {
            serde_json::Value::Object(object) => {
                object.retain(|key, _| {
                    !matches!(key.as_str(), "position" | "origin" | "closePosition")
                });
                object.values_mut().for_each(without_places);
            }
            serde_json::Value::Array(items) => items.iter_mut().for_each(without_places),
            _ => {}
        }
    }
    let mut tree = serde_json::to_value(processor.expanded()).expect("JSON");
    without_places(&mut tree);
    let codes = processor
        .diagnostics()
        .iter()
        .map(|diagnostic| diagnostic.code.as_str().to_owned())
        .filter(|code| code != "W108")
        .collect();
    (tree, codes)
}
