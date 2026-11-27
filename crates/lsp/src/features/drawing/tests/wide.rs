//! What is wider than the window, laid out to fit it (decision 15): a table's cells wrapped in narrowed columns, a
//! line in a container wrapped with its gutter on each row.

use super::*;

/// The plan of `text` for `window`, with `primitives` and the settings `value` writes.
fn plan_for(text: &str, window: Window, primitives: Primitives, value: serde_json::Value) -> Plan {
    let viewport = Viewport {
        range: Range::new(Position::new(0, 0), Position::new(u32::MAX, 0)),
        window: Some(window),
    };
    let planning = Planning {
        primitives,
        render: render(value),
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
            Drawn::Block { rows, .. } => Some(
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
fn a_laid_out_tables_rows_are_in_the_drawings_styles() {
    let plan = neovim_plan("| A | B |\n| - | - |\n| `x` | one two three four |\n", 20);
    let Some(Drawn::Block { rows, .. }) = plan.marks.first().map(|mark| &mark.drawn) else {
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
fn a_line_in_a_container_wider_than_the_window_is_wrapped_with_its_gutter() {
    let plan = neovim_plan(HARBOUR, 20);
    assert_eq!(
        rows(&plan),
        [["│ The harbour wakes", "│ before the boats", "│ go out"]]
    );
    let drawn = described(&plan);
    assert!(
        drawn.contains(&"block 1 3 rows reveal 1".to_owned()),
        "{drawn:?}"
    );
    assert!(
        drawn.contains(&"insert 2:0 \"│ \" compmd.container.border".to_owned()),
        "a line that fits keeps its gutter: {drawn:?}"
    );
    assert!(
        !drawn.iter().any(|mark| mark.starts_with("insert 1:")),
        "{drawn:?}"
    );
}

#[test]
fn a_nested_containers_line_has_every_gutter_on_each_row() {
    let text = "::: box\n::: box\nThe harbour wakes early\n::: /box\n::: /box\n";
    assert_eq!(
        rows(&neovim_plan(text, 16)),
        [["│ │ The harbour", "│ │ wakes early"]]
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
fn a_line_with_a_line_of_its_own_or_no_room_beside_its_gutter_is_left_as_it_is() {
    let fence = "::: box\n```rust the harbour wakes before the boats\nlet tide = \"the harbour wakes before the boats\";\n```\n::: /box\n";
    let above = plan_for(
        fence,
        wrapping(20),
        neovim(),
        json!({ "code": { "language": "above" } }),
    );
    assert_eq!(
        rows(&above),
        [[
            "│ let tide = \"the",
            "│ harbour wakes",
            "│ before the boats\";"
        ]],
        "the fence, hidden with a line of its own above it, is left; the code is laid out"
    );
    assert!(rows(&neovim_plan(HARBOUR, 2)).is_empty(), "no room");
}

#[test]
fn a_block_is_its_lines_and_rows_in_json() {
    let block = Drawn::Block {
        lines: LineSpan::of(1, 2),
        rows: vec![vec![mark::Segment::new("│ a", "compmd.text")]],
    };
    assert_eq!(
        serde_json::to_value(&block).expect("JSON"),
        json!({ "kind": "block", "lines": { "first": 1, "last": 2 }, "rows": [[{ "text": "│ a", "style": "compmd.text" }]] })
    );
    let window: Window =
        serde_json::from_value(json!({ "width": 80, "wrap": true })).expect("a window");
    assert_eq!(window, wrapping(80));
}
