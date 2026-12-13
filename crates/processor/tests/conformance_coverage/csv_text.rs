//! CSV as the spec reads it (§8.6, RFC 4180), for the traceability matrix's data files.

/// `header` and `rows` as CSV, a line each. A field holding a comma, a quote or a line break is quoted, its quotes
/// doubled.
pub(crate) fn csv(header: &[&str], rows: &[Vec<String>]) -> String {
    let mut text = line(header.iter().copied());
    for row in rows {
        text.push_str(&line(row.iter().map(String::as_str)));
    }
    text
}

fn line<'a>(fields: impl Iterator<Item = &'a str>) -> String {
    let fields: Vec<String> = fields.map(field).collect();
    format!("{}\n", fields.join(","))
}

fn field(text: &str) -> String {
    if text.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", text.replace('"', "\"\""))
    } else {
        text.to_owned()
    }
}

#[test]
fn a_field_with_a_comma_or_a_quote_is_quoted() {
    let rows = vec![vec![
        "a, b".to_owned(),
        "say \"hi\"".to_owned(),
        "plain".to_owned(),
    ]];
    assert_eq!(
        csv(&["x", "y", "z"], &rows),
        "x,y,z\n\"a, b\",\"say \"\"hi\"\"\",plain\n"
    );
}
