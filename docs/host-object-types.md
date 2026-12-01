# Host object types in the CEL profile

**Status: proposal** (CMD-490, from the inbox's IN-9), for review with the maintainer. Nothing is built until it is settled.

A host's data is often a graph of linked records: a book whose `author` is another record, whose `country` is another; a task whose `parent` is a task, sometimes in a cycle. Today a host gives CEL such data only as maps (`Data::data` returns JSON, which `load` turns into `Value::Map`s before anything is evaluated), and no way of writing a missing link works:

- an absent key or `null` makes `book.author.name` an error (F024), and `.?` at every hop is something the checker can't require;
- an empty map reads, but `has(book.author)` is then true when there is no author;
- optionals in fields nest, and lists of zero or one need `[?0]` at every hop;
- `cel::Type` has no named or recursive records (the gap [read paths](read-paths.md) works around), so two reads of the same kind of record have different types, and `==` between them is refused;
- equality is structural (`equals_visiting`), so two reads of one record to different depths are unequal, and on a cycle it never ends but by the budget;
- messages say `map(string, dyn)` where the reader expects `Author`;
- every value is built before evaluation, down to the depth any expression reads, branches never taken included.

CEL has the answer already: a host's own objects as values of **named types**, as protobuf messages are, and as cel-go's type provider lets a host define. Each value answers a field read, whether a field is set, and equality. This design brings that into CompMD's profile, without protobuf's own parts (type URLs, `Any`, enums, construction syntax), which §8.2 keeps out.

## Terms

- **An object type** is a name a host declares, `Book`, with its **fields**, each a name and a type. A field's type may name an object type, its own included: `Task.parent` is a `Task`.
- **An object** is a value of an object type that the host gives, known to the processor by its type and an **id**, the host's own string for the record (`"book-17"`). The processor never sees an object's fields but by asking for them.
- **Set** and **unset**: whether the record has a value for a field. An unset field reads as its **default** (decision 4).
- **The empty object** of a type: an object with no id and every field unset. It is what an unset link reads as.

## Decisions

1. **Only a host declares object types, and they reach a document only through host data.** A document can't declare one (§7.3 is unchanged) and a host adds no variable (§8.6, "Hosts add no variables"): a `host:` source the host gives as an object, or as a list of objects, has that object type, and everything linked from it is reachable from there. `md.doc` and data files stay JSON.

   ```yaml
   md:
     data:
       - from: "host:current-book"
         as: book
   ```

   `md.data.book.author.name` reads the book's author's name, asking the host for `author`, then for `name`.

2. **A declaration** is a name and its fields, each with a type: the §7.3 scalar types (`string`, `number`, `boolean`, `date`, the grammar types), `list<T>`, `map<T>` (string keys), or an object type's name. Type names are capitalised (`Book`, `ReadingList`), unique among a host's types, and can't be a CEL type's name (`list`, `map`, `string`, …). A field may also give a `doc`, which completion and hover show, and a `default` (decision 4). The declarations are checked when the host gives them: a field naming no declared type is an error of the host's configuration, not of a document.

   ```json
   [
     { "name": "Book", "fields": [
       { "name": "title", "type": "string" },
       { "name": "author", "type": "Author" },
       { "name": "rating", "type": "number", "default": 0 } ] },
     { "name": "Author", "fields": [
       { "name": "name", "type": "string" },
       { "name": "country", "type": "Country" },
       { "name": "books", "type": "list<Book>" } ] },
     { "name": "Country", "fields": [ { "name": "name", "type": "string" } ] }
   ]
   ```

3. **The checker types an object by its type's name.**
   - `x.f` on a field the type lacks is F024 where `f` is written, naming the type and the nearest field: `` `Book` has no field `autor`; did you mean `author`? ``. So is `has(x.f)` and `x.?f` on such a field: the type says what fields there are, so an unknown one is a mistake, not a field that may be missing.
   - `==` and `!=` check between two values of one object type, and are refused between different ones, or an object and anything else.
   - An object isn't a map: it doesn't fit `map(string, …)`, and `in`, `size()` and the comprehensions don't take one. A field that is a `list<Book>` is a list, which they take.
   - Messages and hover name the type, `Book`, and `list(Book)`.

4. **An unset field reads as its default, never an error.** Following protobuf's rule for an unset message field:
   - a field of an object type reads as that type's empty object, so `book.author.country.name` reads through unset links to the `name` field's default;
   - any other field reads as its declaration's `default` when it gives one, otherwise as the type's zero value: `""`, `0.0`, `false`, `[]`, `{}`.

   So no field read is ever an error, and `has()` is how a document tells "unset" from "set to the default". *The alternative the request names,* a default the host decides at each read, is left out: a default in the declaration is the same at every read and visible to the checker and the language server, and a host that wants another can write it there.

5. **`has()` asks whether a field is set; `.?f` reads it as an optional.** `has(book.author)` is true when the book has an author, and `has(book.author.country)` when it has an author with a country (on the empty object, every field is unset). `book.?author` is the author when set, and none otherwise.

6. **Equality is identity: same type and same id.** `book.author == other.author` is true when both are the record `"author-3"`, however deep each was read. It costs one step, asks the host nothing, and ends on any cycle. Two empty objects of one type are equal. *The request asks for the host to decide equality;* an id makes that the host's decision (two values are the same record when it gives them the same id) without a call while evaluating.

7. **The host gives fields through one trait, asked while evaluating.** In the processor's Rust API, beside `Data`:

   ```rust
   /// A host's objects (docs/host-object-types.md): their declared types, and each one's fields, read when an
   /// expression reads them.
   pub trait Objects {
       /// The object types this host declares.
       fn types(&self) -> &[ObjectType];
       /// The field `field` of the object `id` of type `ty`: `Some` when it is set, `None` when it isn't.
       fn field(&self, ty: &str, id: &str, field: &str) -> Option<Json>;
   }
   ```

   - **A value crosses as JSON.** An object in it, the field's own value or an element of a list, is written `{"$object": "Author", "id": "author-3"}`. `Data::data` gives a host source's object the same way.
   - **The processor checks what the host gives.** A value that doesn't fit its field's declared type is the field's default, with a warning naming the type, field and id, so a document never sees a value its checker didn't type.
   - **Fields are only read when an expression reads them.** A field is read the first time an expression reads it and kept for the rest of that processing, so one process sees one value of each field: rendering stays a function of its inputs (§8.5). An edit in an editor processes again and reads again.
   - **What a read costs.** Each read that asks the host costs one step of the evaluation's budget (§8.2, 100,000 steps), plus the size of what it returns, so a host's graph can't make an expression unbounded.

8. **In the WebAssembly build,** `Request` gains `types` (the declarations, as JSON), and the host gives a synchronous JavaScript function `objectField(type, id, field)`, which returns the field's JSON, or `undefined` when it is unset. This is the pattern `zoneOffset` and `ReadProps` already use for calls from Rust into JavaScript. Host data gives its objects as `{"$object", "id"}` JSON.

9. **Rendering an object is refused by the checker.** `{{md.data.book}}` or an object passed where text goes is F024: `` `Book` can't be shown; show one of its fields ``. An object has no text of its own, and a JSON dump of a graph might not end. A param typed `object` doesn't take one either (decision 3: an object isn't a map). A component that should get a record gets the fields it shows.

10. **The spec changes:**
    - §8.2: the type table gains "a host's object type: its name, with its fields", and the profile's exclusions say that a host's object types are CEL's object types without protobuf's parts.
    - §8.6, *Host sources*: a host may declare object types and give a host source as objects of them. The rules of decisions 3 to 7 are written as a processor's, not the Rust API's: the checker's, the defaults, `has()`, identity, a field read once per processing, and the budget.
    - The diagnostics catalog: F024's messages for object types; a new warning for a value that doesn't fit its field (a W code, its number given when written).
    - Conformance: a case's `context.json` gains `types` and `objects` (each object's fields by type and id, with unset fields left out), so a test harness implements `Objects` from files. Cases cover every row of *Examples* below.

## Examples

The request's acceptance cases. `book` is `md.data.book`, a `Book`. "No country" means the author has no `country`; "no author" means the book has no `author`.

| Expression | All set | No country | No author |
|---|---|---|---|
| `book.author.name` | `"Frank"` | `"Frank"` | `""`, the default |
| `book.author.country.name` | `"USA"` | `""` | `""` |
| `has(book.author)` | true | true | false |
| `has(book.author.country)` | true | false | false |
| `book.author == other.author`, the same author read to different depths | true | true | true (two empty authors) |
| `task.parent.parent.name`, a task that is its parent's parent | the task's name, three reads, no loop | | |
| `book.autor` | F024: `` `Book` has no field `autor`; did you mean `author`? `` | | |
| `author.books.exists(b, b.rating > 4)`, `author.books.map(b, b.title)`, `author.books.filter(b, has(b.author))` | over the author's books, each a `Book` | | |
| `book.?author.optMap(a, a.name)` | `optional("Frank")` | `optional("Frank")` | none |
| `{{book.author}}` | F024: `` `Author` can't be shown; show one of its fields `` | | |
| `book == "book-17"` | F024: `==` can't compare `Book` and `string` | | |

On real documents:

- A reading list from a host's library: `::: each {in=(md.data.shelf) as=b}` with `{{b.title}}`, by `{{b.author.name}}`, and `::: if {when=(has(b.author.country))}` for the author's country. That works today only if the host builds every author for every book, typed one level deep.
- A task board whose tasks link to their parents: `{{t.parent.name}}`, and `md.data.tasks.filter(t, t.parent == md.data.current)` for the current task's subtasks. Today the parent has to be a copied map, and `==` between maps is refused.

## Gaps and open questions

These are listed for the review, each with what this proposal does.

- **Q1. A default chosen by the host at each read** (the request) or **declared** (decision 4)? This proposal declares them.
- **Q2. A document's `schema` on a host source that gives objects:** the host's type is the source's type. A `schema` there is ignored, with a warning? This proposal: a warning, the host's type wins.
- **Q3. Pure expressions** (§8.2, the WebAssembly `pure` call) type variables with §7.3 types only. Should they take object types, from the same `types`? This proposal: not now; it is a follow-up if a host asks.
- **Q4. Hosts configured by a file** (`compmd.config.json`: the Vite plugin, the Tauri plugin) can give host data but no function. They could declare types and give a table of objects by id, which the plugin serves as `Objects`. This proposal: the Rust and WebAssembly APIs first; a configuration form only when one of those hosts needs it.
- **Q5. Read paths** ([its design](read-paths.md)) were for hosts typing records along what an expression reads. With object types, a host doesn't need to. `Program::paths` stays, for renaming.
- **Q6. The language server** completes and hovers on object fields from the declarations it gets: from where? Its host is the editor, which has no host data today. This proposal: nothing for the language server now.
- **Gap: `size()` and `in` on an object** are refused (decision 3), where a map takes them. A host that wants a record's fields listed gives a `list` field.
- **Gap: an object passed to a component.** A component's params are JSON values given to code in the sandbox, which can't call back into the host. So a component gets fields, not objects (decision 9).

## What would change

- **`crates/processor/src/cel/`:**
  - `Type::Object(name)`, resolved through the declared types in the checker's scope, with `Display`, `fits` and `join`;
  - `Value::Object { ty, id }` and the empty object;
  - select, `has()`, `.?`, equality and the comprehensions' refusal in `check.rs` and `eval.rs`;
  - the reads through `Objects`, kept for a processing, and their cost.
- **`crates/processor/src/host.rs`:** `Objects`, `ObjectType`, and the host's declarations checked when given.
- **`crates/processor/src/load`:** a host source's `$object` values become `Value::Object`.
- **The WebAssembly build:** `Request.types` and `objectField`.
- **The spec, its changelog and conformance**, as decision 10 says; the processor's README.
