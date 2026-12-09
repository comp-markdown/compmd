+++
id = "01a23290-5a83-7609-86c4-4347bf209b02"
number = 265
title = "Host object types: the declarations and Objects"
status = "approved"
tasks = ["CMD-515"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T17:04:10Z
updated = 2026-12-01T17:25:20Z
+++

[Host object types](docs/host-object-types.md), decisions 2 and 7: the host's declarations, their check, and the trait the processor reads objects through. Nothing in processing uses them yet: CMD-516 types expressions by them, CMD-517 evaluates through `Objects`, CMD-518 carries both through `Processor::load`, and CMD-519 through `Pure` and WebAssembly (noted on those tasks).

**`crates/processor/src/host/`**, a module each, re-exported from `compmd::host`:
- **`field_type.rs`:** `FieldType` (`string`, `number`, `boolean`, `date` or a grammar type, `list<T>`, `map<T>`, an object type) and `WrittenType`, read from `number?` or `list<Book>`. It gives a type's zero value, whether a JSON value fits it (a `date` or a grammar type by its grammar, through `Kind::accepts_text`), and the object type it names.
- **`object_types.rs`:** `TypeDeclaration` and `FieldDeclaration`, deserialized as the spec's JSON. `ObjectTypes::new(&[TypeDeclaration])` checks them into `ObjectTypes`/`ObjectType`/`Field`, each field with what it reads as when unset (`unset`). It refuses, giving every mistake with its place:
  - an identifier that isn't one;
  - a type identifier that is a CEL type's name, `optional`, or a declaration's type name (`number`, `date`, …);
  - a field identifier that is a CEL reserved word;
  - a duplicate type or field;
  - a field type that isn't one (`array`, `object`) or names no declared type;
  - `list<number?>`;
  - a `default` of another type;
  - a `default` on a link;
  - a `date` or grammar field with neither `?` nor `default`.
- **`declaration_error.rs`:** `DeclarationError { place, reason }`.
- **`objects.rs`:** the `Objects` trait as decision 7 has it, and `ReadError`. `()` has no field set; a `HashMap` of type → id → fields serves objects held in memory; `Rc<O>` shares one.

**`reserved.rs`** gains `as_object_type` and `as_field`.

**Also:** the developers guide's chapter 26 lists W128, new in CMD-514, under *In the catalogue, not reported*. Its test asks for every code of the catalogue, and CI found the row missing. CMD-518 moves it to the load stage.

**Not as the design wrote it, please check:**
1. **A link field can't have a `default`.** The design lists "a `default` of the wrong type" as refused, and no JSON value is an object.
2. **Type identifiers also can't be a declaration's type name** (`number`, `date`, `color`). Otherwise `"type": "number"` couldn't tell the field type from the object type.
3. **Field identifiers can't be CEL reserved words** (`in`, `true`, …), since `x.in` doesn't parse.

Tests: unit tests for every refusal, plus doctests for the module and the trait. Checked: fmt, clippy, and the host tests.
