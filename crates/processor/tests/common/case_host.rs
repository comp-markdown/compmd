//! A case's `host:` data and its host's objects, as its `context.json` gives them (spec §13.2): `host`, each source to
//! a JSON file of the case; `types`, the host's declarations; `sources`, each `host:` source's type by name; `objects`,
//! each object's fields by type and id, an unset field left out and a field the host fails to read given as
//! `{"$readError": "message"}`.

use compmd::cel::ObjectReader;
use compmd::host::{Data, ObjectTypes, Objects, ReadError, TypeDeclaration};
use serde_json::Value;
use std::collections::{BTreeMap, HashMap};
use std::rc::Rc;

/// A case's host data, and its objects when it declares types.
pub(crate) struct CaseHost {
    sources: HashMap<String, Value>,
    objects: Option<Rc<dyn Objects>>,
}

impl CaseHost {
    /// The host of a case: `sources`, and the objects `context` gives.
    pub(crate) fn new(sources: HashMap<String, Value>, context: &Value) -> Self {
        let objects = context
            .get("objects")
            .map(|objects| Rc::new(CaseObjects(objects.clone())) as Rc<dyn Objects>);
        Self { sources, objects }
    }
}

/// The object types and sources' types `context` declares, which a case's document is checked with.
pub(crate) fn case_types(context: &Value) -> Option<Rc<ObjectTypes>> {
    let declared: Vec<TypeDeclaration> =
        serde_json::from_value(context.get("types")?.clone()).expect("a case's types");
    let sources: BTreeMap<String, String> = context
        .get("sources")
        .map(|sources| serde_json::from_value(sources.clone()).expect("a case's sources"))
        .unwrap_or_default();
    let types = ObjectTypes::new(&declared)
        .and_then(|types| types.with_sources(&sources))
        .expect("a case's types, well declared");
    Some(Rc::new(types))
}

/// The reader of the objects `case` declares and gives, for a pure expression's case: its `types` and its `objects`.
pub(crate) fn case_reader(case: &Value) -> Option<Rc<ObjectReader>> {
    let types = case_types(case)?;
    let objects = case.get("objects").cloned().unwrap_or(Value::Null);
    Some(ObjectReader::new(types, Rc::new(CaseObjects(objects))))
}

impl Data for CaseHost {
    fn data(&self, source: &str) -> Option<Value> {
        self.sources.get(source).cloned()
    }

    fn objects(&self) -> Option<Rc<dyn Objects>> {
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
