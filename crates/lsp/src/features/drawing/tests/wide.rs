//! What is wider than the window, laid out to fit it (decision 15): a table's cells wrapped in narrowed columns, as
//! render-markdown.nvim wraps them; a line in a container left to wrap as the editor wraps it.

use super::*;

/// The plan of `text` for `window`, with `primitives` and the settings `value` writes.
fn plan_for(text: &str, window: Window, primitives: Primitives, value: serde_json::Value) -> Plan {
    let viewport = Viewport {
        range: Range::new(Position::new(0, 0), Position::new(u32::MAX, 0)),
        window: Some(window),
        inlay_hints: false,
    };
    let planning = Planning {
        primitives,
        render: render(value),
        ..Planning::default()
    };
    plan_in(text, viewport, &planning)
}

/// A window of `width` that wraps.
const fn wrapping(width: usize) -> Window {
    Window { width, wrap: true }
}

/// Every primitive but `prefix`, as Neovim draws.
fn neovim() -> Primitives {
    all_but(&[Primitive::Prefix])
}

/// `text`'s plan for a window of `width` that wraps, as Neovim draws, with the default settings.
fn neovim_plan(text: &str, width: usize) -> Plan {
    plan_for(text, wrapping(width), neovim(), json!({}))
}

/// The rows of each block of `plan`, as text.
fn rows(plan: &Plan) -> Vec<Vec<String>> {
    plan.marks
        .iter()
        .filter_map(|mark| match &mark.drawn {
            MarkDrawing::Block { rows, .. } => Some(
                rows.iter()
                    .map(|row| row.iter().map(|segment| segment.text.as_str()).collect())
                    .collect(),
            ),
            _ => None,
        })
        .collect()
}

const TIDES: &str = "| Port | Notes |\n| ---- | ----- |\n| Hull | The tide comes in at dawn |\n";

#[test]
fn a_table_wider_than_the_window_is_laid_out_in_narrowed_columns() {
    let plan = neovim_plan(TIDES, 24);
    assert_eq!(described(&plan), ["block 0-2 7 rows reveal 0-2"]);
    assert_eq!(
        rows(&plan),
        [[
            "┌──────┬───────────────┐",
            "│ Port │ Notes         │",
            "├──────┼───────────────┤",
            "│ Hull │ The tide      │",
            "│      │ comes in at   │",
            "│      │ dawn          │",
            "└──────┴───────────────┘",
        ]]
    );
}

#[test]
fn a_table_only_its_values_make_wider_than_the_window_is_laid_out_without_them() {
    let text = "---\ntide: 6.5\n---\n\n| Tide |\n| - |\n| {{md.doc.tide}} |\n";
    let laid_out = |inlay_hints: bool| {
        let viewport = Viewport {
            range: Range::new(Position::new(0, 0), Position::new(u32::MAX, 0)),
            window: Some(wrapping(22)),
            inlay_hints,
        };
        let planning = Planning {
            primitives: neovim(),
            ..Planning::default()
        };
        rows(&plan_in(text, viewport, &planning))
    };
    assert!(laid_out(false).is_empty(), "19 cells fit in 22");
    assert_eq!(
        laid_out(true),
        [[
            "┌─────────────────┐",
            "│ Tide            │",
            "├─────────────────┤",
            "│ {{md.doc.tide}} │",
            "└─────────────────┘",
        ]]
    );
}

#[test]
fn a_laid_out_tables_rows_are_in_the_drawings_styles() {
    let plan = neovim_plan("| A | B |\n| - | - |\n| `x` | one two three four |\n", 20);
    let Some(MarkDrawing::Block { rows, .. }) = plan.marks.first().map(|mark| &mark.drawn) else {
        panic!("a block: {:?}", described(&plan));
    };
    let styles: Vec<(&str, &str)> = rows[3]
        .iter()
        .map(|segment| (segment.text.as_str(), segment.style.as_str()))
        .collect();
    assert_eq!(
        styles,
        [
            ("│", "compmd.table.border"),
            (" ", "compmd.text"),
            ("`x`", "compmd.code.inline"),
            (" ", "compmd.text"),
            ("│", "compmd.table.border"),
            (" one two    ", "compmd.text"),
            ("│", "compmd.table.border"),
        ]
    );
}

#[test]
fn a_column_is_aligned_as_its_delimiter_says() {
    let plan = neovim_plan(
        "| N | Where |\n| -: | :---: |\n| 1 | out past the bar |\n",
        20,
    );
    assert_eq!(
        rows(&plan),
        [[
            "┌───┬──────────────┐",
            "│ N │    Where     │",
            "├───┼──────────────┤",
            "│ 1 │ out past the │",
            "│   │     bar      │",
            "└───┴──────────────┘",
        ]]
    );
}

