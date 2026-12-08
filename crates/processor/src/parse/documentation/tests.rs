use crate::validate::testing::codes_at;

#[test]
fn documentation_keys_of_the_wrong_kind_are_w127_and_ignored() {
    let text = "```compmd component=chip\nparams:\n  src: {type: string, accept: [image/png]}\n  photo: {type: file, read: often, accept: image}\ncategory: Big Ones\nkeywords: 3\nexamples: 4\n---\nChip.\n```\n";
    assert_eq!(
        codes_at(text),
        [
            "W127 3:31",
            "W127 4:44",
            "W127 4:29",
            "W127 7:11",
            "W127 5:11",
            "W127 6:11"
        ]
    );
}

#[test]
fn a_category_is_lowercase_words_joined_by_dashes() {
    let text = "```compmd component=chip\ncategory: music-2\nkeywords: [tag, label]\nexamples: [\":: chip[A]\"]\n---\nChip.\n```\n";
    assert_eq!(codes_at(text), Vec::<String>::new());
}
