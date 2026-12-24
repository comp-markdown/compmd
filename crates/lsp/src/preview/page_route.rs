//! What a request on the preview pages' port asks for (docs/editor-support.md, decision 8): everything is under the
//! token, `/<token>/`: the page's own files under `page/`, and each project's routes under its number. A document's page
//! is at its path under its project's `files/`, so a relative link in it is the other document's page, as on a site.

use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, percent_encode};

/// What `encodeURIComponent` encodes, as the page writes a path's parts.
const COMPONENT: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'-')
    .remove(b'_')
    .remove(b'.')
    .remove(b'!')
    .remove(b'~')
    .remove(b'*')
    .remove(b'\'')
    .remove(b'(')
    .remove(b')');

/// A request on the pages' port.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum PageRoute<'a> {
    /// A file of the page itself, its script or a stylesheet.
    Asset(&'a str),
    /// A route of the project of this number.
    Project(usize, ProjectRoute<'a>),
    /// Anything else, a path without the token among it.
    Unknown,
}

/// A route of a project; each path is as the URL has it.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum ProjectRoute<'a> {
    /// The events of the document at this path.
    Events(&'a str),
    /// The request but its text of the document at this path.
    Request(&'a str),
    /// A path of the registries' proxy.
    Registry(&'a str),
    /// The file at this path: a document's page, or the file itself, which the page writes as well.
    File(&'a str),
    /// Where the wiki link to `target`, in the document at `document`, leads.
    Wiki { document: &'a str, target: &'a str },
}

/// The route of `url`, a request's path with its query, on the port whose token is `token`.
pub(crate) fn page_route<'a>(url: &'a str, token: &str) -> PageRoute<'a> {
    let url = url.split('#').next().unwrap_or_default();
    let (path, query) = url.split_once('?').unwrap_or((url, ""));
    let Some((first, rest)) = path
        .strip_prefix('/')
        .and_then(|path| path.strip_prefix(token))
        .and_then(|path| path.strip_prefix('/'))
        .and_then(|path| path.split_once('/'))
    else {
        return PageRoute::Unknown;
    };
    if first == "page" {
        let plain = rest.split('/').all(|part| !part.is_empty() && part != "..");
        return if plain {
            PageRoute::Asset(rest)
        } else {
            PageRoute::Unknown
        };
    }
    let (Ok(project), Some((kind, rest))) = (first.parse(), rest.split_once('/')) else {
        return PageRoute::Unknown;
    };
    let route = match kind {
        "events" => ProjectRoute::Events(rest),
        "request" => ProjectRoute::Request(rest),
        "registry" => ProjectRoute::Registry(rest),
        "files" => ProjectRoute::File(rest),
        "wiki" => ProjectRoute::Wiki {
            document: rest,
            target: query.strip_prefix("to=").unwrap_or_default(),
        },
        _ => return PageRoute::Unknown,
    };
    PageRoute::Project(project, route)
}

/// `text`, a part of a path or an anchor, as a URL has it.
pub(crate) fn encoded(text: &str) -> String {
    percent_encode(text.as_bytes(), COMPONENT).to_string()
}

/// `path`, `/`-separated, as a URL has it.
pub(crate) fn encoded_path(path: &str) -> String {
    path.split('/').map(encoded).collect::<Vec<_>>().join("/")
}

#[cfg(test)]
mod tests {
    use super::*;

    const TOKEN: &str = "0123abcd";

    #[test]
    fn a_projects_routes_are_under_its_number() {
        let route = |url| page_route(url, TOKEN);
        assert_eq!(
            route("/0123abcd/page/assets/index.js?v=1"),
            PageRoute::Asset("assets/index.js")
        );
        assert_eq!(
            route("/0123abcd/0/events/posts/a.md"),
            PageRoute::Project(0, ProjectRoute::Events("posts/a.md"))
        );
        assert_eq!(
            route("/0123abcd/12/request/a.md"),
            PageRoute::Project(12, ProjectRoute::Request("a.md"))
        );
        assert_eq!(
            route("/0123abcd/1/registry/@kit%2fnotes"),
            PageRoute::Project(1, ProjectRoute::Registry("@kit%2fnotes"))
        );
        assert_eq!(
            route("/0123abcd/1/files/posts/frost.png?v=2#top"),
            PageRoute::Project(1, ProjectRoute::File("posts/frost.png"))
        );
        assert_eq!(
            route("/0123abcd/1/wiki/posts/a.md?to=Tides%23High"),
            PageRoute::Project(
                1,
                ProjectRoute::Wiki {
                    document: "posts/a.md",
                    target: "Tides%23High"
                }
            )
        );
    }

    #[test]
    fn nothing_is_outside_the_token() {
        for elsewhere in [
            "/",
            "/0123abcd",
            "/0123abcd/",
            "/other/page/index.js",
            "/0123abcdx/page/index.js",
            "/0123abcd/page/../x",
            "/0123abcd/page/a//b",
            "/0123abcd/x/files/a.md",
            "/0123abcd/0/files",
            "/0123abcd/0/other/a.md",
        ] {
            assert_eq!(
                page_route(elsewhere, TOKEN),
                PageRoute::Unknown,
                "{elsewhere}"
            );
        }
    }

    #[test]
    fn a_path_is_written_as_encode_uri_component_writes_its_parts() {
        assert_eq!(
            encoded_path("notes/Knots & bends (1).md"),
            "notes/Knots%20%26%20bends%20(1).md"
        );
        assert_eq!(encoded("café#1"), "caf%C3%A9%231");
    }
}