#[test]
fn a_table_without_borders_is_laid_out_without_them() {
    let plan = plan_for(
        TIDES,
        wrapping(24),
        neovim(),
        json!({ "table": { "borders": false } }),
    );
    assert_eq!(rows(&plan)[0].len(), 5);
    assert!(rows(&plan)[0][0].starts_with("│ Port"));
}

#[test]
fn a_word_wider_than_any_column_that_fits_is_broken_at_its_columns_edge() {
    let plan = neovim_plan(
        "| Port | Site |\n| ---- | ---- |\n| Hull | harbourmasters-office |\n",
        20,
    );
    assert_eq!(
        rows(&plan),
        [[
            "┌──────┬───────────┐",
            "│ Port │ Site      │",
            "├──────┼───────────┤",
            "│ Hull │ harbourma │",
            "│      │ sters-off │",
            "│      │ ice       │",
            "└──────┴───────────┘",
        ]]
    );
}

#[test]
fn a_table_that_fits_or_cant_be_narrowed_enough_is_drawn_as_written() {
    let as_written = drawn(TIDES, neovim());
    assert_eq!(described(&neovim_plan(TIDES, 80)), as_written, "it fits");
    assert_eq!(
        described(&neovim_plan(TIDES, 8)),
        as_written,
        "its columns at one cell each don't fit"
    );
    let unpiped = "Port | Notes\n---- | -----\nHull | The tide comes in at dawn\n";
    assert_eq!(
        described(&neovim_plan(unpiped, 20)),
        drawn(unpiped, neovim()),
        "rows without their outer pipes"
    );
}

#[test]
fn nothing_is_laid_out_in_a_window_that_scrolls_or_for_a_client_without_block() {
    let as_written = drawn(TIDES, neovim());
    let scrolling = Window {
        width: 24,
        wrap: false,
    };
    assert_eq!(
        described(&plan_for(TIDES, scrolling, neovim(), json!({}))),
        as_written
    );
    let without_block = all_but(&[Primitive::Prefix, Primitive::Block]);
    assert_eq!(
        described(&plan_for(TIDES, wrapping(24), without_block, json!({}))),
        drawn(TIDES, without_block)
    );
}

#[test]
fn a_tables_block_gives_way_on_the_whole_table_whatever_render_reveal_says() {
    let element = plan_for(
        TIDES,
        wrapping(24),
        neovim(),
        json!({ "reveal": "element" }),
    );
    assert_eq!(described(&element), ["block 0-2 7 rows reveal 0-2"]);
    let off = plan_for(TIDES, wrapping(24), neovim(), json!({ "reveal": "off" }));
    assert_eq!(described(&off), ["block 0-2 7 rows reveal 0-2"]);
}

const HARBOUR: &str = "::: box\nThe harbour wakes before the boats go out\nShort.\n::: /box\n";

#[test]
fn a_line_in_a_container_wider_than_the_window_keeps_its_gutter_and_wraps_as_the_editor_wraps_it() {
    let plan = neovim_plan(HARBOUR, 20);
    assert!(
        rows(&plan).is_empty(),
        "nothing laid out: {:?}",
        described(&plan)
    );
    assert_eq!(described(&plan), drawn(HARBOUR, neovim()));
    assert!(
        described(&plan).contains(&"insert 1:0 \"│ \" compmd.container.border".to_owned()),
        "{:?}",
        described(&plan)
    );
}

#[test]
fn a_table_in_a_container_has_the_gutter_before_each_row() {
    let text = "::: box\n| A | B |\n| - | - |\n| one two three | four |\n::: /box\n";
    assert_eq!(
        rows(&neovim_plan(text, 20)),
        [[
            "│ ┌─────────┬──────┐",
            "│ │ A       │ B    │",
            "│ ├─────────┼──────┤",
            "│ │ one two │ four │",
            "│ │ three   │      │",
            "│ └─────────┴──────┘",
        ]]
    );
}

#[test]
fn a_gutter_in_the_margin_is_never_laid_out() {
    let plan = plan_for(HARBOUR, wrapping(20), all(), json!({}));
    assert!(rows(&plan).is_empty(), "{:?}", described(&plan));
}

#[test]
fn a_block_is_its_lines_and_rows_in_json() {
    let block = MarkDrawing::Block {
        lines: LineSpan::of(1, 2),
        rows: vec![vec![mark::Segment::new("│ a", "compmd.text")]],
    };
    assert_eq!(
        serde_json::to_value(&block).expect("JSON"),
        json!({ "kind": "block", "lines": { "first": 1, "last": 2 }, "rows": [[{ "text": "│ a", "style": "compmd.text" }]] })
    );
    assert_eq!(block.primitive(), Primitive::Block);
    let window: Window =
        serde_json::from_value(json!({ "width": 80, "wrap": true })).expect("a window");
    assert_eq!(window, wrapping(80));
}
