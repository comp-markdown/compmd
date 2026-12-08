//! A use's box controls (spec §9.2): W130 for `controls` on an inline box, which has no corner to put them in, and W131
//! for `zoom` on a box without the `zoom` control. Whether a box is an image box, which has the `zoom` control by
//! default, is told by what it holds once expanded, so expanding reports W131 for those boxes.

use super::param_at;
use crate::controls::{self, Control};
use crate::diagnostic::Code;
use crate::reserved::Keyword;
use crate::resolve::{Binding, Body, Component};
use crate::tree::Param;
use crate::validate::Checker;
use crate::validate::universal::Universal;

/// How a use's box is laid out, which decides the controls it can have and has by default.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(in crate::validate) enum UseBox {
    /// In a line of text: no controls.
    Inline,
    /// A block: the controls it, or its definition fence, asks for; an image box's every one unless it says otherwise
    /// (spec §9.2).
    Block,
    /// A code block a code renderer draws: every control unless it says otherwise (spec §7.7).
    Drawing,
    /// A code block a code renderer would draw, shown as its source (`render=source`): the controls it, or its
    /// renderer's fence, asks for.
    Source,
}

impl<'r> Checker<'r, '_> {
    /// W130 for each `controls` given to an inline use of the component `name`, treated as absent; W131 for a `zoom`
    /// given to a use whose box hasn't the `zoom` control. No signature declares either (F013), so they are the box's.
    pub(in crate::validate) fn box_controls(
        &mut self,
        name: &str,
        params: &'r [Param],
        use_box: UseBox,
    ) {
        let resolved = self.resolved;
        let Some(Binding::Component(id, _)) = resolved.document(self.id).names.get(name) else {
            return;
        };
        let component = resolved.component(*id);
        if use_box == UseBox::Inline {
            for param in written(params, Universal::Controls) {
                self.report(
                    Code::W130,
                    param_at(param),
                    "an inline box has no corner to put controls in; `controls` is ignored",
                );
                self.refuse_param(param);
            }
        }
        let Some(zoom) = written(params, Universal::Zoom).next() else {
            return;
        };
        if zooms(component, params, use_box) == Some(false) {
            self.report(Code::W131, param_at(zoom), controls::ZOOM_WITHOUT_CONTROL);
        }
    }
}

/// The params of `params` named as `universal`.
fn written(params: &[Param], universal: Universal) -> impl Iterator<Item = &Param> {
    params
        .iter()
        .filter(move |param| param.key.as_deref() == Some(universal.name()))
}

/// Whether a use of `component` given `params` has the `zoom` control: the use's `controls`, else its fence's, else
/// what its box has by default; `None` when a `controls` it has is written so that it can't tell, which is reported
/// where it is written, or when its box is an image box only if what it holds expands to one image, which expanding
/// tells and reports.
fn zooms(component: &Component, params: &[Param], use_box: UseBox) -> Option<bool> {
    if use_box == UseBox::Inline {
        return Some(false);
    }
    let last = |params: &'_ [Param]| {
        written(params, Universal::Controls)
            .last()
            .map(|param| param.value.clone())
    };
    match last(params).or_else(|| last(&component.fence)) {
        Some(value) => {
            controls::of_written(&value).map(|controls| controls.contains(&Control::Zoom))
        }
        None => match use_box {
            UseBox::Drawing => Some(true),
            UseBox::Block if may_be_image_box(component) => None,
            UseBox::Block | UseBox::Source | UseBox::Inline => Some(false),
        },
    }
}

/// Whether a block use of `component` has a box that can be an image box (spec §9.2): `box`'s, or a `compmd`
/// component's that isn't `display=contents`.
fn may_be_image_box(component: &Component) -> bool {
    match component.body {
        Body::Compmd(_) => !component.is_contents(),
        _ => component.keyword() == Some(Keyword::Box),
    }
}

#[cfg(test)]
mod tests;
