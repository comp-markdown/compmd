//! A signature read back from its JSON (spec §12.1), as a tool gets it from elsewhere than a document: a pack index's
//! entry gives each component's signature as the parse tree writes it (the registry companion, section 6.4).

use serde_json::Value;

use super::{
    Declaration, DeclaredType, DefaultValue, Documentation, Headings, Interpolation, Literal,
    ParamValue, Print, Signature, SignatureExample, SlotDeclaration, SlotTemplate, StringPart,
};

impl Signature {
    /// The signature `json` writes, as `serde_json::to_value` writes one; `None` when it isn't one.
    ///
    /// Only what the JSON holds comes back: where the signature was written, and the warnings its document gave, are
    /// the document's.
    ///
    /// # Examples
    ///
    /// ```
    /// let json = serde_json::json!({
    ///     "params": [{ "name": "title", "type": "string", "optional": false, "default": null, "doc": "The heading." }],
    ///     "slots": null,
    ///     "headings": "relative",
    ///     "doc": "A card.",
    /// });
    /// let signature = compmd::tree::Signature::from_json(&json).unwrap();
    /// assert_eq!(signature.params[0].name, "title");
    /// assert_eq!(signature.doc(), Some("A card."));
    /// assert_eq!(serde_json::to_value(&signature).unwrap(), json);
    /// ```
    #[must_use]
    pub fn from_json(json: &Value) -> Option<Self> {
        let params = json
            .get("params")?
            .as_array()?
            .iter()
            .map(declaration)
            .collect::<Option<Vec<_>>>()?;
        let slots = match json.get("slots") {
            None | Some(Value::Null) => None,
            Some(slots) => Some(
                slots
                    .as_array()?
                    .iter()
                    .map(slot)
                    .collect::<Option<Vec<_>>>()?,
            ),
        };
        let headings = match json.get("headings").map(Value::as_str) {
            None | Some(Some("relative")) => Headings::Relative,
            Some(Some("absolute")) => Headings::Absolute,
            Some(_) => return None,
        };
        let renders = match json.get("renders") {
            None => None,
            Some(renders) => Some(strings(renders)?),
        };
        let print = match json.get("print").map(Value::as_str) {
            None => Print::Drawn,
            Some(name) => Print::from_name(name?)?,
        };
        Some(Self {
            params,
            slots,
            headings,
            renders,
            print,
            print_written: None,
            documentation: documentation(json).ok()?,
        })
    }
}

/// The strings of the list `json`; `None` when it isn't a list of strings.
pub(crate) fn strings(json: &Value) -> Option<Vec<String>> {
    json.as_array()?
        .iter()
        .map(|each| each.as_str().map(str::to_owned))
        .collect()
}

/// A key whose value isn't what a signature's JSON has there: the JSON is no signature.
struct NotASignature;

/// A `doc` key's value: none when absent or null.
fn doc_of(json: &Value) -> Result<Option<String>, NotASignature> {
    match json.get("doc") {
        None | Some(Value::Null) => Ok(None),
        Some(doc) => Ok(Some(doc.as_str().ok_or(NotASignature)?.to_owned())),
    }
}

/// A text key's value, `key`: none when absent.
fn text_of(json: &Value, key: &str) -> Result<Option<String>, NotASignature> {
    json.get(key)
        .map(|text| text.as_str().map(str::to_owned).ok_or(NotASignature))
        .transpose()
}

/// The signature's `doc`, `examples`, `parent`, `category` and `keywords`, when it has any.
fn documentation(json: &Value) -> Result<Option<Box<Documentation>>, NotASignature> {
    let doc = doc_of(json)?;
    let examples = match json.get("examples") {
        None => Vec::new(),
        Some(examples) => strings(examples)
            .ok_or(NotASignature)?
            .into_iter()
            .map(|source| SignatureExample {
                source,
                lines: None,
                at: None,
            })
            .collect(),
    };
    let parent = text_of(json, "parent")?;
    let category = text_of(json, "category")?;
    let keywords = match json.get("keywords") {
        None => Vec::new(),
        Some(keywords) => strings(keywords).ok_or(NotASignature)?,
    };
    let any = doc.is_some()
        || !examples.is_empty()
        || parent.is_some()
        || category.is_some()
        || !keywords.is_empty();
    Ok(any.then(|| {
        Box::new(Documentation {
            doc,
            examples,
            parent,
            category,
            keywords,
            misdocumented: Vec::new(),
        })
    }))
}

