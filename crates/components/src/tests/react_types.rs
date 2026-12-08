//! The types a React component's props are given in TypeScript: the props a type lists, and the type of each.

use super::*;

#[test]
fn takes_the_types_a_type_literal_an_interface_or_an_alias_states() {
    let source = [
        "import type { ReactNode } from 'react';",
        "interface Props { title: string; count?: number; tone: 'info' | 'warn'; open: boolean | undefined; footer: ReactNode; meta: object }",
        "const Card = ({ title }: Props) => null;",
        "export default Card;",
    ]
    .join("\n");
    assert_eq!(
        react(&source, true),
        Some(Props {
            props: vec![
                typed("title", PropType::String),
                optional(typed("count", PropType::Number)),
                typed(
                    "tone",
                    PropType::Enum {
                        members: vec!["info".into(), "warn".into()]
                    }
                ),
                typed("open", PropType::Boolean),
                typed("footer", PropType::Slot),
                prop("meta"),
            ],
            rest: false,
        })
    );
    assert_eq!(
        names(react(
            "type P = { a: string } & { b: number };\nexport default function X(props: P) { return null; }",
            true
        )),
        Some(vec!["a".into(), "b".into()])
    );
}

#[test]
fn reads_the_other_types_it_knows_and_leaves_the_rest_untyped() {
    let source = "export const size = 2;\nexport interface Props { a: (string); b: 'x'; c: true | false; d: null | number; e: React.ReactNode; f: JSX.Element; g: 1 | 2; h: Array<string>; i: 'x' | 1; j: 3; k: 'x' | number }\nexport default function Card(props: Props) { return null; }";
    assert_eq!(
        react(source, true).map(|props| props.props),
        Some(vec![
            typed("a", PropType::String),
            typed(
                "b",
                PropType::Enum {
                    members: vec!["x".into()]
                }
            ),
            typed("c", PropType::Boolean),
            typed("d", PropType::Number),
            typed("e", PropType::Slot),
            typed("f", PropType::Slot),
            prop("g"),
            prop("h"),
            prop("i"),
            prop("j"),
            prop("k"),
        ])
    );
    let alias = "export type Props = ({ a: string });\nexport const Card = (props: Props) => null;\nexport default Card;";
    assert_eq!(names(react(alias, true)), Some(vec!["a".into()]));
}

#[test]
fn a_type_whose_props_it_cant_list_gives_none() {
    let function = |declarations: &str, props: &str| {
        format!("{declarations}\nexport default function X(props: {props}) {{ return null; }}")
    };
    for (source, why) in [
        (
            function("interface P<T> { a: T }", "P<string>"),
            "a generic type",
        ),
        (
            function(
                "interface Base { a: string }\ninterface P extends Base { b: string }",
                "P",
            ),
            "an interface that extends another",
        ),
        (
            function("interface P { [key: string]: string }", "P"),
            "an index signature",
        ),
        (
            function("interface P { 1: string }", "P"),
            "a number for a key",
        ),
        (function("", "Missing"), "a type the file doesn't declare"),
        (
            function("declare namespace Ns { interface P { a: string } }", "Ns.P"),
            "a type of a namespace",
        ),
    ] {
        assert_eq!(react(&source, true), None, "{why}");
    }
}
