//! Reading text as a locale writes it (spec §8.2): a number with the locale's decimal and group separators, and a date
//! in the locale's short, numeric style or in ISO. Each shape is learned from how the locale writes a known value, in
//! digits 0 to 9 and the Gregorian calendar, so reading follows the same CLDR data as writing.

#[cfg(test)]
mod tests;

use crate::cel::time;
use fixed_decimal::Decimal;
use icu::calendar::{Date, Iso};
use icu::datetime::{DateTimeFormatter, fieldsets};
use icu::decimal::DecimalFormatter;
use icu::decimal::options::DecimalFormatterOptions;
use icu::locale::Locale;
use icu::locale::extensions::unicode::{key, value};

/// The locale with digits 0 to 9 and the Gregorian calendar, whatever its own: the text read is typed with them.
fn latin(locale: &Locale) -> Locale {
    let mut latin = locale.clone();
    latin
        .extensions
        .unicode
        .keywords
        .set(key!("nu"), value!("latn"));
    latin
        .extensions
        .unicode
        .keywords
        .set(key!("ca"), value!("gregory"));
    latin
}

/// The runs of digits in `written`, and the text between each run and the next.
fn digit_runs(written: &str) -> (Vec<String>, Vec<String>) {
    let (mut runs, mut between) = (Vec::new(), Vec::new());
    let (mut run, mut gap) = (String::new(), String::new());
    for c in written.chars() {
        if c.is_ascii_digit() {
            if run.is_empty() && !runs.is_empty() {
                between.push(std::mem::take(&mut gap));
            }
            run.push(c);
        } else {
            if !run.is_empty() {
                runs.push(std::mem::take(&mut run));
            }
            gap.push(c);
        }
    }
    if !run.is_empty() {
        runs.push(run);
    }
    (runs, between)
}

/// Whether `text` is one or more digits 0 to 9.
fn is_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|b| b.is_ascii_digit())
}

/// How a locale writes a number: its decimal separator, its group separator and the sizes of its groups (the last
/// one's, and those before it, as `12,34,567` has), and its minus sign.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct NumberShape {
    decimal: String,
    group: Option<String>,
    primary: usize,
    secondary: usize,
    minus: String,
}

impl NumberShape {
    /// The shape `locale` writes `1234567.25` and `-1` in.
    pub(crate) fn of(locale: &Locale) -> Result<Self, String> {
        let formatter =
            DecimalFormatter::try_new((&latin(locale)).into(), DecimalFormatterOptions::default())
                .map_err(|e| e.to_string())?;
        let written = |n: &str| -> Result<String, String> {
            let decimal = Decimal::try_from_str(n).map_err(|e| e.to_string())?;
            Ok(formatter.format(&decimal).to_string())
        };
        let (runs, between) = digit_runs(&written("1234567.25")?);
        let decimal = between.last().cloned().unwrap_or_else(|| ".".into());
        let group = (between.len() > 1).then(|| between[0].clone());
        let size = |back: usize| runs.len().checked_sub(back).map_or(3, |i| runs[i].len());
        let primary = size(2);
        let secondary = if runs.len() >= 4 { size(3) } else { primary };
        let minus = written("-1")?.split('1').next().unwrap_or("-").to_string();
        Ok(Self {
            decimal,
            group,
            primary,
            secondary,
            minus,
        })
    }

    /// The number `text` writes, trimmed: digits, grouped as the locale groups them or not, a fraction after its
    /// decimal separator or not, and its minus sign (or `-`) before them or not. `None` for anything else, such as a
    /// group in the wrong place, an exponent or a currency.
    pub(crate) fn read(&self, text: &str) -> Option<f64> {
        let text = text.trim();
        let (negative, unsigned) = [self.minus.as_str(), "-", "\u{2212}"]
            .into_iter()
            .filter(|minus| !minus.is_empty())
            .find_map(|minus| text.strip_prefix(minus))
            .map_or((false, text), |rest| (true, rest));
        let (whole, fraction) = match unsigned.split_once(self.decimal.as_str()) {
            Some((whole, fraction)) => (whole, Some(fraction)),
            None => (unsigned, None),
        };
        let whole = self.ungrouped(whole)?;
        let number = match fraction {
            Some(fraction) if is_digits(fraction) => format!("{whole}.{fraction}"),
            Some(_) => return None,
            None => whole,
        };
        let n: f64 = number.parse().ok()?;
        Some(if negative { -n } else { n })
    }

