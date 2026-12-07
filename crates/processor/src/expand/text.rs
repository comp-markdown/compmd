//! Interpolation (spec §8.1): a value written as text, a slot placed where a body says, and URLs with their values
//! percent-encoded; an interpolation that never gives a URL its scheme (W109). Adjacent text is joined.

use super::Expander;
use super::destinations::{self, Destination};
use super::env::{Env, FallbackContent, Slots};
use super::origins;
use crate::cel::Value;
use crate::diagnostic::{Code, Location};
use crate::expanded::{self, Content};
use crate::resolve::DocumentId;
use crate::tree::{self, Image, Interpolation, Link, Node, StringPart, start_of};
use crate::url_scheme::scheme;
use std::fmt::Write as _;

/// The schemes an interpolated URL may have (spec §8.1).
const SCHEMES: [&str; 3] = ["https", "http", "mailto"];

/// The path that places an invocation's fallback in its body (spec §7.2).
const FALLBACK: &str = "md.fallback";

impl<'r> Expander<'r> {
    /// An interpolation in a body: `md.slot` places slot content in a definition that declares the slot; any other
    /// path, its value as text, in a paragraph of its own when it stands alone.
    pub(super) fn interpolation(
        &mut self,
        interpolation: &'r Interpolation,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let path = interpolation.path.as_str();
        if let Some(slot) = slot_name(path)
            && env.scope.knows(path)
        {
            return self.slot(slot, interpolation.block, env, out);
        }
        if path == FALLBACK && env.scope.knows(path) {
            return self.placed_fallback(interpolation.block, env, out);
        }
        let start = interpolation
            .position
            .map(|position| position.start)
            .unwrap_or_default();
        let at = self.lines[&env.document].path_at(start);
        let Some(text) = self.path_text(path, at, env) else {
            return;
        };
        let text = self.made(Content::Text(super::literal(&text)), None);
        if interpolation.block {
            let paragraph = Content::Paragraph(tree::Parent {
                children: vec![text],
                position: None,
            });
            let origin = env
                .origin
                .or_else(|| origins::range(&Node::Interpolation(interpolation.clone())));
            let made = self.made(paragraph, origin);
            out.push(made);
        } else {
            out.push(text);
        }
    }

    /// The text a path at `at` writes, `None` for `null`: an unknown path is shown as written (F014, from validating),
    /// and a value that can't be written, F024 at the path.
    pub(super) fn path_text(&mut self, path: &str, at: Location, env: &Env<'r>) -> Option<String> {
        let written = format!("{{{{{path}}}}}");
        if !env.scope.knows(path) {
            return Some(written);
        }
        match self.evaluate(path, env) {
            Ok(value) => match value.written() {
                Ok(text) => {
                    self.evaluated_at(env, at, Some(&value));
                    text
                }
                Err(why) => {
                    self.evaluated_at(env, at, None);
                    self.report(
                        Code::F024,
                        env,
                        at,
                        format!("`{path}` can't be written: {why}"),
                    );
                    Some(written)
                }
            },
            Err(error) => {
                self.evaluated_at(env, at, None);
                self.report(
                    Code::F024,
                    env,
                    at,
                    format!("`{path}`: {}", error.message()),
                );
                Some(written)
            }
        }
    }

    /// The invocation's fallback, placed by `{{md.fallback}}` (spec §7.2): its inline content, expanded in the
    /// caller's environment, in a paragraph of its own when it stands alone.
    fn placed_fallback(&mut self, block: bool, env: &Env<'r>, out: &mut Vec<expanded::Node>) {
        let Some(slots) = env.slots.clone() else {
            return;
        };
        let children = self.fallback_nodes(&slots);
        if block {
            let paragraph = Content::Paragraph(tree::Parent {
                children,
                position: None,
            });
            let made = self.made(paragraph, env.origin);
            out.push(made);
        } else {
            out.extend(children);
        }
    }

    /// What `md.fallback` places, expanded: a written fallback in the caller's environment, or a text as it is.
    fn fallback_nodes(&mut self, slots: &Slots<'r>) -> Vec<expanded::Node> {
        match &slots.fallback {
            FallbackContent::Written(nodes) => self.inline(nodes, &slots.env),
            FallbackContent::Text(text) => {
                vec![self.made(Content::Text(super::literal(text)), None)]
            }
        }
    }

    /// A slot placed by `{{md.slot}}` or `{{md.slot.<name>}}`: its content, expanded in the caller's environment; a
    /// template slot once per element (spec §7.5). Inline, a slot that is one paragraph gives its text.
    fn slot(&mut self, name: &str, block: bool, env: &Env<'r>, out: &mut Vec<expanded::Node>) {
        let Some(slots) = env.slots.clone() else {
            return;
        };
        let content = if name == "default" {
            slots.default.clone()
        } else {
            slots
                .named
                .iter()
                .find(|slot| names_slot(name, &slot.name))
                .map(|slot| vec![slot.children.as_slice()])
                .unwrap_or_default()
        };
        let mut placed = match slots
            .templates
            .iter()
            .find(|template| names_slot(name, &template.slot))
        {
            Some(template) => self
                .iterate(template.items.len(), |this, index| {
                    let inner = slots.env.iteration(&template.name, &template.items, index);
                    this.parts(&content, &inner)
                })
                .concat(),
            None => self.parts(&content, &slots.env),
        };
        match placed.as_mut_slice() {
            [single] if !block && matches!(single.content, Content::Paragraph(_)) => {
                out.extend(
                    single
                        .content
                        .children_mut()
                        .map(std::mem::take)
                        .unwrap_or_default(),
                );
            }
            _ => out.extend(placed),
        }
    }