/// A declared param, `{name, type, optional, default, doc}`, with a `file` param's `accept`, `read` and `write`.
fn declaration(json: &Value) -> Option<Declaration> {
    let default = match json.get("default") {
        None | Some(Value::Null) => None,
        Some(default) => Some(default_value(default)?),
    };
    Some(Declaration {
        name: json.get("name")?.as_str()?.to_owned(),
        declared: declared_type(json.get("type")?)?,
        optional: json.get("optional")?.as_bool()?,
        default,
        doc: doc_of(json).ok()?,
        accept: match json.get("accept") {
            None => None,
            Some(accept) => Some(strings(accept)?),
        },
        read: match json.get("read") {
            None => None,
            Some(read) => Some(read.as_bool()?),
        },
        write: match json.get("write") {
            None => None,
            Some(write) => Some(write.as_bool()?),
        },
        refused_at: None,
        refused_default_at: None,
        type_at: None,
        unquoted: None,
    })
}

/// A declared type: a name, `{enum}` or `{input}`.
fn declared_type(json: &Value) -> Option<DeclaredType> {
    if let Some(name) = json.as_str() {
        return Some(DeclaredType::named(name));
    }
    if let Some(members) = json.get("enum") {
        return Some(DeclaredType::Enum {
            members: strings(members)?,
        });
    }
    Some(DeclaredType::Input {
        input: Box::new(declared_type(json.get("input")?)?),
    })
}

/// A declared default, `{kind, value}`.
fn default_value(json: &Value) -> Option<DefaultValue> {
    let value = json.get("value")?;
    let text = || value.as_str().map(str::to_owned);
    Some(match json.get("kind")?.as_str()? {
        "yaml" => DefaultValue::Yaml(value.clone()),
        "bare" => DefaultValue::Param(ParamValue::Bare(text()?)),
        "json" => DefaultValue::Param(ParamValue::Json(text()?)),
        "expr" => DefaultValue::Param(ParamValue::Expr(text()?)),
        "class" => DefaultValue::Param(ParamValue::Class(text()?)),
        "id" => DefaultValue::Param(ParamValue::Id(text()?)),
        "flag" => DefaultValue::Param(ParamValue::Flag),
        "string" => DefaultValue::Param(ParamValue::String(
            value
                .as_array()?
                .iter()
                .map(string_part)
                .collect::<Option<Vec<_>>>()?,
        )),
        _ => return None,
    })
}

/// A part of a quoted default: text, or an interpolation.
fn string_part(json: &Value) -> Option<StringPart> {
    Some(match json.get("type")?.as_str()? {
        "text" => StringPart::Text(Literal {
            value: json.get("value")?.as_str()?.to_owned(),
            position: None,
        }),
        "interpolation" => StringPart::Interpolation(Interpolation {
            path: json.get("path")?.as_str()?.to_owned(),
            block: json.get("block")?.as_bool()?,
            position: None,
        }),
        _ => return None,
    })
}

/// A slot: its name alone, or `{name, each, as, doc}`.
fn slot(json: &Value) -> Option<SlotDeclaration> {
    if let Some(name) = json.as_str() {
        return Some(SlotDeclaration::named(name));
    }
    let template = match (json.get("each"), json.get("as")) {
        (Some(each), Some(binding)) => Some(SlotTemplate {
            each: each.as_str()?.to_owned(),
            binding: binding.as_str()?.to_owned(),
        }),
        (None, None) => None,
        _ => return None,
    };
    Some(SlotDeclaration {
        name: json.get("name")?.as_str()?.to_owned(),
        template,
        doc: doc_of(json).ok()?,
    })
}

#[cfg(test)]
mod tests;
