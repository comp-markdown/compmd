+++
id = "01a2330d-339c-75b1-9689-f86822d38132"
number = 269
title = "Host object types: the evaluator and reads"
status = "approved"
tasks = ["CMD-517"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T19:20:32Z
updated = 2026-12-01T20:00:55Z
+++

[Host object types](docs/host-object-types.md), decisions 4 to 7: the evaluator reads a host's objects. Nothing gives a document or a pure expression an object yet: CMD-518 and CMD-519 make a reader for each processing and give it their host's sources and variables.

**The design:**
- **`Value::Object(Rc<Object>)`** (`cel/object_value.rs`) is an object's type (`ObjectRef`, CMD-516), its id (none for the type's empty object), and the processing's reader.
- **The evaluator reads a field through the reader** the object carries, so it takes no new argument. "Once per processing" is the reader's lifetime: a host makes one for each processing.

**`ObjectReader`** (`cel/object_reader.rs`, exported from `compmd::cel` with `Misfit` and `OBJECT_KEY`):
- `ObjectReader::new(types, objects)`. `value(json)` reads `{"$object": "Book", "id": "b1"}` as an object, `{"$object": "Book"}` as the empty object, and a list of them as a list. It gives none for anything else, a type not declared included: that is CMD-518's F026.
- **A field is asked for once**, and the answer kept, a failed read too. A second read of a failed field fails the same way, and a new reader asks again.
- **Read by the field's type:** a link must name its field's type, and a list or a map must have the shape and the element type. A value that doesn't fit reads as unset and is counted, once per type and field (`misfits()`, for CMD-518's W128).
- **Unset:** a link reads as its type's empty object, an optional field as none, any other field as its `default` or zero value.
- **`has(x.f)`** is whether the record gives the field a value that fits; on the empty object, never.

**The evaluator** (`eval.rs`):
- `x.f`, `has(x.f)` and `x.?f` on an object go through the reader. `.?` on an optional field is the field's own optional, and works through an optional object too (`book.?author.?name`).
- A failed read is F024 where the field is written: `` the host couldn't read `Book.author` of `b9`: the library is offline ``.
- **The budget:** a read spends its node's step, and the first, which asks the host, also the size of what the host gave (its JSON's characters).

**Values** (`value.rs`):
- **Equality is identity:** one type and one id. The empty object equals nothing, itself included; objects of different types are unequal. `in` follows.
- **An object is never written as text:** `written()` refuses it ("an object can't be shown; show one of its fields", CMD-518's F024). Its JSON is what the host gives, `{"$object", "id"}`.

**Tests** (`cel/tests/profile/object_reads.rs`): the design's *Examples* rows that are expressions, over books, authors, countries and tasks.
- **Reads:** through links (all set, no country, no author); unset fields (defaults, zeros, none, the empty object); values that don't fit (a scalar, a list or a map of another shape, a link to another type).
- **Identity:** a parent cycle, siblings by `==`, the empty object equal to nothing, `in`.
- **Failed reads:** asked once and failing at each read; an unknown field reached through `dyn`.
- **Asking the host:** a field asked once per processing, and again in a new one; the budget spent on the first read alone; misfits counted.

Checked: fmt, clippy, and `cargo make ci`. Its first run fell under 99% line coverage on the new files; the second commit adds the tests that cover them.
