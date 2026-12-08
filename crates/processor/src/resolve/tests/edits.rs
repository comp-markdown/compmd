use crate::expand;
use crate::parse::TextEdit;
use crate::testing::{codes_at, expanded};

#[test]
fn an_edit_above_definitions_moves_their_cycles_and_their_fences_params() {
    let text = "Notes.\n\n```compmd component=ping\n---\n:: pong[Pong]\n```\n\n```compmd component=pong\n---\n:: ping[Ping]\n```\n\n```jsx component=dial runtime=react@19 {padding=m}\nexport default () => null;\n```\n\n```compmd component=dial signature {border}\n```\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), ["F036 17:37", "F019 10:4"]);
    let processor = processor.edit(&TextEdit {
        start: 6,
        end: 6,
        text: "\nMore notes.".into(),
    });
    assert_eq!(codes_at(&processor), ["F036 18:37", "F019 11:4"]);
}
