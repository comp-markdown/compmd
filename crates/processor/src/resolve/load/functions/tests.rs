use super::*;
use crate::testing::validated_beside;

/// Each diagnostic of `text`, validated beside `files`, as its code and where it starts: `F013 1:20`.
fn codes_at(text: &str, files: &[(&str, &str)]) -> Vec<String> {
    crate::testing::codes_at(&validated_beside(text, files))
}

/// Functions of the shared test file `text.comp.md`: `shout` and `upper` exported, `whisper` not.
const TEXT_FUNCTIONS: &str = "---\nmd:\n  export:\n    functions: [shout, upper, missing]\n---\n\n```compmd function=shout\nparams:\n  text: string\nreturns: string\n---\nupper(text) + \"!\"\n```\n\n```compmd function=upper\nparams:\n  text: string\nreturns: string\n---\ntext.upperAscii()\n```\n\n```compmd function=whisper\nparams:\n  text: string\nreturns: string\n---\ntext.lowerAscii()\n```\n";

#[test]
fn a_namespace_is_its_source_in_lower_camel_case() {
    assert_eq!(lower_camel_case("qr-code"), "qrCode");
    assert_eq!(lower_camel_case("text"), "text");
    assert_eq!(lower_camel_case("a.b_c-d"), "aBCD");
    assert_eq!(lower_camel_case("kit-2"), "kit-2");
    assert_eq!(document_stem("./lib/text-functions.comp.md"), "text");
    assert_eq!(document_stem("dates.comp.md"), "dates");
    assert!(is_identifier("qrCode"));
    assert!(!is_identifier("kit-2"));
    assert!(!is_identifier(""));
}

#[test]
fn a_function_is_named_in_lower_camel_case_and_not_as_cel_names_it() {
    assert_eq!(name_refusal("wifiEscape"), None);
    assert!(name_refusal("WifiEscape").is_some());
    assert!(name_refusal("wifi_escape").is_some());
    assert!(reserved_function_name("int").is_some());
    assert!(reserved_function_name("size").is_some());
    assert!(reserved_function_name("contains").is_some());
    assert!(reserved_function_name("has").is_some());
    assert!(reserved_function_name("map").is_some());
    assert!(reserved_function_name("md").is_some());
    assert_eq!(reserved_function_name("slug"), None);
}

#[test]
fn a_body_location_counts_from_where_the_body_starts() {
    let at = Location::new(10, 3);
    assert_eq!(body_location(at, "a +\nb", 0), Location::new(10, 3));
    assert_eq!(body_location(at, "a +\nb", 4), Location::new(11, 3));
}

#[test]
fn a_function_is_defined_once_with_a_name_and_a_header_that_are_sound() {
    let text = "```compmd function=size\nreturns: int\n---\n1\n```\n\n```compmd function=Shout\nreturns: string\n---\n\"!\"\n```\n\n```compmd function=echo\nreturns: string\n---\n\"a\"\n```\n\n```compmd function=echo\nreturns: string\n---\n\"b\"\n```\n\n```compmd function=wordy\nslots: [body]\n---\n\"w\"\n```\n\n```compmd function=escape signature\nreturns: string\n```\n\n```compmd function=since\nparams:\n  day: dat\nreturns: string\n---\nstring(day)\n```\n";
    assert_eq!(
        codes_at(text, &[]),
        [
            "F013 1:20",
            "F009 7:20",
            "F013 19:20",
            "F009 26:1",
            "F009 25:1",
            "F009 31:27",
            "F037 37:8",
        ],
        "`wordy` has slots and no `returns`"
    );
}

#[test]
fn a_functions_body_calls_only_the_md_functions_a_pure_expression_may() {
    let text = "```compmd function=search\nparams:\n  q: string\nreturns: string\n---\n\"?q=\" + md.encodeUriComponent(q)\n```\n\n```compmd function=stamp\nreturns: string\n---\nstring(md.today())\n```\n";
    assert_eq!(
        codes_at(text, &[]),
        ["F024 12:11"],
        "`md.today()` reads the render"
    );
}

