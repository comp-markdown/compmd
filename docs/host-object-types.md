# Host object types in the CEL profile

**Status: approved** (CMD-490, from the inbox's IN-9; CR-261, 2026-12-01). Built in CMD-514 (the spec) to CMD-519.

A host's data is often a graph of linked records: a book whose `author` is another record, whose `country` is another; a task whose `parent` is a task, sometimes in a cycle. Today a host gives CEL such data only as maps (`Data::data` returns JSON, which `load` turns into `Value::Map`s before anything is evaluated), and no way of writing a missing link works:

- an absent key or `null` makes `book.author.name` an error (F024), and `.?` at every hop is something the checker can't require;
- an empty map reads, but `has(book.author)` is then true when there is no author;
- optionals in fields nest, and lists of zero or one need `[?0]` at every hop;
- `cel::Type` has no named or recursive records (the gap [read paths](read-paths.md) works around), so two reads of the same kind of record have different types, and `==` between them is refused;
- equality is structural (`equals_visiting`), so two reads of one record to different depths are unequal, and on a cycle it never ends but by the budget;
- messages say `map(string, dyn)` where the reader expects `Author`;
- every value is built before evaluation, down to the depth any expression reads, branches never taken included.

The same holds for a host's pure expressions (`compmd::cel::Pure`): computed fields such as `row.project.owner.name`, validation checks and filters are where an app reads its graph most.

CEL has the answer already: a host's own objects as values of **named types**, as protobuf messages are, and as cel-go's type provider lets a host define. Each value answers a field read, whether a field is set, and equality. This design brings that into CompMD's profile, without protobuf's own parts (type URLs, `Any`, enums, construction syntax), which §8.2 keeps out.

## Terms

- **An object type** is a type a host declares, with an identifier (`Book`), a label (`Book`, `Reading list`) and its **fields**, each with an identifier, a label and a type. A field's type may name an object type, its own included: `Task.parent` is a `Task`.
- **An object** is a value of an object type that the host gives, known to the processor by its type and an **id**, the host's own string for the record (`"book-17"`). The processor never sees an object's fields but by asking for them.
- **Set** and **unset**: whether the record has a value for a field.
- **The empty object** of a type: an object with no id and every field unset. It is what an unset link reads as.

## Decisions

1. **A host declares object types, and gives them to two kinds of expression:**
   - **a document's**, through host data. A document can't declare an object type (§7.3 is unchanged) and a host adds no variable (§8.6): a `host:` source that the host gives as an object, or as a list of objects, has that object type, and everything linked from it is reachable from there. `md.doc` and data files stay JSON.

     ```yaml
     md:
       data:
         - from: "host:current-book"
           as: book
     ```

     `md.data.book.author.name` reads the book's author's name, asking the host for `author`, then for `name`.

     **A source with no record** (no book is current) is the empty object of its type, which the host gives as `{"$object": "Book"}`, with no id. It reads as an unset link does: every field its default, `has()` false for each. A document asks whether there is one with a field every record sets, `has(md.data.book.title)`. A source the host can't give at all is a failed source, as §8.6 has it: its `fallback`, or F026.
   - **a pure expression's** (§8.2, `compmd::cel::Pure` and the WebAssembly `pure` call): a variable may be typed by an object type, and its value given as an object. `row.project.owner.name` in a computed field, `has(task.parent)` in a check, `tasks.filter(t, t.parent == current)` in a filter.

   Both work the same way: the same declarations, the same checker, defaults, `has()`, identity, errors and budget (decisions 3 to 8).

2. **A declaration.** A type has an `id`, a `label` and its `fields`; a field has an `id`, a `label`, a `type` and optionally a `doc` and a `default`.
   - **Identifiers are what expressions write; labels are what people read.** An identifier is a CEL identifier (`[A-Za-z_][A-Za-z0-9_]*`). Messages, hover and completion show the label beside it: `` `Due date` (`due_date`) ``. An app whose users name their types and fields ("Reading list", "Due date", "Öncelik") maps each name to a stable identifier of its own, such as one made from the field's id when it is created. The user's name becomes the label, so renaming a field changes its label and breaks no expression. CEL's backtick-quoted field names (`` book.`Due date` ``) are left out: §8.2's names are identifiers, and an identifier that never changes is what keeps an expression working across a rename.
   - **Types:** any value type of the expressions' profile, by its CEL name or its CompMD one (`string`, `number`, `boolean`, `int`, `uint`, `timestamp`, `duration`), `date` and the grammar types, `list<T>`, `map<T>` (string keys), or an object type's identifier. *Changed 2026-12-05 (CMD-553):* one rule in place of a closed list, so a host's instant or length of time is a `timestamp` or a `duration` expressions compute with, each crossing as CEL's JSON mapping writes it (`"2026-10-21T10:00:00Z"`, `"5400s"`); a type CEL has none for, an amount with its currency, stays an object type of the host's, and hosts get no functions of their own. A `?` makes a field optional, as in §7.3 (decision 4). A type's identifier is unique among the host's types and can't be a CEL type's name (`list`, `map`, `string`, …).
   - **With them, the type of each `host:` source given as objects,** by the source's name (what follows `host:`, up to any `?`): an object type's identifier, or `list<T>` of one, `{"current-book": "Book", "books": "list<Book>"}`. This is what lets a document be checked before its data loads (decision 3). Settled with the maintainer on 2026-12-01, as CEL does it: variables' types are declared before checking.
   - **They come with each processing, before checking,** as host data does: in Rust, `Processor::declaring(Rc<ObjectTypes>)` after parsing (the declarations with `ObjectTypes::new`, the sources' types with `with_sources`), and the objects from `Data::objects()` when loading; for a pure expression, its declarations; in WebAssembly, `Request.types` and `Request.sources`. An app whose types change while it runs (a user adds a field) gives the new set with its next request.
   - **The language server gets the same set,** so the editor checks a document as processing does, and completion and hover match (decision 11; Q3, settled on 2026-12-01): an `objectTypes` setting, `{types, sources}`, through `initializationOptions` and `workspace/didChangeConfiguration`, for an app that runs the server and sends a new set when its types change; and an `objectTypes` entry in `compmd.config.json`, beside the editor's other options as `editor.objectTypes`, naming a JSON file of the same shape, which the app writes out, for an editor its user starts. The setting wins when both are given. Without either, the server checks as a host with no types does (decision 3).
   - **They are checked when given:** a field naming no declared type, an identifier that isn't one, two of one name, a `default` of the wrong type, a list of optionals (`list<number?>`), or a field of a type with no zero value that is neither optional nor given a `default` (decision 4). These are errors of the host's declarations, not of a document, and the processing refuses them.

   ```json
   [
     { "id": "Book", "label": "Book", "fields": [
       { "id": "title", "label": "Title", "type": "string" },
       { "id": "author", "label": "Author", "type": "Author" },
       { "id": "rating", "label": "Rating", "type": "number?" },
       { "id": "due_date", "label": "Due date", "type": "date?" } ] },
     { "id": "Author", "label": "Author", "fields": [
       { "id": "name", "label": "Name", "type": "string" },
       { "id": "country", "label": "Country", "type": "Country" },
       { "id": "books", "label": "Books", "type": "list<Book>" } ] },
     { "id": "Country", "label": "Country", "fields": [ { "id": "name", "label": "Name", "type": "string" } ] }
   ]
   ```

3. **The checker types an object by its type.**
   - `x.f` on a field the type lacks is F024 where `f` is written, naming the type and the nearest field: `` `Book` has no field `autor`; did you mean `author`? ``. So is `has(x.f)` or `x.?f` on such a field: the type says what fields there are, so an unknown one is a mistake, not a field that may be missing.
   - `==` and `!=` check between two values of one object type. Between different ones, or an object and anything else, they are refused.
   - **A source the host named a type for** has it when the document is checked, so all of these are found then (B). **One it named none for**, as in another host than the one a document was written for, is `dyn` until read: a field the type lacks is the same F024 when evaluated, and `==` between an object and anything but an object of its type is `false`, with no diagnostic, by CEL's heterogeneous equality (C). Settled with the maintainer on 2026-12-01: B and C together, as cel-go does with declared and `dyn` variables.
   - An object isn't a map: it doesn't fit `map(string, …)`, and `in`, `size()` and the comprehensions don't take one. A field that is a `list<Book>` is a list, which they take.
   - Messages and hover name a type or field by its label, with its identifier beside it when they differ: `` `Reading list` (`ReadingList`) has no field `autor`; did you mean `author`? ``, and `list(Book)`.

4. **What an unset field reads as. No read is ever an error for being unset.**
   - **A field of an object type** reads as that type's empty object, so `book.author.country.name` reads through unset links.
   - **An optional field** (`number?`, `date?`; a link needs no `?`, since it reads as the empty object) reads as `optional(T)`, none when unset. `{{book.rating}}` shows nothing for an unrated book, not `0`. In a table of 10,000 records, an unset number or boolean shows blank, not as data. `book.rating.orValue(0)` gives a number when an expression needs one. `.?` on an optional field doesn't nest: `book.?rating` is the field's own `optional(double)`, as `book.rating` is.
   - **Any other field** reads as its `default` when its declaration gives one, and otherwise as its type's zero value: `""` for `string`, `0.0` for `number`, `false` for `boolean`, `[]` for a list and `{}` for a map.
   - **`date` and the grammar types have no zero value**: an unset `date` isn't any date. Such a field must be optional or given a `default`, and a declaration without either is refused (decision 2).
   - **Showing an optional:** `{{x}}` where `x` is an optional shows its value, or nothing when it is none, and `:value` takes an `optional(string)` the same way, showing its value or nothing. §8.1 and §8.4 gain this rule for every optional, not only an object's field, since a `{{…}}` path may now end at one. It changes no document: before, no path could end at an optional, and an optional given to `:value` was F024. The changelog says so.
   - **No list of optionals:** a list holds values, so `list<number?>` is refused when declared (decision 2); a list that may be missing is `list<number>`, empty when unset.

5. **`has()` asks whether a field is set; `.?f` reads it as an optional.** `has(book.author)` is true when the book has an author, and `has(book.author.country)` is true when it has an author with a country. On the empty object every field is unset. `book.?author` is the author when set, and none otherwise.

6. **Equality is identity: same type and same id.** `book.author == other.author` is true when both are the record `"author-3"`, however deep each was read. It costs one step, asks the host nothing, and ends on any cycle.
   - **The empty object equals nothing, itself included.** It is no record, so it is never "the same record" as another: two tasks with no parent have `a.parent == b.parent` false and `!=` true. Otherwise `tasks.filter(t, t.parent == x.parent)` would make every top-level task a sibling of every other. This departs from protobuf's rule, under which two default messages are equal, because in a host's graph `==` reads as "the same record". `has(t.parent)` asks whether a link is set.
   - **Objects of different types are never equal**, even with the same id: the checker refuses the comparison, and an expression that reaches one through `dyn` evaluates it as false.
   - **`in` on a list of objects** uses the same rule: `current in t.children` is true when one of `t.children` is the record `current` is. *The request asks the host to decide equality.* An id does that: two values are the same record when the host gives them the same id, and no call is needed while evaluating.

7. **The host gives fields through one trait, asked while evaluating; a read may fail.** In the processor's Rust API, beside `Data`:

   ```rust
   /// A host's objects (docs/host-object-types.md): each one's fields, read when an expression reads them.
   pub trait Objects {
       /// The field `field` of the object `id` of type `ty`: `Ok(Some(_))` when set, `Ok(None)` when unset, `Err` when
       /// the host couldn't read it (its database is down, the record is gone).
       fn field(&self, ty: &str, id: &str, field: &str) -> Result<Option<Json>, ReadError>;
   }
   ```

   - **A failed read is an error, never "unset".** Reporting it as unset would show the default, which is wrong data that looks right. In a document, the expression fails with F024, the host's message in the diagnostic (`` the host couldn't read `Book.author` of `book-17`: … ``), and the use recovers as from any F024 (§10). A pure expression's evaluation fails with that error. The failure is kept for the rest of that processing, as a value would be, so a second read of the field fails the same way and one processing never sees two answers; the next processing asks again.
   - **A value crosses as JSON.** An object in it, as the field's own value or as an element of a list, is written `{"$object": "Author", "id": "author-3"}`. `Data::data` gives a host source's object the same way. **`$object` is reserved in host data:** a plain record with a `$object` key can't come from a `host:` source.
   - **The processor checks what the host gives.** A value that doesn't fit its field's type reads as the field's default, or as none when the field is optional. It gives a warning once per type and field, with how many values didn't fit: `` 12 values of `Book.rating` aren't numbers ``. So a type changed under a document gives one warning, not thousands, and a document never sees a value its checker didn't type.
   - **Fields are read when an expression reads them, once.** A field is read the first time an expression reads it, and kept for the rest of that processing. So one processing sees one value of each field, and rendering stays a function of its inputs (§8.5). An edit in an editor processes again and reads again.
   - **What a read costs.** A field read costs one step of the evaluation's budget (§8.2, 100,000 steps), as any select does. The first read, which asks the host, also costs the size of what it returns; a later read of the kept value costs the one step. So a host's graph can't make an expression unbounded.

8. **In the WebAssembly build,** `Request.types` holds the declarations, and the host gives a synchronous JavaScript function `objectField(type, id, field)`. It returns the field's JSON, or `undefined` when the field is unset, and throws when it can't read it; a throw is a failed read (decision 7). This is the pattern `zoneOffset` and `ReadProps` already use for calls from Rust into JavaScript. The `pure` call takes the same `types`, an object type for a variable, and `objectField`.

9. **Objects in a document's loops, and not in components.**
   - **`each` binds its variable to an object as a comprehension does.** In `::: each {in=(md.data.author.books) as=b}`, `b` is a `Book`, so `{{b.title}}` and `{{b.author.name}}` work in its body, and `::: if {when=(has(b.author.country))}` does too.
   - **An object isn't shown or passed whole.** `{{md.data.book}}`, or an object given to a component's param, is F024: `` `Book` can't be shown; show one of its fields ``. An object has no text of its own, and a JSON dump of a graph might not end. A component's params are JSON values given to code in the sandbox, which can't call back into the host.
   - **What follows from that:** a component that lays out a list of records, a chart or a table, gets them as JSON. The document builds that JSON with `map` (`md.data.books.map(b, {"title": b.title, "author": b.author.name, ?"rating": b.rating})`), or the host gives a flat list as other host data.
   - **An optional in that JSON:** the profile gains CEL's optional entries, `{?"rating": b.rating}` in a map and `[?x]` in a list: the entry is left out when the optional is none, and holds its value otherwise. An optional anywhere else in a value given to a component's param is F024 when checked, as any optional where an optional isn't asked for is (§8.2). So a component never gets an optional, and an unrated book's record has no `rating` key.

10. **Links that may point at a record of any type are left out, on purpose.** A field's type names one object type. A union of types, or an "any object" type that only takes `has()`, `==` and a type test, would need a type test and narrowing in the checker, which the profile doesn't have. A host with such a link today gives one field per type it may point at (`parent_task`, `parent_project`), of which one is set. This is a follow-up if a host needs more.

11. **The spec changes:**
    - §8.2: the type table gains "a host's object type: its identifier, with its fields", and the profile's exclusions say that a host's object types are CEL's object types without protobuf's parts. Pure expressions may type a variable by an object type.
    - §8.1 and §8.4: showing an optional, by `{{…}}` and `:value` (decision 4), in the changelog as changing no document.
    - §8.2: CEL's optional entries in map and list literals (decision 9).
    - §8.6, *Host sources*: a host may declare object types and give a host source as objects of them; `$object` is reserved. The rules of decisions 3 to 7 are written as a processor's, not as the Rust API's: the checker's, the defaults, `has()`, identity, errors, a field read once per processing, and the budget.
    - The diagnostics catalog: F024's messages for object types and failed reads; a new warning for values that don't fit their field (a W code, its number given when written).
    - Conformance: a case's `context.json` gains `types` and `objects`, each object's fields by type and id, with unset fields left out and a field that fails to read marked so a test harness implements `Objects` from files. A pure case's `variables` may name an object type. Cases cover every row of *Examples*.

## Examples

These are the request's acceptance cases. `book` is `md.data.book`, a `Book` as declared in decision 2. "No country" means the author has no `country`; "no author" means the book has no `author`.

| Expression | All set | No country | No author |
|---|---|---|---|
| `book.author.name` | `"Frank"` | `"Frank"` | `""`, the zero value |
| `book.author.country.name` | `"USA"` | `""` | `""` |
| `has(book.author)` | true | true | false |
| `has(book.author.country)` | true | false | false |
| `book.author == other.author`, the same author read to different depths | true | true | false: an unset author is the empty object, which equals nothing (decision 6) |
| `tasks.filter(t, t.parent == x.parent)`, `x` a top-level task | | | no task: an unset parent equals no other; `has(t.parent)` asks for one |
| `book.rating.orValue(0)`, `rating: number?` | `4.5` | | (unrated) `0.0` |
| `task.parent.parent.name`, a task that is its parent's parent | the task's name, three reads, no loop | | |
| `book.autor` | F024: `` `Book` has no field `autor`; did you mean `author`? `` | | |
| `author.books.exists(b, has(b.rating) && b.rating.value() > 4)`, `author.books.map(b, b.title)`, `author.books.filter(b, has(b.author))` | over the author's books, each a `Book` | | |
| `{{book.rating}}`, `rating: number?` | `4.5` | | (unrated) nothing |
| `book.?author.optMap(a, a.name)` | `optional("Frank")` | `optional("Frank")` | none |
| `{{book.author}}` | F024: `` `Author` can't be shown; show one of its fields `` | | |
| `book == "book-17"` | F024: `==` can't compare `Book` and `string` | | |
| `book.author.name` when the host can't read `author` | F024: `` the host couldn't read `Book.author` of `book-17`: … `` | | |

On real documents and an app's expressions:

- A reading list from a host's library: `::: each {in=(md.data.shelf) as=b}` with `{{b.title}}`, by `{{b.author.name}}`, rated `{{b.rating}}` (blank when unrated), and `::: if {when=(has(b.author.country))}` for the author's country. Today this works only if the host builds every author for every book, typed one level deep.
- A task board whose tasks link to their parents: `{{t.parent.name}}`, and `md.data.tasks.filter(t, t.parent == md.data.current)` for the current task's subtasks. Today the parent has to be a copied map, and `==` between maps is refused.
- An app's computed field, a pure expression over a row: `row.project.owner.name`, with `row` a `Task`. A validation check: `!has(row.due_date) || row.due_date.value() >= row.start`.

## Gaps and open questions

These are listed for the review, each with what this proposal does.

- **Q1. Hosts configured by a file** (`compmd.config.json`: the Vite plugin, the Tauri plugin) can give host data but no function. They could declare types and give a table of objects by id, which the plugin serves as `Objects`. This proposal: the Rust and WebAssembly APIs first; a configuration form only when one of those hosts needs it.
- **Q2. A document's `schema` on a host source that gives objects:** the host's type is the source's type, and a `schema` there is ignored with a warning, the host's type winning.
- **Q3. How the language server gets the declarations:** settled on 2026-12-01, in decision 2: the `objectTypes` setting, and an `objectTypes` file named in `compmd.config.json`.
- **Q4. Read paths** ([its design](read-paths.md)) were for hosts typing records along what an expression reads. With object types a host doesn't need to; `Program::paths` stays, for renaming.
- **Gap: `size()` and `in` on an object** are refused (decision 3), where a map takes them. A host that wants a record's fields listed gives a `list` field.
- **Gap: backtick-quoted field names** are left out (decision 2): hosts map names to identifiers.
- **Gap: links to any type** are left out (decision 10).

## What would change

- **`crates/processor/src/cel/`:**
  - `Type::Object(id)`, resolved through the declared types in the checker's scope, with `Display` (by label), `fits` and `join`;
  - `Value::Object { ty, id }` and the empty object;
  - select, `has()`, `.?`, equality and the comprehensions' refusal in `check.rs` and `eval.rs`;
  - the reads through `Objects`, kept for a processing, with their cost and errors;
  - `Pure`'s variables typed by an object type.
- **`crates/processor/src/host.rs`:** `Objects`, `ReadError`, the declarations' types, and their check.
- **`crates/processor/src/load`:** a host source's `$object` values become `Value::Object`, and the warning for values that don't fit.
- **Interpolation (§8.1):** an optional shows its value or nothing.
- **The WebAssembly build:** `Request.types`, `objectField`, and `pure`'s object types.
- **The spec, its changelog and conformance**, as decision 11 says; the processor's README.
