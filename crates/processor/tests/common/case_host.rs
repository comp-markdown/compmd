//! A case's `host:` data and its host's objects, as its `context.json` gives them (spec §13.2): `host`, each source to
//! a JSON file of the case; `types`, the host's declarations; `objects`, each object's fields by type and id, an unset
//! field left out and a field the host fails to read given as `{"$readError": "message"}`.

use compmd::host::{Data, HostObjects, ObjectTypes, Objects, ReadError, TypeDeclaration};
use serde_json::Value;
use std::collections::HashMap;
use std::rc::Rc;

/// A case's host data, and its objects when it declares types.
pub(crate) struct CaseHost {
    sources: HashMap<String, Value>,
    objects: Option<HostObjects>,
}

impl CaseHost {
    /// The host of a case: `sources`, and the objects `context` declares.
    pub(crate) fn new(sources: HashMap<String, Value>, context: &Value) -> Self {
        let objects = context.get("types").map(|types| {
            let declared: Vec<TypeDeclaration> =
                serde_json::from_value(types.clone()).expect("a case's types");
            HostObjects {
                types: Rc::new(ObjectTypes::new(&declared).expect("a case's types, well declared")),
                objects: Rc::new(CaseObjects(context["objects"].clone())),
            }
        });
        Self { sources, objects }
    }
}

impl Data for CaseHost {
    fn data(&self, source: &str) -> Option<Value> {
        self.sources.get(source).cloned()
    }

    fn objects(&self) -> Option<HostObjects> {
        self.objects.clone()
    }
}

/// A case's `objects`: each object's fields by type and id.
struct CaseObjects(Value);

impl Objects for CaseObjects {
    fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Value>, ReadError> {
        match self.0[ty][id].get(field) {
            Some(Value::Object(failed)) if failed.contains_key("$readError") => Err(ReadError(
                failed["$readError"]
                    .as_str()
                    .unwrap_or_default()
                    .to_string(),
            )),
            found => Ok(found.cloned()),
        }
    }
}
