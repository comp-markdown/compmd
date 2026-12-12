//! `@compmd/core`'s parse, made once for each thread: every document imports core (spec §9) and its text is built in,
//! so the parses a new processor starts with hold it, and resolving takes it as it takes any document parsed before.
//! Per thread, as a parse holds `Rc`s.

use super::{CORE_TEXT, Origin, Parses};
use crate::parse::{ParseOptions, ParseResult, parse_document};
use std::collections::HashMap;

thread_local! {
    static CORE_PARSE: ParseResult = parse_document(CORE_TEXT, &ParseOptions::default());
}

impl Default for Parses {
    fn default() -> Self {
        let core = CORE_PARSE.with(Clone::clone);
        Self(HashMap::from([(
            Origin::core(),
            (CORE_TEXT.to_string(), core),
        )]))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_parses_hold_cores_parse_of_its_text() {
        let made = parse_document(CORE_TEXT, &ParseOptions::default());
        let parses = Parses::default();
        let (text, kept) = &parses.0[&Origin::core()];
        assert_eq!(text, CORE_TEXT);
        assert!(kept.root == made.root, "the tree");
        assert!(kept.diagnostics == made.diagnostics, "the diagnostics");
        assert_eq!(parses.0.len(), 1, "core's alone");
    }
}
