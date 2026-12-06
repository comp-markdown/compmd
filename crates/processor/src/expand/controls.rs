//! A box's controls in the expanded tree (spec §9.2, §12.3): a rendered code block's by default, none on an inline box,
//! and `controls` written as the list of them.

use super::components::Kind;
use super::params::Out;
use crate::cel::Value;
use crate::controls;
use crate::validate::universal::Universal;

/// `fence`, the params under a use's own, with the controls the use's form gives its box: every one for a code block
/// a code renderer draws, unless its fence says otherwise (spec §7.7); none for an inline use, whatever its fence says
/// (W130).
pub(super) fn under_the_use(mut fence: Vec<Out>, kind: Kind) -> Vec<Out> {
    let key = Universal::Controls.name();
    match kind {
        Kind::Code(code) if code.info.as_ref().is_some_and(|info| info.render.draws()) => {
            if !fence.iter().any(|out| out.key == key) {
                fence.insert(
                    0,
                    Out {
                        key: key.to_string(),
                        breakpoint: None,
                        value: Value::Bool(true),
                        input: None,
                    },
                );
            }
        }
        Kind::Inline(_) => fence.retain(|out| out.key != key),
        Kind::Container(_) | Kind::Leaf(_) | Kind::Code(_) => {}
    }
    fence
}

/// `out` as the expanded tree writes it: `controls` as the list of the controls it gives (spec §12.3).
pub(super) fn written(mut out: Out) -> Out {
    if out.key == Universal::Controls.name() {
        out.value = controls::written(&controls::of(&out.value).unwrap_or_default());
    }
    out
}
