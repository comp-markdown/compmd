use super::super::tests::{CARD, CARET, hint, hint_with, range, texts};
use serde_json::{Value, json};

mod bindings;
mod functions;
mod objects;
mod paths;

const BOOKS: &str = "---\ntitle: Reading\nshelf: {name: Home}\nmd:\n  data:\n    - from: ./books.csv\n      as: books\n      schema: {title: string, pages: number, read: boolean}\n  inputs:\n    since: number = 1970\n---\n\n";

/// The hint at the caret of `body`, after a frontmatter that imports `books.csv` and declares the input `since`.
fn books(body: &str) -> Value {
    hint_with(
        &format!("{BOOKS}{body}"),
        &[("books.csv", "title,pages,read\nDune,412,true\n")],
    )
}
