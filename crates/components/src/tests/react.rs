//! What a React component takes, read from its default export.

use super::*;

#[test]
fn reads_the_names_a_default_export_destructures_and_a_rest() {
    assert_eq!(
        react(
            "export default function Badge({ label, tone = 'info', ...more }) { return null; }",
            false
        ),
        Some(Props {
            props: vec![prop("label"), defaulting(prop("tone"), "info".into())],
            rest: true
        })
    );
    assert_eq!(
        react("export default () => null;", false),
        Some(Props::default())
    );
    assert_eq!(
        names(react("export default (({ a, 'b-c': b }) => null);", false)),
        Some(vec!["a".into(), "b-c".into()])
    );
    assert_eq!(
        names(react(
            "export default function ({ a }) { return null; }",
            false
        )),
        Some(vec!["a".into()])
    );
}

#[test]
fn a_default_export_by_name_is_the_function_or_variable_the_file_declares() {
    let declared = "function Other({ b }) { return null; }\nfunction Badge({ a }) { return null; }\nexport default Badge;";
    assert_eq!(names(react(declared, false)), Some(vec!["a".into()]));
    let exported = "export function Badge({ a }) { return null; }\nexport default Badge;";
    assert_eq!(names(react(exported, false)), Some(vec!["a".into()]));
    let other_export = "export function Other({ b }) { return null; }\nexport class Kept {}\nexport const Badge = function ({ a }) { return null; };\nexport default Badge;";
    assert_eq!(names(react(other_export, false)), Some(vec!["a".into()]));
}

#[test]
fn a_default_makes_a_prop_optional_with_its_value_when_it_is_a_literal() {
    let source = "interface Props { size: number; label: string; open: boolean; note: string; step: number; ratio: number; tag: string }\nexport default function Badge({ size = 3, label = `Hi`, open = false, note = make(), step = -(2), ratio = 0.5, tag }: Props) { return null; }";
    assert_eq!(
        react(source, true).map(|props| props.props),
        Some(vec![
            defaulting(typed("size", PropType::Number), 3.into()),
            defaulting(typed("label", PropType::String), "Hi".into()),
            defaulting(typed("open", PropType::Boolean), false.into()),
            optional(typed("note", PropType::String)),
            defaulting(typed("step", PropType::Number), (-2).into()),
            defaulting(typed("ratio", PropType::Number), 0.5.into()),
            typed("tag", PropType::String),
        ])
    );
    // A computed key's default, which no prop's name is, gives nothing.
    let computed = "export default function X({ [k]: a = 1, b }: { b: string }) { return null; }";
    assert_eq!(
        react(computed, true).map(|props| props.props),
        Some(vec![typed("b", PropType::String)])
    );
    // A template with expressions, and a negated name, are no literals.
    let other =
        "export default function Badge({ a = `x${y}`, b = -c, [k]: d = 1 }) { return null; }";
    assert_eq!(react(other, false), None, "a computed key");
    let other = "export default function Badge({ a = `x${y}`, b = -c }) { return null; }";
    assert_eq!(
        react(other, false).map(|props| props.props),
        Some(vec![optional(prop("a")), optional(prop("b"))])
    );
}

#[test]
fn cant_read_what_it_doesnt_see() {
    assert_eq!(
        react("export function Badge() { return null; }", false),
        None,
        "no default export"
    );
    assert_eq!(
        react(
            "export default memo(function Badge({ a }) { return null; });",
            false
        ),
        None,
        "a wrapped one"
    );
    assert_eq!(
        react(
            "export default function Badge(props) { return null; }",
            false
        ),
        None,
        "an untyped props object"
    );
    assert_eq!(
        react(
            "export default function Badge({ [key]: a }) { return null; }",
            false
        ),
        None,
        "a computed key"
    );
    assert_eq!(react("export default Missing;", false), None);
    assert_eq!(
        react("let Badge, Other = 1;\nexport default Badge;", false),
        None,
        "a variable without a value"
    );
    assert_eq!(
        react("export default function (", false),
        None,
        "can't be parsed"
    );
}