    /// A link; one whose interpolated URL would get a scheme it may not have is its text alone (W109).
    pub(super) fn link(
        &mut self,
        link: &'r Link,
        node: &'r Node,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let children = self.list(&link.children, env);
        let parts = link.url_parts.as_deref();
        match self.checked_url(&link.url, parts, node, env) {
            Some(url) => {
                let Destination { url, pack } = self.destination(url, parts, node, env);
                let content = Content::Link(Link {
                    children,
                    url,
                    title: link.title.clone(),
                    url_parts: None,
                    pack,
                    position: None,
                });
                let made = self.made(content, origins::of(node, env));
                out.push(made);
            }
            None => out.extend(children),
        }
    }

    /// An image; one whose interpolated URL would get a scheme it may not have is its alternative text (W109).
    pub(super) fn image(
        &mut self,
        image: &'r Image,
        node: &'r Node,
        env: &Env<'r>,
        out: &mut Vec<expanded::Node>,
    ) {
        let alt = self.image_alt(image, env);
        let parts = image.url_parts.as_deref();
        let content = match self.checked_url(&image.url, parts, node, env) {
            Some(url) => {
                let Destination { url, pack } = self.destination(url, parts, node, env);
                Content::Image(Image {
                    alt,
                    url,
                    url_parts: None,
                    alt_parts: None,
                    pack,
                    position: None,
                    ..image.clone()
                })
            }
            None => Content::Text(super::literal(&alt)),
        };
        let made = self.made(content, origins::of(node, env));
        out.push(made);
    }

    /// A URL with its interpolations filled in; `None`, with W109, when one before its first `:`, `/`, `?` or `#` as
    /// written gives it a scheme other than `https:`, `http:` or `mailto:` (spec §8.1).
    pub(super) fn checked_url(
        &mut self,
        written: &str,
        parts: Option<&[StringPart]>,
        node: &Node,
        env: &Env<'r>,
    ) -> Option<String> {
        let url = self.url(written, parts, env);
        let scheme = scheme(&url);
        if parts.is_some_and(interpolates_scheme)
            && scheme.is_some_and(|scheme| !SCHEMES.contains(&scheme.as_str()))
        {
            let at = start_of(node.position());
            self.report(
                Code::W109,
                env,
                at,
                "an interpolated URL may only be relative or `https:`, `http:` or `mailto:`; the link's text is shown without the link",
            );
            return None;
        }
        Some(url)
    }

    /// A link's or an image's URL as the expanded tree writes it (spec §8.6, §12.3), resolved against the document it
    /// is written in, or the caller's that gave the param it starts with; kept as written, with F026, when its path
    /// leaves its root.
    fn destination(
        &mut self,
        url: String,
        parts: Option<&[StringPart]>,
        node: &Node,
        env: &Env<'r>,
    ) -> Destination {
        let base = match parts {
            Some([StringPart::Interpolation(interpolation), ..]) => {
                env.base_of_name(&interpolation.path)
            }
            _ => env.document,
        };
        self.resolved_destination(url, base, start_of(node.position()), env)
    }

    /// `url`, written in the document `base`, as the expanded tree writes it (spec §8.6, §12.3); kept as written, with
    /// F026 at `at`, when its path leaves its root.
    pub(super) fn resolved_destination(
        &mut self,
        url: String,
        base: DocumentId,
        at: Location,
        env: &Env<'r>,
    ) -> Destination {
        let main = &self.resolved.document(self.resolved.main).origin;
        let origin = &self.resolved.document(base).origin;
        if let Some(destination) = destinations::resolved(&url, origin, main) {
            return destination;
        }
        self.report(
            Code::F026,
            env,
            at,
            format!("`{url}` leaves the root of `{origin}`, so it is kept as written"),
        );
        Destination { url, pack: false }
    }

