//! The preview's page as the server gives it: the built `index.html`, its own files found from any document's address,
//! and what the page reads first (`globalThis.__COMPMD__`).

use serde_json::{Value, json};

/// The page built, `html`, given to a document: its files under `assets` (the route `page/`), and first in its head the
/// script that gives it `given`.
pub(crate) fn page_html(html: &str, assets: &str, given: &Value) -> String {
    // A `<` in a path would end the script.
    let given = given.to_string().replace('<', "\\u003c");
    let script = format!("<script>globalThis.__COMPMD__ = Object.freeze({given});</script>");
    let html = html.replace("\"./", &format!("\"{assets}"));
    match html.find("<head>") {
        Some(at) => {
            let after = at + "<head>".len();
            format!("{}{script}{}", &html[..after], &html[after..])
        }
        None => format!("{script}{html}"),
    }
}

/// What the page of the document at `document`, its path as a URL has it, is given: the frames' `origin`, as
/// `createSandbox` reads it; whether the project is the reader's `own`, whose state files the page writes
/// (docs/component-state.md, decision 18); and the routes it reads, under the project's address `project`, with `wiki`
/// while wiki links are followed.
pub(crate) fn page_globals(
    origin: &str,
    own: bool,
    project: &str,
    document: &str,
    wiki: bool,
) -> Value {
    json!({
        "origin": origin,
        "own": own,
        "routes": {
            "events": format!("{project}events/{document}"),
            "request": format!("{project}request/{document}"),
            "registry": format!("{project}registry/"),
            "files": format!("{project}files/"),
            "wiki": wiki.then(|| format!("{project}wiki/{document}")),
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_gets_what_it_reads_first_and_its_files_from_any_address() {
        let page = page_html(
            "<!doctype html><html><head><script type=\"module\" src=\"./assets/index.js\"></script></head></html>",
            "/0123/page/",
            &json!({ "origin": "http://127.0.0.1:4000/0" }),
        );
        assert_eq!(
            page,
            "<!doctype html><html><head><script>globalThis.__COMPMD__ = Object.freeze({\"origin\":\"http://127.0.0.1:4000/0\"});</script><script type=\"module\" src=\"/0123/page/assets/index.js\"></script></head></html>"
        );
        assert!(page_html("<p>", "/", &json!({})).starts_with("<script>"));
        let closing = page_html("<head>", "/", &json!({ "path": "</script>" }));
        assert_eq!(closing.matches("</script>").count(), 1, "{closing}");
    }

    #[test]
    fn a_documents_routes_are_its_projects_with_wiki_while_followed() {
        let given = page_globals("http://f/0", true, "/t/0/", "posts/a.md", true);
        assert_eq!(given["routes"]["events"], "/t/0/events/posts/a.md");
        assert_eq!(given["routes"]["wiki"], "/t/0/wiki/posts/a.md");
        let given = page_globals("http://f/0", true, "/t/0/", "posts/a.md", false);
        assert_eq!(given["routes"]["wiki"], Value::Null);
    }
}
