//! `md.encodeUriComponent` (spec §8.2): text percent-encoded as one component of a URL, as JavaScript's
//! `encodeURIComponent` encodes it. A CompMD string is Unicode scalar values, so it never fails.

#![allow(
    clippy::unnecessary_wraps,
    reason = "every function has an overload's signature, which can fail"
)]

use super::Md;
use crate::cel::Value;
use crate::cel::library::text_arg;
use std::fmt::Write;

/// Whether `byte` is written as it is: `A`–`Z`, `a`–`z`, `0`–`9` and `- _ . ! ~ * ' ( )`.
fn is_unreserved(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&byte)
}

pub(super) fn encode(_: &Md, args: &[Value]) -> Result<Value, String> {
    let mut encoded = String::new();
    for byte in text_arg(args, 0).bytes() {
        if is_unreserved(byte) {
            encoded.push(char::from(byte));
        } else {
            // Writing to a string doesn't fail.
            let _ = write!(encoded, "%{byte:02X}");
        }
    }
    Ok(Value::string(&encoded))
}

/// The characters `encode` gives: one for each byte written as it is, three for each other.
pub(super) fn encoded_size(args: &[Value]) -> usize {
    text_arg(args, 0)
        .bytes()
        .map(|byte| if is_unreserved(byte) { 1 } else { 3 })
        .fold(0, usize::saturating_add)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encoded(text: &str) -> (String, usize) {
        let args = [Value::string(text)];
        let render = Md::new(0, "en", "UTC", &());
        let value = encode(&render, &args).expect("encoded");
        (value.text(), encoded_size(&args))
    }

    #[test]
    fn it_encodes_as_javascript_does() {
        for (text, written) in [
            ("", ""),
            ("AZaz09-_.!~*'()", "AZaz09-_.!~*'()"),
            (
                " #$&+,/:;=?@[]",
                "%20%23%24%26%2B%2C%2F%3A%3B%3D%3F%40%5B%5D",
            ),
            ("\"%<>\\^`{|}", "%22%25%3C%3E%5C%5E%60%7B%7C%7D"),
            ("é", "%C3%A9"),
            ("€", "%E2%82%AC"),
            ("😀", "%F0%9F%98%80"),
            ("\n\u{7f}", "%0A%7F"),
        ] {
            assert_eq!(
                encoded(text),
                (written.to_string(), written.chars().count()),
                "{text}"
            );
        }
    }
}