    /// An image's alt text with its interpolations filled in, as text; `md.fallback` as the fallback's plain text
    /// (spec §7.2). An unknown path stays as written (F014, from validating).
    fn image_alt(&mut self, image: &'r Image, env: &Env<'r>) -> String {
        let Some(parts) = image.alt_parts.as_deref() else {
            return image.alt.clone();
        };
        let start = image
            .position
            .map(|position| position.start)
            .unwrap_or_default();
        let mut places = self.lines[&env.document].paths_from(start).into_iter();
        let mut alt = String::new();
        for part in parts {
            match part {
                StringPart::Text(text) => alt.push_str(&text.value),
                StringPart::Interpolation(interpolation)
                    if interpolation.path == FALLBACK && env.scope.knows(FALLBACK) =>
                {
                    places.next();
                    if let Some(slots) = env.slots.clone() {
                        let children = self.fallback_nodes(&slots);
                        alt.push_str(&plain_text(&children));
                    }
                }
                StringPart::Interpolation(interpolation) => {
                    let at = places.next().unwrap_or_else(|| start.into());
                    let text = self.path_text(&interpolation.path, at, env);
                    alt.push_str(&text.unwrap_or_default());
                }
            }
        }
        alt
    }

    /// A URL with its interpolations filled in, each value percent-encoded where a URL can't hold it.
    fn url(&mut self, written: &str, parts: Option<&[StringPart]>, env: &Env<'r>) -> String {
        let Some(parts) = parts else {
            return written.to_string();
        };
        let mut url = String::new();
        for part in parts {
            match part {
                StringPart::Text(text) => url.push_str(&text.value),
                StringPart::Interpolation(interpolation) => {
                    let path = &interpolation.path;
                    let value = if env.scope.knows(path) {
                        self.evaluate(path, env).ok()
                    } else {
                        None
                    };
                    match value.as_ref().map(Value::written) {
                        Some(Ok(text)) => url.push_str(&url_safe(&text.unwrap_or_default())),
                        _ => {
                            let _ = write!(url, "{{{{{path}}}}}");
                        }
                    }
                }
            }
        }
        url
    }
}

/// Inline content as the text a reader reads: its text, its code and its wiki links' labels, without its marks; a
/// component's fallback, but not an image's alt text, raw HTML or math.
pub(super) fn plain_text(nodes: &[expanded::Node]) -> String {
    nodes
        .iter()
        .map(|node| match &node.content {
            Content::Text(text) | Content::InlineCode(text) => text.value.clone(),
            Content::WikiLink(link) => link.label.clone(),
            other => plain_text(other.children()),
        })
        .collect()
}

/// The slot `{{md.slot}}` or `{{md.slot.<name>}}` names.
fn slot_name(path: &str) -> Option<&str> {
    match path {
        "md.slot" => Some("default"),
        _ => path.strip_prefix("md.slot."),
    }
}

/// Whether the slot `name` of a path is the slot `slot` as written: a `-` in a slot's name is `_` in a path (spec
/// §5.1), `{{md.slot.side_panel}}` for `:: #side-panel`.
fn names_slot(name: &str, slot: &str) -> bool {
    slot.replace('-', "_") == name
}

/// Whether a URL written as `parts` has an interpolation before its first `:`, `/`, `?` or `#`, where it could give
/// the URL its scheme (spec §8.1).
fn interpolates_scheme(parts: &[StringPart]) -> bool {
    for part in parts {
        match part {
            StringPart::Interpolation(_) => return true,
            StringPart::Text(text) if text.value.contains([':', '/', '?', '#']) => return false,
            StringPart::Text(_) => {}
        }
    }
    false
}

/// `text` with the characters a URL can't hold percent-encoded; `/`, `?` and `#` are kept.
fn url_safe(text: &str) -> String {
    let mut out = String::new();
    for c in text.chars() {
        if c.is_ascii_alphanumeric() || "-._~:/?#[]@!$&'()*+,;=%".contains(c) {
            out.push(c);
        } else {
            let mut bytes = [0; 4];
            for byte in c.encode_utf8(&mut bytes).bytes() {
                let _ = write!(out, "%{byte:02X}");
            }
        }
    }
    out
}

/// Adjacent text nodes joined into one; the joined node keeps an origin only when all its parts had the same.
pub(super) fn joined(nodes: Vec<expanded::Node>) -> Vec<expanded::Node> {
    let mut out: Vec<expanded::Node> = Vec::with_capacity(nodes.len());
    for node in nodes {
        if let (Some(last), Content::Text(text)) = (out.last_mut(), &node.content)
            && let Content::Text(joined) = &mut last.content
        {
            joined.value.push_str(&text.value);
            if last.origin != node.origin {
                last.origin = None;
            }
            continue;
        }
        out.push(node);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls_keep_their_structure() {
        assert_eq!(url_safe("acme/ray play?q=1#x"), "acme/ray%20play?q=1#x");
        assert_eq!(url_safe("é\"<>"), "%C3%A9%22%3C%3E");
    }

    #[test]
    fn slots_are_named_by_their_path() {
        assert_eq!(slot_name("md.slot"), Some("default"));
        assert_eq!(slot_name("md.slot.footer"), Some("footer"));
        assert_eq!(slot_name("md.doc"), None);
    }

    #[test]
    fn a_path_names_a_slot_with_underscores_for_its_hyphens() {
        assert!(names_slot("side_panel", "side-panel"));
        assert!(names_slot("footer", "footer"));
        assert!(!names_slot("side_panel", "side"));
    }
}
