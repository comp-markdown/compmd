//! A box's controls in the expanded tree (spec §9.2, §12.3): a rendered code block's and an image box's by default,
//! none on an inline box, and `controls` written as the list of them. Whether a box is an image box is told by what it
//! holds once expanded, so W131 for a `box`, or a `compmd` component's box, that writes no `controls` is reported here.

use super::Expander;
use super::components::Kind;
use super::env::Env;
use super::image_box::is_image_box;
use super::params::{Out, key_of};
use crate::cel::Value;
use crate::controls::{self, Control};
use crate::diagnostic::Code;
use crate::expanded;
use crate::tree::{Param, start_of};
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
                        destination: None,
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
        out.value = controls::written(&controls::controls_of(&out.value).unwrap_or_default());
    }
    out
}

impl<'r> Expander<'r> {
    /// `params`, a block box's, with an image box's controls (spec §9.2): every one when it holds `children`, one
    /// image, and neither it nor its definition fence writes `controls`. A box that writes none and isn't an image box
    /// has none, so the `zoom` its use gives, among `given`, is W131.
    pub(super) fn box_controls(
        &mut self,
        mut params: Vec<expanded::Param>,
        children: &[expanded::Node],
        given: &[&'r Param],
        env: &Env<'r>,
    ) -> Vec<expanded::Param> {
        let key = Universal::Controls.name();
        if params.iter().any(|param| param.key == key) {
            return params;
        }
        if is_image_box(children) {
            let every = controls::written(Control::ALL).to_json();
            params.insert(
                0,
                expanded::Param {
                    key: key.to_string(),
                    breakpoint: None,
                    value: every,
                    input: None,
                    destination: None,
                },
            );
        } else if let Some(zoom) = given
            .iter()
            .find(|param| key_of(param) == Universal::Zoom.name())
        {
            self.report(
                Code::W131,
                env,
                start_of(zoom.position),
                controls::ZOOM_WITHOUT_CONTROL,
            );
        }
        params
    }
}
