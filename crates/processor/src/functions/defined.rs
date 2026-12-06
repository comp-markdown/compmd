//! A function a fence defines (spec §7.9), as the catalog writes a function: one signature, from its header, and its
//! `doc` as what it gives.

use super::{Function, Kind, Param, signature};
use crate::tree::{FunctionDefinition, FunctionType};

/// The section of the spec that defines functions written in CompMD.
const SECTION: &str = "7.9";

/// The function `definition` defines, called as `called` (`slug`, `qrCode.wifiEscape`).
pub(crate) fn of_definition(called: &str, definition: &FunctionDefinition) -> Function {
    let header = &definition.signature;
    let params = header
        .params
        .iter()
        .map(|param| Param {
            name: param.name.clone(),
            ty: param.declared.name(),
        })
        .collect();
    let result = header
        .returns
        .as_ref()
        .map_or_else(|| "dyn".to_string(), FunctionType::name);
    Function {
        name: called.to_string(),
        kind: Kind::Defined,
        signatures: vec![signature(called, None, params, &result)],
        description: header.doc.clone().unwrap_or_default(),
        examples: Vec::new(),
        section: SECTION.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tree::Node;
    use crate::{ParseOptions, Processor};

    /// The first function fence of `text`.
    fn fence(text: &str) -> FunctionDefinition {
        let parsed = Processor::new("lib.comp.md", text).parse(&ParseOptions::default());
        parsed
            .tree()
            .children
            .iter()
            .find_map(|node| match node {
                Node::FunctionDefinition(function) => Some(function.clone()),
                _ => None,
            })
            .expect("a function fence")
    }

    #[test]
    fn a_defined_function_is_written_by_its_header_called_as_it_is_called() {
        let definition = fence(
            "```compmd function=wifiEscape\nparams:\n  text: string\n  marks: list<string>\nreturns: string\ndoc: Escapes a Wi-Fi code's fields.\n---\ntext\n```\n",
        );
        let function = of_definition("qrCode.wifiEscape", &definition);
        assert_eq!(function.kind, Kind::Defined);
        assert_eq!(function.section, "7.9");
        assert_eq!(function.description, "Escapes a Wi-Fi code's fields.");
        assert_eq!(
            function.signatures[0].written,
            "qrCode.wifiEscape(text: string, marks: list<string>) → string"
        );
        assert_eq!(function.examples, Vec::new());
    }

    #[test]
    fn a_header_without_returns_or_doc_gives_dyn_and_no_description() {
        let definition = fence("```compmd function=same\nparams:\n  x: int\n---\nx\n```\n");
        let function = of_definition("same", &definition);
        assert_eq!(function.signatures[0].written, "same(x: int) → dyn");
        assert_eq!(function.description, "");
    }
}