#[test]
fn a_functions_body_parses_gives_its_type_and_never_leads_back_to_it() {
    let text = "```compmd function=broken\nreturns: int\n---\n1 +\n```\n\n```compmd function=wrong\nreturns: int\n---\n\"one\"\n```\n\n```compmd function=again\nreturns: int\n---\nagain()\n```\n\n```compmd function=ping\nreturns: int\n---\npong()\n```\n\n```compmd function=pong\nreturns: int\n---\nping() + 1\n```\n";
    assert_eq!(
        codes_at(text, &[]),
        [
            "F024 4:4",
            "F024 10:1",
            "F039 16:1",
            "F039 28:1",
            "F024 22:1"
        ],
        "`ping` calls `pong`, which the cycle leaves undefined"
    );
}

#[test]
fn an_import_takes_the_functions_it_names_that_the_document_exports() {
    let text = "---\nhost: ana\nmd:\n  import:\n    - from: ./text.comp.md\n      functions: [shout, whisper]\n---\n\n:value[host]{of=(text.shout(md.doc.host))}\n";
    assert_eq!(
        codes_at(text, &[("text.comp.md", TEXT_FUNCTIONS)]),
        ["F021 6:26"],
        "`whisper` isn't exported; `missing`, exported but not defined, is ignored"
    );
}

#[test]
fn every_function_an_import_takes_is_under_its_namespace() {
    let text = "---\nhost: ana\nmd:\n  import:\n    - from: ./text.comp.md\n      functions: \"*\"\n      as: words\n---\n\n:value[host]{of=(words.upper(md.doc.host))} :value[host]{of=(words.whisper(md.doc.host))} :value[host]{of=(words.qqqqqqqqqq(md.doc.host))}\n";
    assert_eq!(
        codes_at(text, &[("text.comp.md", TEXT_FUNCTIONS)]),
        ["F024 10:68", "F024 10:114"],
        "only what it exports, and a name near none of them"
    );
}

#[test]
fn an_import_named_as_an_extension_leaves_it_the_functions_the_import_lacks() {
    let text = "---\nmd:\n  import:\n    - from: ./text.comp.md\n      functions: \"*\"\n      as: strings\n---\n\n:value[x]{of=(strings.upper(\"a\") + strings.quote(\"b\"))} :value[y]{of=(strings.zzzz(\"c\"))}\n";
    let processor = validated_beside(text, &[("text.comp.md", TEXT_FUNCTIONS)]);
    let said: Vec<(String, String)> = processor
        .diagnostics()
        .iter()
        .map(|diagnostic| (diagnostic.code.to_string(), diagnostic.message.clone()))
        .collect();
    assert_eq!(
        said,
        [(
            "F024".to_owned(),
            "unknown function 'strings.zzzz'".to_owned()
        )],
        "`strings.quote` is CEL's"
    );
}

#[test]
fn a_namespace_is_an_identifier_neither_reserved_nor_given_before() {
    let text = "---\nmd:\n  import:\n    - from: ./text.comp.md\n      functions: \"*\"\n      as: 2x\n    - from: ./kit-2.comp.md\n      functions: \"*\"\n    - from: ./text.comp.md\n      functions: \"*\"\n      as: int\n    - from: ./text.comp.md\n      functions: \"*\"\n    - from: ./text.comp.md\n      functions: \"*\"\n---\n";
    assert_eq!(
        codes_at(
            text,
            &[
                ("text.comp.md", TEXT_FUNCTIONS),
                ("kit-2.comp.md", TEXT_FUNCTIONS)
            ]
        ),
        ["F009 6:11", "F009 7:13", "F013 11:11", "F023 14:13"]
    );
}

#[test]
fn a_component_file_exports_no_function() {
    let text = "---\nmd:\n  import:\n    - from: ./chart.jsx\n      functions: [plot]\n---\n";
    assert_eq!(
        codes_at(text, &[("chart.jsx", "export default () => null;\n")]),
        ["F021 5:19"]
    );
}

#[test]
fn a_definitions_param_named_as_a_namespace_is_told_its_calls_go_to_the_namespace() {
    let text = "---\nmd:\n  import:\n    - from: ./text.comp.md\n      functions: \"*\"\n---\n\n```compmd component=card\nparams:\n  text: string\n---\n{{text}}\n```\n";
    assert_eq!(
        codes_at(text, &[("text.comp.md", TEXT_FUNCTIONS)]),
        ["W132 8:1"]
    );
}
