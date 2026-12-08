use crate::validate::testing::codes_at;

#[test]
fn a_from_interpolates_neither_its_origin_nor_what_isnt_md_input_or_md_doc() {
    let text = "---\nhost: example.com\nmd:\n  data:\n    - from: \"https://{{md.doc.host}}/tides.json\"\n      as: tides\n    - from: \"./{{md.data.tides}}.csv\"\n      as: copy\n---\n";
    assert_eq!(
        codes_at(text),
        ["F031 5:24", "F031 7:18"],
        "at the paths: the URL's host, then `md.data`"
    );
}
