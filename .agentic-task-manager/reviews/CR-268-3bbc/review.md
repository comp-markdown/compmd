+++
id = "01a232c5-f952-7010-94e8-e74adeb13bbc"
number = 268
title = "Host object types: the checker"
status = "approved"
tasks = ["CMD-516"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T18:02:44Z
updated = 2026-12-01T19:00:44Z
+++

[Host object types](docs/host-object-types.md), decisions 3 to 5 and 9's optional entries: the checker types a host's objects. Nothing gives an expression an object yet: CMD-517 evaluates them, CMD-518 gives a document its host sources as objects, CMD-519 gives pure expressions theirs.

**`Type::Object(ObjectRef)`** (`cel/object_type.rs`, exported as `compmd::cel::ObjectRef`):
- An `ObjectRef` is the host's checked declarations (`Rc<ObjectTypes>`, CMD-515) and one type's identifier. A variable's type alone resolves its fields and their types, so the checker needs no table of its own. A link field (`author: Author`) is another `ObjectRef` in the same declarations, so a cycle of types (`Task.parent: Task`) costs nothing.
- How field types map: `string` → `string`, `number` → `double`, `boolean` → `bool`, `date` → `date`, a grammar type → its grammar, `list<T>` → `list(T)`, `map<T>` → `map(string, T)`. An optional field reads as `optional(T)`.
- It is written by its label, with the identifier beside it when they differ: `Reading list (ReadingList)`. Two are one type when they have one identifier in one set of declarations.

**The checker** (`check.rs`, `ops.rs`):
- `x.f` gives the field's type.
- An unknown field is F024 where it is written, naming the type and the nearest field, for `x.f`, `has(x.f)` and `x.?f` alike: `` `Book` has no field `autor`; did you mean `author`? ``.
- `has(x.f)` is a bool. `x.?f` is `optional(T)`, and on an optional field it is the field's own optional, not nested.
- `==`, `!=` and `in` take one object type and `dyn` only: `book == "book-17"`, `book == author` and `book.author == null` are refused.
- An object isn't a map: `in` on it, `size()`, the macros and an index are refused. Its `list<Book>` field is a list they take.

**Optional entries** (§8.2):
- The parser reads `[?x]` and `{?"k": v}`; the AST's list and map literals hold `Element`s and `Entry`s with an `optional` flag.
- The checker asks for an optional there and gives the literal its value's type.
- The evaluator leaves an entry out when its value is none. Its few lines came with the AST change rather than wait for CMD-517.
- What reads the AST (variables, selections, paths) walks the new shapes.

**Tests:**
- `cel/tests/profile/objects.rs`: fields through links, optional fields, refusals with their columns and messages, `has()`, `.?`, equality, an object that isn't a map, optional entries over object fields.
- `optionals.rs` gains optional entries, evaluated, refused when they aren't optionals, and failing when evaluated on `dyn`.
- `object_type.rs` has unit tests, and the parser has its shapes.

Checked: the CEL tests, fmt, clippy, and `cargo make ci`.

`cargo make ci` passed on its third run. The first two failed on website tests that ran out of time while every package's tests ran at once: four the first time, one the second (the playground's long document, at 5 s). Alone, the website's 213 tests pass, and that test's whole file of 41 takes 1.7 s.
