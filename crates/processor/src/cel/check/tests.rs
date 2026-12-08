//! What checking refuses that only a function's body or a document's own functions bring.

use crate::validate::testing::codes_at;

/// `text`'s diagnostics, each with its message.
fn messages(text: &str) -> Vec<String> {
    let processor = crate::testing::validated(text);
    processor
        .diagnostics()
        .iter()
        .map(|diagnostic| format!("{} {}", diagnostic.code, diagnostic.message))
        .collect()
}

#[test]
fn a_functions_body_reads_only_its_params_and_has_no_time_zone() {
    let found = messages(
        "```compmd function=titled\nreturns: string\n---\nmd.doc.title\n```\n\n```compmd function=hour\nparams:\n  at: timestamp\nreturns: int\n---\nat.getHours()\n```\n",
    );
    assert_eq!(found.len(), 2, "{found:?}");
    assert!(
        found[0].contains("a function's body reads only its params, not md"),
        "{found:?}"
    );
    assert!(
        found[1].contains("a function's body has no md.tz"),
        "{found:?}"
    );
}

#[test]
fn a_misspelt_call_names_the_documents_function_it_is_nearest() {
    let found = messages(
        "```compmd function=slug\nparams:\n  title: string\nreturns: string\n---\ntitle.lowerAscii()\n```\n\n:value[none]{of=(slg(\"Harbour\"))}\n",
    );
    assert!(
        found
            .iter()
            .any(|message| message.contains("unknown function 'slg'; did you mean 'slug'?")),
        "{found:?}"
    );
}

#[test]
fn a_transform_map_entry_building_a_record_gives_a_map_of_its_fields() {
    let text = "---\nports: [Oslo, Bergen]\nharbour: {name: Oslo, berths: 12}\n---\n\n:value[none]{of=(string(size(md.doc.ports.transformMapEntry(i, p, {\"port\": p}))))}\n\n:value[none]{of=(string(size(md.doc.ports.transformMapEntry(i, p, md.doc.harbour))))}\n";
    assert_eq!(codes_at(text), Vec::<String>::new());
}
