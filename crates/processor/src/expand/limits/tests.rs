use super::*;
use crate::testing::{codes_at, expanded};

/// Five ports, each listed with an `each`.
const PORTS: &str = "---\nports: [Oslo, Bergen, Tromsø, Bodø, Ålesund]\n---\n\n::: each {in=(md.doc.ports) as=port join=list}\n- **{{port}}**\n::: /each\n";

#[test]
fn what_one_expansion_spent_is_taken_from_the_next_ones_limits() {
    let options = Options {
        limit: 10,
        work: 5,
        ..Options::default()
    };
    let used = LimitUsage { made: 4, worked: 2 } + LimitUsage { made: 8, worked: 1 };
    assert_eq!(
        used,
        LimitUsage {
            made: 12,
            worked: 3
        }
    );
    let after = options.after(used);
    assert_eq!((after.limit, after.work), (0, 2));
}

#[test]
fn an_each_past_the_work_limit_is_f034_at_the_each_and_renders_its_fallback() {
    let options = Options {
        work: 3,
        ..Options::default()
    };
    let processor = expanded(PORTS, &options);
    assert_eq!(codes_at(&processor), ["F034 5:1"]);
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(!tree.contains("Oslo"), "{tree}");
}

#[test]
fn an_expansion_past_the_node_limit_is_f034_once() {
    let options = Options {
        limit: 6,
        ..Options::default()
    };
    let text =
        format!("{PORTS}\n::: each {{in=(md.doc.ports) as=port}}\n{{{{port}}}}\n::: /each\n");
    let processor = expanded(&text, &options);
    assert_eq!(codes_at(&processor), ["F034 5:1"]);
}

#[test]
fn nodes_made_outside_any_expansion_never_stop() {
    let options = Options {
        limit: 1,
        ..Options::default()
    };
    let processor = expanded("One.\n\nTwo.\n\nThree.\n", &options);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
}
