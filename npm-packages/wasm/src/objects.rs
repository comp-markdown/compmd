//! A host's objects (spec §8.6), read by a JavaScript function, as the processor's `Objects`: the host's
//! `objectField`, wrapped by `src/object-field-json.ts` so its answer crosses as JSON text (`host_data::field_of`).

use crate::host_data::field_of;
use compmd::host::{Objects, ReadError};
use serde_json::Value as Json;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
extern "C" {
    /// A host's `objectField`, wrapped: what it gives for a field of an object, as JSON text, `{"value": …}`, `{}`
    /// when unset, or `{"error": "…"}` when it couldn't read it.
    #[wasm_bindgen(typescript_type = "(type: string, id: string, field: string) => string")]
    pub type ObjectFieldJson;

    /// Calls it.
    #[wasm_bindgen(method, structural, js_name = call)]
    fn call(this: &ObjectFieldJson, this_arg: &JsValue, ty: &str, id: &str, field: &str) -> String;
}

/// The host's objects, for the processor.
pub(crate) struct HostObjects(pub(crate) ObjectFieldJson);

impl Objects for HostObjects {
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError> {
        field_of(&self.0.call(&JsValue::NULL, ty, id, field))
    }
}
