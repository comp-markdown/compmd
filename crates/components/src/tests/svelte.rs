//! What a Svelte component takes, read from what `$props()` gives; other languages aren't read.

use super::*;

#[test]
fn reads_what_props_is_given_typed_or_not() {
    assert_eq!(
        svelte(
            "<script>\n  let { title, icon = 'info', children, footer } = $props();\n</script>\n<h3>{title}</h3>"
        ),
        Some(Props {
            props: vec![
                prop("title"),
                defaulting(prop("icon"), "info".into()),
                prop("children"),
                prop("footer")
            ],
            rest: false
        })
    );
    let typed_script = "<script lang=\"ts\">\n  import type { Snippet } from 'svelte';\n  interface Props { value: number; children?: Snippet }\n  let { value, children }: Props = $props();\n</script>\n";
    assert_eq!(
        svelte(typed_script),
        Some(Props {
            props: vec![
                typed("value", PropType::Number),
                optional(typed("children", PropType::Slot))
            ],
            rest: false
        })
    );
}

#[test]
fn gives_no_props_for_a_component_without_props_and_none_for_one_it_cant_read() {
    assert_eq!(svelte("<p>static</p>"), Some(Props::default()));
    assert_eq!(
        svelte("<script>let x = 1;\nlet y = other();</script>"),
        Some(Props::default())
    );
    assert_eq!(
        svelte("<script>let { a } = $props();"),
        None,
        "never closed"
    );
    assert_eq!(
        svelte("<script>let { a } = $props(;</script>"),
        None,
        "a script that doesn't parse"
    );
    assert_eq!(
        svelte("<script>let props = $props();</script>"),
        None,
        "an untyped props object"
    );
    assert_eq!(
        ComponentReader.props(Language::Js, "export default () => null;"),
        None
    );
    assert_eq!(
        ComponentReader.props(Language::Ts, "export default () => null;"),
        None
    );
}
