//! The forms a param's value takes besides its tokens (spec §5.1, §9.4): how each is checked, and how a message names
//! it. Colors, gradients and borders take CSS syntax, checked here part by part, so no param can pass raw CSS through.

mod gradient;

use crate::cel::time::parse_date;
use crate::named::named;
use crate::url_scheme::scheme;
use gradient::is_gradient;

named! {
    /// A form of value, by the name `params.json` gives it.
    pub enum Form {
        /// A length: a number with `px`, `rem`, `em` or `%`, or `0`.
        Length = "length",
        /// A CSS color.
        Color = "color",
        /// A linear or radial gradient, logical directions and angles among its parts (spec §9.4).
        Gradient = "gradient",
        /// A CSS border: a width, a style and a color, each at most once.
        Border = "border",
        /// Grid tracks: lengths, `fr`, `auto`, `min-content`, `max-content`, `minmax()` and `repeat()`.
        Tracks = "tracks",
        /// Quoted rows of area names or `.`, all the same length.
        Areas = "areas",
        /// An area name.
        AreaName = "area-name",
        /// Width over height, `16/9`.
        Ratio = "ratio",
        /// An angle in degrees, from `-15deg` to `15deg`: enough to tilt a box (spec §9.4).
        Angle = "angle",
        /// A BCP 47 language tag.
        Language = "language",
        /// A finite number.
        Number = "number",
        /// A day, `YYYY-MM-DD`.
        Date = "date",
        /// A JSON array.
        Array = "array",
        /// A JSON object.
        Object = "object",
        /// A CEL identifier, written as is.
        Name = "name",
        /// A font the document declares or imports (spec §9.4), which only its document can tell.
        Font = "font",
        /// A list of a box's controls, each once (spec §9.2).
        Controls = "controls",
        /// A destination, as a link's: a relative path, or an `https:` or `http:` URL (spec §7.3). A URL of the
        /// host's own scheme is one too, which only the host can tell.
        Destination = "destination",
        /// Any text.
        Text = "text",
        /// Any value at all.
        Any = "any",
    }
}

impl serde::Serialize for Form {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.name())
    }
}

impl Form {
    /// Whether `text`, a bare value or a string's, is of this form.
    pub(crate) fn accepts(self, text: &str) -> bool {
        match self {
            Self::Length => is_length(text),
            Self::Color => is_color(text),
            Self::Gradient => is_gradient(text),
            Self::Border => is_border(text),
            Self::Tracks => is_tracks(text),
            Self::Areas => is_areas(text),
            Self::AreaName => is_css_ident(text),
            Self::Ratio => is_ratio(text),
            Self::Angle => is_angle(text),
            Self::Language => is_language(text),
            Self::Number => text.parse::<f64>().is_ok_and(f64::is_finite),
            Self::Date => parse_date(text).is_some(),
            Self::Name => is_identifier(text),
            Self::Controls => crate::controls::listed(text).is_some(),
            Self::Destination => is_destination(text),
            Self::Text | Self::Any => true,
            Self::Array | Self::Object | Self::Font => false,
        }
    }

    /// Whether the JSON value `json`, written as JSON in a param, is of this form.
    pub(crate) fn takes_json(self, json: &str) -> bool {
        match self {
            Self::Array => json.starts_with('['),
            Self::Object => json.starts_with('{'),
            Self::Any => true,
            _ => false,
        }
    }

    /// How a message names it: "a CSS border".
    #[must_use]
    pub fn phrase(self) -> &'static str {
        match self {
            Self::Length => "a length in `px`, `rem`, `em` or `%`",
            Self::Color => "a CSS color",
            Self::Gradient => "a linear or radial gradient",
            Self::Border => "a CSS border",
            Self::Tracks => "grid tracks",
            Self::Areas => "quoted rows of area names, all as long",
            Self::AreaName => "an area name",
            Self::Ratio => "a width over a height",
            Self::Angle => "an angle from `-15deg` to `15deg`",
            Self::Language => "a language tag",
            Self::Number => "a number",
            Self::Date => "a date (`YYYY-MM-DD`)",
            Self::Array => "an array, as JSON",
            Self::Object => "an object, as JSON",
            Self::Name => "a name, written as is",
            Self::Font => "a font the document declares",
            Self::Controls => "a list of `zoom` and `expand`",
            Self::Destination => "a relative path or an `https:` or `http:` URL",
            Self::Text => "text",
            Self::Any => "any value",
        }
    }

    /// Whether CSS's color names are close to its values, so a misspelt one is suggested.
    pub(crate) fn has_color_names(self) -> bool {
        matches!(self, Self::Color | Self::Border)
    }
}

