//! A URL's scheme (RFC 3986): a letter, then letters, digits, `+`, `-` and `.`, before the first `:`. A colon later
//! in a path (`./a:b`) gives none. A URL without one is a relative path unless it starts at its host's root, or is a
//! fragment or a query alone.

/// Whether `url` is a relative path: no scheme, not from the root of its host, not a fragment or a query alone.
pub(crate) fn is_relative(url: &str) -> bool {
    !(url.is_empty() || scheme(url).is_some() || url.starts_with(['/', '#', '?']))
}

/// The scheme of `url`, lowercased, when it has one.
pub(crate) fn scheme(url: &str) -> Option<String> {
    let (scheme, _) = url.split_once(':')?;
    let mut chars = scheme.chars();
    let valid = chars.next().is_some_and(|c| c.is_ascii_alphabetic())
        && chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'));
    valid.then(|| scheme.to_ascii_lowercase())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schemes_are_letters_before_a_colon() {
        assert_eq!(scheme("JavaScript:alert(1)"), Some("javascript".into()));
        assert_eq!(scheme("https://a.org"), Some("https".into()));
        assert_eq!(scheme("./a:b"), None);
        assert_eq!(scheme("1a:b"), None);
        assert_eq!(scheme("docs/page"), None);
    }

    #[test]
    fn a_relative_path_has_no_scheme_and_starts_with_a_name() {
        for relative in ["./a.pdf", "../a.pdf", "songs/intro.gp5", "./a:b"] {
            assert!(is_relative(relative), "{relative}");
        }
        for other in ["", "https://a.org/x", "app:x", "/root.png", "#top", "?q"] {
            assert!(!is_relative(other), "{other}");
        }
    }
}
