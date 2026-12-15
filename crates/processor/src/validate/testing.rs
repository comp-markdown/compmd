//! What the validator's tests read: a document's diagnostics once validated in memory (`crate::testing`).

/// Each diagnostic of `text`, validated, as its code and where it starts: `F009 2:13`.
pub(crate) fn codes_at(text: &str) -> Vec<String> {
    crate::testing::codes_at(&crate::testing::validated(text))
}

/// Each diagnostic of `text`, validated, as its code and its range: `F008 2:13-2:19`.
pub(crate) fn codes_over(text: &str) -> Vec<String> {
    crate::testing::codes_over(&crate::testing::validated(text))
}

/// The text of each fix `text`'s diagnostics suggest, in order.
pub(crate) fn fixes(text: &str) -> Vec<String> {
    crate::testing::fixes(&crate::testing::validated(text))
}
