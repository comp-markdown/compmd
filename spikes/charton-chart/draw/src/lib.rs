//! charton's JSON spec (a subset of Vega-Lite v5) drawn as SVG, for a pack's module to call as WebAssembly.
//!
//! The module's caller writes the spec's UTF-8 into memory from [`alloc`], calls [`draw`], and reads the SVG (or the
//! error's text) at [`output_ptr`] for [`output_len`] bytes.

use charton::core::conversion::IntoLayered;
use charton::spec::{from_json, inline_dataset_of, lower, validate_with_data};

/// The SVG of the chart `spec` describes, `width` by `height` pixels, or every problem charton found in it.
///
/// # Errors
///
/// The spec's problems, one a line: its JSON, its fields, or its data.
pub fn svg_of(spec: &str, width: u32, height: u32) -> Result<String, String> {
    let lines = |errors: Vec<charton::spec::SpecError>| errors.iter().map(|error| error.message.clone()).collect::<Vec<_>>().join("\n");
    let spec = from_json(spec).map_err(lines)?;
    let data = inline_dataset_of(&spec).map_err(|error| error.to_string())?.ok_or("the spec has no data.values")?;
    let problems = validate_with_data(&spec, &data);
    if !problems.is_empty() {
        return Err(lines(problems));
    }
    lower(&spec, data).map_err(lines)?.with_size(width, height).to_svg().map_err(|error| error.to_string())
}

static mut OUTPUT: Vec<u8> = Vec::new();

/// A buffer of `len` bytes for the caller to write a spec into; [`draw`] frees it.
#[unsafe(no_mangle)]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buffer = Vec::<u8>::with_capacity(len);
    let ptr = buffer.as_mut_ptr();
    std::mem::forget(buffer);
    ptr
}

/// Draws the spec in the `len` bytes at `ptr` (from [`alloc`], freed here): 0 with the SVG as the output, 1 with the
/// error's text.
///
/// # Safety
///
/// `ptr` came from `alloc(len)`, and its `len` bytes were written.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn draw(ptr: *mut u8, len: usize, width: u32, height: u32) -> u32 {
    // SAFETY: the caller's contract above: `alloc(len)` made this buffer and the caller filled it.
    let bytes = unsafe { Vec::from_raw_parts(ptr, len, len) };
    let (status, text) = match String::from_utf8(bytes) {
        Ok(spec) => match svg_of(&spec, width, height) {
            Ok(svg) => (0, svg),
            Err(problem) => (1, problem),
        },
        Err(_) => (1, "the spec isn't UTF-8".to_owned()),
    };
    // SAFETY: WebAssembly runs this module on one thread, and the output is read before the next call.
    unsafe { OUTPUT = text.into_bytes() };
    status
}

/// Where the last [`draw`]'s output starts.
#[unsafe(no_mangle)]
pub extern "C" fn output_ptr() -> *const u8 {
    // SAFETY: as in `draw`: one thread, no call in between.
    unsafe { (*std::ptr::addr_of!(OUTPUT)).as_ptr() }
}

/// The last [`draw`]'s output's length in bytes.
#[unsafe(no_mangle)]
pub extern "C" fn output_len() -> usize {
    // SAFETY: as in `draw`: one thread, no call in between.
    unsafe { (*std::ptr::addr_of!(OUTPUT)).len() }
}

#[cfg(test)]
mod tests {
    use super::svg_of;

    #[test]
    fn draws_a_spec_as_svg() {
        let spec = r#"{"data": {"values": [{"g": "a", "v": 1}, {"g": "b", "v": 2}]}, "mark": "bar", "encoding": {"x": {"field": "g"}, "y": {"field": "v"}}}"#;
        assert!(svg_of(spec, 300, 200).unwrap().starts_with("<svg"));
    }

    #[test]
    fn draws_every_chart_of_the_gallery() {
        let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../gallery");
        let mut failures = Vec::new();
        for entry in std::fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if let Err(problem) = svg_of(&std::fs::read_to_string(&path).unwrap(), 400, 300) {
                failures.push(format!("{}: {problem}", path.display()));
            }
        }
        failures.sort();
        assert!(failures.is_empty(), "{}", failures.join("\n"));
    }

    #[test]
    fn names_a_missing_field() {
        let spec = r#"{"data": {"values": [{"g": "a"}]}, "mark": "bar", "encoding": {"x": {"field": "g"}, "y": {"field": "v"}}}"#;
        assert!(svg_of(spec, 300, 200).unwrap_err().contains('v'));
    }
}