/// A CEL identifier, as `name` params, `as` names and inputs are.
pub(crate) fn is_identifier(text: &str) -> bool {
    let mut chars = text.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// `./songs/intro.gp5`, `https://example.org/a.pdf`: a destination without a scheme, or of `https:` or `http:`.
fn is_destination(text: &str) -> bool {
    !text.is_empty()
        && scheme(text).is_none_or(|scheme| matches!(scheme.as_str(), "https" | "http"))
}

/// `12`, `-0.5`, `.5`: a CSS number.
fn number(text: &str) -> Option<f64> {
    let digits = text.strip_prefix(['-', '+']).unwrap_or(text);
    let plain = !digits.is_empty()
        && digits.bytes().all(|b| b.is_ascii_digit() || b == b'.')
        && digits.bytes().filter(|b| *b == b'.').count() <= 1
        && digits != ".";
    plain.then(|| text.parse().ok()).flatten()
}

/// A number followed by one of `units`.
fn with_unit(text: &str, units: &[&str]) -> bool {
    units.iter().any(|unit| {
        text.strip_suffix(unit)
            .is_some_and(|amount| number(amount).is_some())
    })
}

pub(crate) fn is_length(text: &str) -> bool {
    text == "0" || with_unit(text, &["px", "rem", "em", "%"])
}

/// The largest tilt `rotate` takes either way, in degrees.
const MAX_TILT: f64 = 15.0;

/// `-2deg`, `0deg`, `12.5deg`: degrees, at most `MAX_TILT` either way.
fn is_angle(text: &str) -> bool {
    text.strip_suffix("deg")
        .and_then(number)
        .is_some_and(|degrees| degrees.abs() <= MAX_TILT)
}

fn is_ratio(text: &str) -> bool {
    let positive = |part: &str| number(part.trim()).is_some_and(|n| n > 0.0);
    match text.split_once('/') {
        Some((width, height)) => positive(width) && positive(height),
        None => positive(text),
    }
}

/// A CSS identifier as area and track names use them; unlike a CEL identifier, it may hold `-`.
fn is_css_ident(text: &str) -> bool {
    let mut chars = text.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// `en`, `de-CH`, `zh-Hant-TW`: letters and digits in parts of up to eight, the first of letters.
fn is_language(text: &str) -> bool {
    let mut parts = text.split('-');
    let first = parts.next().unwrap_or("");
    (2..=8).contains(&first.len())
        && first.bytes().all(|b| b.is_ascii_alphabetic())
        && parts.all(|part| {
            (1..=8).contains(&part.len()) && part.bytes().all(|b| b.is_ascii_alphanumeric())
        })
}

/// `'head head' 'side main'`.
fn is_areas(text: &str) -> bool {
    area_rows(text).is_some()
}

/// The names of the areas of `text`, a value of the form [`Form::Areas`], each once, in written order; `None` when
/// `text` isn't of that form.
pub(crate) fn area_names(text: &str) -> Option<Vec<&str>> {
    let mut names: Vec<&str> = Vec::new();
    for cell in area_rows(text)?.into_iter().flatten() {
        if cell != "." && !names.contains(&cell) {
            names.push(cell);
        }
    }
    Some(names)
}

/// The cells of each quoted row of `text`: area names or `.`, as many in each row.
fn area_rows(text: &str) -> Option<Vec<Vec<&str>>> {
    let mut rows = Vec::new();
    let mut rest = text.trim();
    while !rest.is_empty() {
        let quote = rest.chars().next().filter(|c| *c == '\'' || *c == '"')?;
        let end = rest[1..].find(quote)?;
        let cells: Vec<&str> = rest[1..=end].split_whitespace().collect();
        if !cells.iter().all(|cell| *cell == "." || is_css_ident(cell)) {
            return None;
        }
        rows.push(cells);
        rest = rest[end + 2..].trim_start();
    }
    let first = rows.first()?.len();
    (first > 0 && rows.iter().all(|row| row.len() == first)).then_some(rows)
}

/// Splits `text` at top-level separators: white space, or `,` when `commas`. Parentheses group.
fn split_top(text: &str, commas: bool) -> Option<Vec<&str>> {
    let mut parts = Vec::new();
    let mut depth = 0usize;
    let mut start = 0;
    for (i, c) in text.char_indices() {
        match c {
            '(' => depth += 1,
            ')' => depth = depth.checked_sub(1)?,
            ',' if commas && depth == 0 => {
                parts.push(text[start..i].trim());
                start = i + 1;
            }
            c if !commas && c.is_whitespace() && depth == 0 => {
                if !text[start..i].trim().is_empty() {
                    parts.push(text[start..i].trim());
                }
                start = i + 1;
            }
            _ => {}
        }
    }
    if depth != 0 {
        return None;
    }
    if commas || !text[start..].trim().is_empty() {
        parts.push(text[start..].trim());
    }
    Some(parts)
}

/// `name(arguments)`: the name and the text between the parentheses.
fn function(text: &str) -> Option<(&str, &str)> {
    let open = text.find('(')?;
    let inner = text.strip_suffix(')')?.get(open + 1..)?;
    Some((&text[..open], inner))
}

fn is_tracks(text: &str) -> bool {
    split_top(text, false)
        .is_some_and(|tracks| !tracks.is_empty() && tracks.iter().all(|track| is_track(track)))
}

fn is_breadth(text: &str) -> bool {
    ["auto", "min-content", "max-content"].contains(&text)
        || is_length(text)
        || with_unit(text, &["fr"])
}

fn is_track(text: &str) -> bool {
    match function(text) {
        Some(("minmax", inner)) => split_top(inner, true).is_some_and(
            |args| matches!(args[..], [min, max] if is_breadth(min) && is_breadth(max)),
        ),
        Some(("repeat", inner)) => split_top(inner, true).is_some_and(|args| match args[..] {
            [count, tracks] => {
                let count_ok = count == "auto-fill"
                    || count == "auto-fit"
                    || count.parse::<u32>().is_ok_and(|n| n > 0);
                count_ok && is_tracks(tracks)
            }
            _ => false,
        }),
        Some(_) => false,
        None => is_breadth(text),
    }
}

/// The border styles of CSS.
const BORDER_STYLES: [&str; 10] = [
    "none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset",
];

/// A width, a style and a color, each at most once, in any order.
fn is_border(text: &str) -> bool {
    let Some(parts) = split_top(text, false) else {
        return false;
    };
    let (mut width, mut style, mut color) = (false, false, false);
    for part in parts {
        let slot = if !width && (["thin", "medium", "thick"].contains(&part) || is_length(part)) {
            &mut width
        } else if !style && BORDER_STYLES.contains(&part) {
            &mut style
        } else if !color && is_color(part) {
            &mut color
        } else {
            return false;
        };
        *slot = true;
    }
    width || style || color
}

/// The color functions of CSS and how their arguments are read.
const COLOR_FUNCTIONS: [&str; 10] = [
    "rgb", "rgba", "hsl", "hsla", "hwb", "lab", "lch", "oklab", "oklch", "color",
];

fn is_color(text: &str) -> bool {
    if let Some(hex) = text.strip_prefix('#') {
        return [3, 4, 6, 8].contains(&hex.len()) && hex.bytes().all(|b| b.is_ascii_hexdigit());
    }
    match function(text) {
        Some(("color-mix", inner)) => is_color_mix(inner),
        Some((name, inner)) if COLOR_FUNCTIONS.contains(&name) => is_color_arguments(name, inner),
        Some(_) => false,
        None => {
            let lower = text.to_ascii_lowercase();
            lower == "transparent"
                || lower == "currentcolor"
                || NAMED_COLORS.contains(&lower.as_str())
        }
    }
}

/// A component of a color: a number, a percentage, an angle or `none`.
fn is_component(text: &str) -> bool {
    text == "none"
        || number(text).is_some()
        || with_unit(text, &["%", "deg", "rad", "grad", "turn"])
}

/// Three components and an optional alpha, with spaces and `/`, or, for `rgb()` and `hsl()`, with commas.
fn is_color_arguments(name: &str, inner: &str) -> bool {
    let (inner, space) = match name {
        "color" => {
            let Some((space, rest)) = inner.trim().split_once(char::is_whitespace) else {
                return false;
            };
            (rest, Some(space))
        }
        _ => (inner, None),
    };
    if space.is_some_and(|space| !is_css_ident(space)) {
        return false;
    }
    if inner.contains(',') {
        let legacy = ["rgb", "rgba", "hsl", "hsla"].contains(&name);
        return legacy
            && split_top(inner, true).is_some_and(|parts| {
                (3..=4).contains(&parts.len()) && parts.iter().all(|part| is_component(part))
            });
    }
    let (channels, alpha) = match inner.split_once('/') {
        Some((channels, alpha)) => (channels, Some(alpha.trim())),
        None => (inner, None),
    };
    let channels: Vec<&str> = channels.split_whitespace().collect();
    channels.len() == 3
        && channels.iter().all(|channel| is_component(channel))
        && alpha.is_none_or(is_component)
}

/// `in <space> [<hue> hue], <color> [<pct>], <color> [<pct>]`.
fn is_color_mix(inner: &str) -> bool {
    let Some(parts) = split_top(inner, true) else {
        return false;
    };
    let [method, first, second] = parts[..] else {
        return false;
    };
    let method: Vec<&str> = method.split_whitespace().collect();
    let method_ok = match method[..] {
        ["in", space] => is_css_ident(space),
        ["in", space, hue, "hue"] => {
            is_css_ident(space) && ["shorter", "longer", "increasing", "decreasing"].contains(&hue)
        }
        _ => false,
    };
    // Each part comes from a split that found its parentheses balanced, so it splits again.
    let mixed = |part: &str| {
        let words = split_top(part, false).unwrap_or_default();
        match words[..] {
            [color] => is_color(color),
            [color, amount] | [amount, color] if with_unit(amount, &["%"]) => is_color(color),
            _ => false,
        }
    };
    method_ok && mixed(first) && mixed(second)
}

/// The named colors of CSS Color 4.
pub(crate) const NAMED_COLORS: [&str; 148] = [
    "aliceblue",
    "antiquewhite",
    "aqua",
    "aquamarine",
    "azure",
    "beige",
    "bisque",
    "black",
    "blanchedalmond",
    "blue",
    "blueviolet",
    "brown",
    "burlywood",
    "cadetblue",
    "chartreuse",
    "chocolate",
    "coral",
    "cornflowerblue",
    "cornsilk",
    "crimson",
    "cyan",
    "darkblue",
    "darkcyan",
    "darkgoldenrod",
    "darkgray",
    "darkgreen",
    "darkgrey",
    "darkkhaki",
    "darkmagenta",
    "darkolivegreen",
    "darkorange",
    "darkorchid",
    "darkred",
    "darksalmon",
    "darkseagreen",
    "darkslateblue",
    "darkslategray",
    "darkslategrey",
    "darkturquoise",
    "darkviolet",
    "deeppink",
    "deepskyblue",
    "dimgray",
    "dimgrey",
    "dodgerblue",
    "firebrick",
    "floralwhite",
    "forestgreen",
    "fuchsia",
    "gainsboro",
    "ghostwhite",
    "gold",
    "goldenrod",
    "gray",
    "green",
    "greenyellow",
    "grey",
    "honeydew",
    "hotpink",
    "indianred",
    "indigo",
    "ivory",
    "khaki",
    "lavender",
    "lavenderblush",
    "lawngreen",
    "lemonchiffon",
    "lightblue",
    "lightcoral",
    "lightcyan",
    "lightgoldenrodyellow",
    "lightgray",
    "lightgreen",
    "lightgrey",
    "lightpink",
    "lightsalmon",
    "lightseagreen",
    "lightskyblue",
    "lightslategray",
    "lightslategrey",
    "lightsteelblue",
    "lightyellow",
    "lime",
    "limegreen",
    "linen",
    "magenta",
    "maroon",
    "mediumaquamarine",
    "mediumblue",
    "mediumorchid",
    "mediumpurple",
    "mediumseagreen",
    "mediumslateblue",
    "mediumspringgreen",
    "mediumturquoise",
    "mediumvioletred",
    "midnightblue",
    "mintcream",
    "mistyrose",
    "moccasin",
    "navajowhite",
    "navy",
    "oldlace",
    "olive",
    "olivedrab",
    "orange",
    "orangered",
    "orchid",
    "palegoldenrod",
    "palegreen",
    "paleturquoise",
    "palevioletred",
    "papayawhip",
    "peachpuff",
    "peru",
    "pink",
    "plum",
    "powderblue",
    "purple",
    "rebeccapurple",
    "red",
    "rosybrown",
    "royalblue",
    "saddlebrown",
    "salmon",
    "sandybrown",
    "seagreen",
    "seashell",
    "sienna",
    "silver",
    "skyblue",
    "slateblue",
    "slategray",
    "slategrey",
    "snow",
    "springgreen",
    "steelblue",
    "tan",
    "teal",
    "thistle",
    "tomato",
    "turquoise",
    "violet",
    "wheat",
    "white",
    "whitesmoke",
    "yellow",
    "yellowgreen",
];

#[cfg(test)]
mod tests {
    use super::*;

    fn check(form: Form, good: &[&str], bad: &[&str]) {
        for value in good {
            assert!(form.accepts(value), "{form:?} refused {value}");
        }
        for value in bad {
            assert!(!form.accepts(value), "{form:?} took {value}");
        }
    }

    #[test]
    fn destinations_are_relative_or_on_the_web() {
        check(
            Form::Destination,
            &[
                "./songs/intro.gp5",
                "../a.pdf",
                "/root.pdf",
                "https://example.org/a.pdf",
                "HTTP://a.org",
            ],
            &[
                "",
                "ftp://example.org/a.pdf",
                "javascript:alert(1)",
                "app:minutes.pdf",
            ],
        );
    }

    #[test]
    fn lengths_and_ratios() {
        check(
            Form::Length,
            &["0", "16px", "2.5rem", ".5em", "40%", "-8px"],
            &["", "px", "12", "1.2.3px", "wide", "1vw"],
        );
        check(
            Form::Ratio,
            &["16/9", "1.5", "4 / 3"],
            &["0/1", "16:9", "wide"],
        );
    }

    #[test]
    fn tracks_and_areas() {
        check(
            Form::Tracks,
            &[
                "1fr 2fr",
                "12rem 1fr",
                "repeat(auto-fill, minmax(12rem, 1fr))",
                "repeat(3, 1fr auto)",
                "min-content",
            ],
            &[
                "",
                "repeat(0, 1fr)",
                "repeat(3)",
                "minmax(1fr)",
                "calc(1px)",
                "1fr (",
                "wide",
            ],
        );
        check(
            Form::Areas,
            &["'head head' 'side main'", "\"a . b\""],
            &["", "'head' 'side main'", "head head", "'a", "'a-b! c'"],
        );
        check(Form::AreaName, &["side", "main_2"], &["2col", "a b"]);
        assert_eq!(
            area_names("'head head' 'side main' '. main'"),
            Some(vec!["head", "side", "main"])
        );
        assert_eq!(area_names("'head' 'side main'"), None);
    }

    #[test]
    fn colors_and_borders() {
        check(
            Form::Color,
            &[
                "#f5f5f5",
                "#abc",
                "#abcd",
                "#11223344",
                "RebeccaPurple",
                "transparent",
                "currentColor",
                "rgb(10 20 30)",
                "rgb(10 20 30 / 50%)",
                "rgba(10, 20, 30, 0.5)",
                "hsl(120deg 50% 50%)",
                "oklch(0.7 0.1 200)",
                "color(display-p3 1 0 0)",
                "color-mix(in srgb, currentColor 6%, transparent)",
                "color-mix(in oklch longer hue, red, blue 30%)",
            ],
            &[
                "#ggg",
                "#12345",
                "loud",
                "rgb(10 20)",
                "oklch(0.7, 0.1, 200)",
                "rgb(1 2 3 / x)",
                "url(x)",
                "var(--x)",
                "color-mix(srgb, red, blue)",
                "color-mix(in srgb, red, blue, green)",
                "color-mix(in srgb, red), (blue)",
                "color-mix(in srgb, red wide, blue)",
                "color(1 0 0 0)",
                "color(display-p3)",
            ],
        );
        check(
            Form::Border,
            &["1px solid", "1px dashed #d0d7de", "thick", "red dotted"],
            &[
                "thick-dotted",
                "1px 2px",
                "solid solid",
                "",
                "1px solid red blue",
                "1px (solid",
            ],
        );
    }

    #[test]
    fn languages_numbers_dates_names_and_json() {
        check(
            Form::Language,
            &["en", "de-CH", "zh-Hant-TW"],
            &["e", "en_US", "de-", "123"],
        );
        check(Form::Number, &["3", "-0.5"], &["three", "inf"]);
        check(Form::Date, &["2026-10-21"], &["2026-13-01"]);
        check(Form::Name, &["t", "row_2"], &["a-b", "2x"]);
        check(Form::Text, &["", "anything"], &[]);
        check(Form::Array, &[], &["[1]"]);
        assert!(Form::Array.takes_json("[1]") && !Form::Array.takes_json("{}"));
        assert!(Form::Object.takes_json("{}") && !Form::Object.takes_json("[1]"));
        assert!(Form::Any.takes_json("[1]") && !Form::Text.takes_json("[1]"));
    }

    #[test]
    fn each_form_has_a_phrase_and_a_name() {
        for form in Form::ALL {
            assert_ne!(form.phrase(), "");
            assert_eq!(Form::from_name(form.name()), Some(*form));
        }
        assert!(Form::Border.has_color_names() && !Form::Length.has_color_names());
    }
}
