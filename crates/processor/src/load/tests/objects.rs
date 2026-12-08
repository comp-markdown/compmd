//! A `host:` source given as the host's objects (spec §8.6): of the type the host named for it or not, and fields
//! whose values don't fit their types.

use crate::testing::codes_at;
use crate::testing::library::from_the_library;

const FRONTMATTER: &str = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n    - from: host:books\n      as: books\n---\n\n";

#[test]
fn values_that_dont_fit_their_fields_read_as_unset_with_w128_at_the_first_source() {
    let text = format!(
        "{FRONTMATTER}Pages: {{{{md.data.book.pages}}}}\n\n::: each {{in=(md.data.books) as=b}}\n{{{{b.title}}}}\n::: /each\n"
    );
    let processor = from_the_library(&text);
    assert_eq!(
        codes_at(&processor),
        ["W128 4:13", "W128 4:13"],
        "one per field"
    );
    let messages: Vec<&str> = processor
        .diagnostics()
        .iter()
        .map(|diagnostic| diagnostic.message.as_str())
        .collect();
    assert_eq!(
        messages,
        [
            "1 value of `Book.pages` don't fit its type; they read as unset",
            "2 values of `Book.title` don't fit its type; they read as unset",
        ]
    );
}

#[test]
fn a_source_of_objects_of_another_type_than_the_host_named_is_f026() {
    let text = "---\nmd:\n  data:\n    - from: host:author\n      as: author\n    - from: host:stack\n      as: stack\n---\n";
    assert_eq!(
        codes_at(&from_the_library(text)),
        ["F026 4:13", "F026 6:13"],
        "and one book where a list was named"
    );
}
