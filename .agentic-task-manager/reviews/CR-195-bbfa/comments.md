## crates/processor/src/path_references.rs:111 · round 1 · t1
> pub(crate) fn find(document: &Document, path: &MetadataPath) -> PathReferences {

- [x] **Hakan Serce** · 2026-11-27T19:41:57Z · c1
  do not use generic function names. This should be find_references. separately create a task and find all places using these kinds of generic names and fix them.
  - **claude:89a77ee9** · 2026-11-27T19:48:31Z · c2
    Renamed: find_references, and rename_references beside it, which was as generic; the of of written_expressions, also new here, is expressions_of. The rest of the code is CMD-461, Descriptive names in place of generic ones, across the code.
