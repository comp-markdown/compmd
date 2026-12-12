//! The controls a box can have, its `controls` param (spec §9.2), and how the expanded tree writes them: a list, in the
//! order the spec gives (spec §12.3).

use crate::cel::Value;
use crate::named::named;
use crate::tree::{ParamValue, StringPart};

named! {
    /// A button on a box that changes how a reader sees what the box holds. Listed in the order the expanded tree
    /// writes them.
    pub enum Control {
        /// Zooming in, out and to fit, and panning a view larger than the box.
        Zoom = "zoom",
        /// Showing the box over the whole window, and back.
        Expand = "expand",
    }
}

/// What W131 says: `zoom` on a box without the `zoom` control (spec §9.2).
pub(crate) const ZOOM_WITHOUT_CONTROL: &str = "`zoom` says where the `zoom` control's view starts, and this box hasn't that control; add `controls` or `controls=zoom`";

/// The controls named by `text`, a list of them as `controls` takes it (`"zoom expand"`), in the order the expanded tree
/// writes them; `None` unless it names one or more, each a control, none twice.
///
/// ```
/// use compmd::controls::{Control, listed};
///
/// assert_eq!(listed("expand zoom"), Some(vec![Control::Zoom, Control::Expand]));
/// assert_eq!(listed("zoom zoom"), None);
/// assert_eq!(listed("pan"), None);
/// ```
#[must_use]
pub fn listed(text: &str) -> Option<Vec<Control>> {
    let mut controls = Vec::new();
    for word in text.split_whitespace() {
        let control = Control::from_name(word)?;
        if controls.contains(&control) {
            return None;
        }
        controls.push(control);
    }
    controls.sort_by_key(|control| Control::ALL.iter().position(|known| known == control));
    (!controls.is_empty()).then_some(controls)
}

/// The controls a `controls` param's value gives: every one for the flag or `true`, none for `false`, those a list
/// names; `None` for a value that is none of these, which validating has refused.
pub(crate) fn controls_of(value: &Value) -> Option<Vec<Control>> {
    match value {
        Value::Bool(true) => Some(Control::ALL.to_vec()),
        Value::Bool(false) => Some(Vec::new()),
        _ => of_text(&value.written().ok().flatten()?),
    }
}

/// The controls a `controls` param gives as it is written; `None` for an expression, or a string with interpolations,
/// which `controls` doesn't take, or a value that names none.
pub(crate) fn of_written(value: &ParamValue) -> Option<Vec<Control>> {
    match value {
        ParamValue::Flag => Some(Control::ALL.to_vec()),
        ParamValue::Bare(text) => of_text(text),
        ParamValue::String(parts) => {
            let text: Option<String> = parts
                .iter()
                .map(|part| match part {
                    StringPart::Text(text) => Some(text.value.as_str()),
                    StringPart::Interpolation(_) => None,
                })
                .collect();
            of_text(&text?)
        }
        _ => None,
    }
}

/// The controls `text` gives: `true`, `false`, or a list of them.
fn of_text(text: &str) -> Option<Vec<Control>> {
    match text.trim() {
        "true" => Some(Control::ALL.to_vec()),
        "false" => Some(Vec::new()),
        text => listed(text),
    }
}

/// `controls` as the expanded tree writes it: the list of their names.
pub(crate) fn written(controls: &[Control]) -> Value {
    Value::list(
        controls
            .iter()
            .map(|control| Value::string(control.name()))
            .collect(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_flag_or_true_is_every_control_and_false_none() {
        assert_eq!(controls_of(&Value::Bool(true)), Some(Control::ALL.to_vec()));
        assert_eq!(
            controls_of(&Value::string("true")),
            Some(Control::ALL.to_vec())
        );
        assert_eq!(controls_of(&Value::string("false")), Some(Vec::new()));
        assert_eq!(controls_of(&Value::Bool(false)), Some(Vec::new()));
        assert_eq!(
            controls_of(&Value::string("expand")),
            Some(vec![Control::Expand])
        );
        assert_eq!(controls_of(&Value::string("")), None);
        assert_eq!(
            controls_of(&Value::string("zoom zoom")),
            None,
            "a control twice"
        );
        assert_eq!(controls_of(&Value::Double(1.0)), None);
    }

    #[test]
    fn a_written_value_gives_its_controls() {
        let quoted = |text: &str, interpolated: bool| {
            let mut parts = vec![StringPart::Text(crate::tree::Literal {
                value: text.into(),
                ..Default::default()
            })];
            if interpolated {
                parts.push(StringPart::Interpolation(
                    crate::tree::Interpolation::default(),
                ));
            }
            ParamValue::String(parts)
        };
        assert_eq!(of_written(&ParamValue::Flag), Some(Control::ALL.to_vec()));
        assert_eq!(
            of_written(&ParamValue::Bare("false".into())),
            Some(Vec::new())
        );
        assert_eq!(
            of_written(&quoted("expand zoom", false)),
            Some(Control::ALL.to_vec())
        );
        assert_eq!(of_written(&quoted("zoom", true)), None);
        assert_eq!(of_written(&ParamValue::Expr("x".into())), None);
    }

    #[test]
    fn the_tree_writes_their_names_in_order() {
        let written = written(&[Control::Zoom, Control::Expand]).to_json();
        assert_eq!(written, serde_json::json!(["zoom", "expand"]));
    }
}