    /// The digits of `whole`, a number's whole part, written without groups or with each group where the locale puts
    /// it: the last one of its primary size, those before it of its secondary size, the first no larger.
    fn ungrouped(&self, whole: &str) -> Option<String> {
        let Some(group) = self.group.as_deref() else {
            return is_digits(whole).then(|| whole.to_string());
        };
        let whole = typed_marks(group)
            .iter()
            .fold(whole.to_string(), |text, typed| text.replace(typed, group));
        let groups: Vec<&str> = whole.split(group).collect();
        let (last, before) = groups.split_last()?;
        let fits = groups.iter().all(|part| is_digits(part))
            && (before.is_empty()
                || (last.len() == self.primary
                    && before
                        .first()
                        .is_some_and(|first| first.len() <= self.secondary)
                    && before[1..].iter().all(|part| part.len() == self.secondary)));
        fits.then(|| groups.concat())
    }
}

/// The marks a reader types for a locale's group separator `group`: a space for a no-break space, and an apostrophe
/// and a right single quotation mark for each other, as a keyboard and a word processor write them.
fn typed_marks(group: &str) -> &'static [&'static str] {
    match group {
        "\u{a0}" | "\u{202f}" => &[" ", "\u{a0}", "\u{202f}"],
        "'" | "\u{2019}" => &["'", "\u{2019}"],
        _ => &[],
    }
}

/// A part of a date as the locale's short style writes it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Field {
    Day,
    Month,
    Year,
}

/// How a locale writes a date in its short, numeric style: the text before its first field, each field with the text
/// after it.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct DateShape {
    before: String,
    fields: Vec<(Field, String)>,
}

impl DateShape {
    /// The shape `locale` writes 2033-11-22 in, in its short style; `None` when it doesn't write a day, a month and a
    /// year in digits.
    pub(crate) fn of(locale: &Locale) -> Result<Option<Self>, String> {
        let formatter =
            DateTimeFormatter::try_new((&latin(locale)).into(), fieldsets::YMD::short())
                .map_err(|e| e.to_string())?;
        let date = Date::try_new_iso(2033, 11, 22).map_err(|e| e.to_string())?;
        let written = formatter.format(&date).to_string();
        let (runs, mut between) = digit_runs(&written);
        let fields: Option<Vec<Field>> = runs
            .iter()
            .map(|run| match run.as_str() {
                "22" => Some(Field::Day),
                "11" => Some(Field::Month),
                "2033" | "33" => Some(Field::Year),
                _ => None,
            })
            .collect();
        let Some(fields) = fields.filter(|fields| fields.len() == 3) else {
            return Ok(None);
        };
        let first = written.find(&runs[0]).unwrap_or(0);
        let last = written
            .rfind(&runs[2])
            .map_or(written.len(), |at| at + runs[2].len());
        between.push(written[last..].to_string());
        Ok(Some(Self {
            before: written[..first].to_string(),
            fields: fields.into_iter().zip(between).collect(),
        }))
    }

    /// The date `text` writes, trimmed: in ISO (`2026-10-21`), or in this shape, a day and a month of one or two
    /// digits and a year of four, or of two for 2000 to 2099. `None` for anything else, or a day the month hasn't.
    pub(crate) fn read(shape: Option<&Self>, text: &str) -> Option<Date<Iso>> {
        let text = text.trim();
        if let Some(date) = time::parse_date(text) {
            return Some(date);
        }
        let shape = shape?;
        let mut rest = literal(text, &shape.before)?;
        let (mut day, mut month, mut year) = (None, None, None);
        for (field, after) in &shape.fields {
            let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
            let (number, next) = rest.split_at(digits);
            let value: i32 = number.parse().ok()?;
            match field {
                Field::Day if (1..=2).contains(&digits) => day = Some(value),
                Field::Month if (1..=2).contains(&digits) => month = Some(value),
                Field::Year if digits == 4 => year = Some(value),
                Field::Year if digits == 2 => year = Some(2000 + value),
                _ => return None,
            }
            rest = literal(next, after)?;
        }
        if !rest.is_empty() {
            return None;
        }
        let (day, month) = (u8::try_from(day?).ok()?, u8::try_from(month?).ok()?);
        Date::try_new_iso(year?, month, day).ok()
    }
}

/// Marks a locale writes for the text's direction, which a reader doesn't type.
const DIRECTION_MARKS: [char; 3] = ['\u{200e}', '\u{200f}', '\u{61c}'];

/// `text` after `expected`, the text a shape writes between its fields: a space in it matches any run of spaces or
/// none, and direction marks are left out of both.
fn literal<'t>(text: &'t str, expected: &str) -> Option<&'t str> {
    let mut rest = text.trim_start_matches(DIRECTION_MARKS);
    for c in expected.chars().filter(|c| !DIRECTION_MARKS.contains(c)) {
        if c.is_whitespace() {
            rest = rest.trim_start_matches(char::is_whitespace);
        } else {
            rest = rest.strip_prefix(c)?;
        }
        rest = rest.trim_start_matches(DIRECTION_MARKS);
    }
    Some(rest)
}
