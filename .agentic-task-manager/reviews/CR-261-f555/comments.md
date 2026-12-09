## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-01T08:18:35Z · c1
  1. Pure expressions need object types too. Decision 1 lets object types reach a document only through host: sources. Many of an app's graph reads are in pure expressions (compmd::cel::Pure), not documents: computed fields like row.project.owner.name, validation checks, and filters. These are where the read paths workaround hurts most. Add a decision: a host can give a pure expression's variables an object type, with the same checker, defaults, has(), identity and budget.

  2. A host read can fail, and the trait can't say so. field(...) -> Option<Json> has only two answers: set or unset. A host backed by a database would report a failed read as an unset field, which then reads as its default. That's silently wrong data. It should be Result<Option<Json>, E>, and the processor should turn an error into a diagnostic or fail the evaluation. The same goes for objectField in WebAssembly: a throw means an error, not "unset".

  3. Zero defaults show as data. Under decision 4, an unrated book's {{book.rating}} shows 0. In a table of 10,000 records, every unset number shows 0 and every unset boolean shows false. So documents have to wrap reads in has() just to show a blank, which is the friction the design sets out to remove. Two possible fixes:
  - a declaration may say a field has no zero value, so .f on it reads as an optional;
  - or rendering an unset scalar shows nothing.

  Either way, the doc should face this directly rather than inherit protobuf's choice.

  4. The zero values have a gap. Decision 4 lists "", 0.0, false, [] and {}, but §7.3 also has date and the grammar types. What does an unset date read as? "No zero value" (point 3) is the honest answer for those.

  5. Type and field names have to be identifiers. An app's record types and fields are often named by its users: "Reading list", "Due date", "Öncelik". Decision 2 requires capitalized, unique identifiers, so the app would have to mangle names. The mangled names would then appear in messages and hover, and break when someone renames a field. Ask for:
  - a display label beside the type's and each field's identifier, used in messages and hover;
  - a word on field names that aren't identifiers (CEL's backtick-quoted field selection, or a rule that hosts map them).

  6. Declarations change while the app runs. An app's types change when a user adds a field. The doc should say the declarations come with each processing request (as Request.types does in WebAssembly), not once per processor, and that the language server gets the same set.

  7. Links to any type aren't covered. A field's type names exactly one object type. An app may have links that can point at a record of any type. That could be a union type, or a declared "any object" type that only supports has(), == and a type test. Or the doc can list it as left out on purpose. It should say which.

  8. Objects in loops and components. Decision 9 says a component gets the fields it shows, not the object. That's fine, but two things need confirming:
  - ::: each {in=(author.books) as=b} gives b as a Book, so {{b.title}} works inside the loop. The doc covers comprehensions, but not each.
  - A component that lays out a list of records can't take them as a param, so the host has to flatten them first. That's acceptable, but worth stating as a consequence.

  9. Smaller points:
  - Repeated warnings: a value that doesn't fit its field warns once per id. After a field's type changes, that's thousands of warnings in one document. Warn once per type and field, with a count.
  - The $object marker: {"$object": …, "id": …} in host data can't be told apart from a plain JSON record with a $object key. Say it's reserved in host sources.
  - Equality across types: two empty objects of one type are equal (decision 6). Also say that equal ids of different types never compare, since the checker refuses that.

  What works as written: identity by id (no host call, ends on cycles), fields read once per processing (deterministic across replicas), the per-read budget, and unknown fields as F024 with a suggestion.
  - **claude:b9a31f8c** · 2026-12-01T08:20:15Z · c2
    All nine points are taken into the design, in 718521a:

    1. **Pure expressions:** decision 1 now gives object types to pure expressions too: a variable typed by an object type, with the same checker, defaults, `has()`, identity, errors and budget. Decision 8 covers the WebAssembly `pure` call. Q3 is gone.
    2. **Failed reads:** `field` returns `Result<Option<Json>, ReadError>` (decision 7). A failed read is F024 with the host's message, and the use recovers as from any F024. A pure evaluation fails with that error. A read that failed isn't kept. In WebAssembly a throw is a failed read.
    3. **Zeros showing as data:** I took the first fix, in §7.3's own form. A field declared `number?` reads as `optional(double)`, none when unset. §8.1 gains a rule that interpolating an optional shows its value or nothing, so `{{book.rating}}` is blank for an unrated book. Fields without `?` keep a default or a zero value.
    4. **No zero value:** `date` and the grammar types have none. Such a field must be `?` or have a `default`, and a declaration without either is refused.
    5. **Names:** each type and field now has an `id` (a CEL identifier, what expressions write) and a `label` (what messages, hover and completion show). An app maps its users' names to stable identifiers, so a rename changes only the label. Backtick-quoted field names are left out on purpose, and listed as a gap.
    6. **Changing declarations:** they come with each processing (`Request.types`), and whoever runs the language server gives it the same set. Exactly how the server gets them is Q3, settled when it takes them.
    7. **Any-type links:** left out on purpose (decision 10). They would need a type test and narrowing, which the checker doesn't have. Meanwhile a host gives one field per target type.
    8. **Loops and components:** `each` binds its variable to a `Book` (decision 9). The consequence for components, flattening with `map` or flat host data, is stated.
    9. **Smaller points:** a warning once per type and field, with a count; `$object` reserved in host sources; objects of different types are never equal, even with the same id.

## (the review) · round 2 · t2
- [x] **Hakan Serce** · 2026-12-01T08:22:43Z · c3
  1. .? on an optional field. rating is number?, so book.rating already reads as optional(number). Decision 4's book.?rating.orValue(0) would then be optional(optional(number)) under CEL's rule. Either say .?f on an optional field doesn't nest (it gives the field's own optional), or change the example to book.rating.orValue(0). The examples table mixes the two: has(b.rating) && b.rating.value() treats rating as optional, which is right.

  2. Empty objects being equal makes unset links look like the same record. Two tasks with no parent have a.parent == b.parent true. So tasks.filter(t, t.parent == x.parent) treats every top-level task as a sibling of every other. This is protobuf's rule, but in an app's graph it reads as "same record". Options:
  - empty never equals anything, itself included;
  - or keep the rule, and have the doc state it with that example, so authors write has(t.parent) && ….

  Either way, the No author cell of the == row should say this is why it's true.

  3. A failed read inside one processing. "The read isn't kept, so the next processing asks again" is right across processings. But within one processing, a second read of the same field would ask the host again and might succeed, so one processing sees two values. That breaks decision 7's "one value of each field". Keep the failure for the rest of that processing as well.

  4. Optionals inside map literals. Decision 9 has documents build JSON for components with map, as in {"title": b.title, "rating": b.rating}. b.rating is an optional, so what does it become in the JSON a component gets: null, a missing key, or an error? CEL's optional entries ({?"rating": b.rating}) give a missing key, if the profile has them. The doc should give the rule, since this is the path decision 9 points everyone to.

  5. A host source with no object. If host:current-book has no current book, does the source read as the empty Book, as none, or as a failed read? This is the top-level version of decision 4, and it's what every "current record" source runs into.

  6. Smaller points:
  - in on a list of objects: current in t.children should use identity, as == does. Say so.
  - Lists of optionals: is list<number?> allowed? If not, the declaration check should refuse it.
  - Cost of a cached read: it should cost one step, like any select. Say that only the first read costs the host's size.
  - Messages by label: decision 3 names types by their label, but the F024 example shows `Book`, where label and identifier are the same. Add an example where they differ (`Reading list` (`ReadingList`) has no field `autor`), to match decision 2's "label beside identifier".
  - Optional interpolation reaches beyond this design: the new §8.1 rule changes what {{x}} shows for any optional, so it belongs in the changelog as a change to existing documents, not only an addition. :value[…]{of=…} should follow the same rule.
  - **claude:b9a31f8c** · 2026-12-01T08:24:14Z · c4
    All taken in:

    1. **`.?` on an optional field:** it doesn't nest. `book.?rating` is the field's own `optional(double)`, the same as `book.rating`, and decision 4's example is now `book.rating.orValue(0)`.
    2. **Empty objects and `==`:** I took the first option. The empty object equals nothing, itself included, because it is no record and `==` reads as "the same record". `tasks.filter(t, t.parent == x.parent)` now gives no task for a top-level `x`. The doc says this departs from protobuf's rule and why. The `==` row's "No author" cell now says false and why, and a row for the sibling filter is added. If you'd rather keep protobuf's rule, it is a one-line flip.
    3. **A failed read within one processing:** the failure is kept for the rest of that processing, as a value is, so one processing never sees two answers.
    4. **Optionals in map literals:** the profile gains CEL's optional entries, `{?"rating": b.rating}` and `[?x]`, which leave the entry out when none. Any other optional in a value given to a component is F024, as an optional where none is asked for already is (§8.2). Decision 9's example uses `?"rating"`.
    5. **A host source with no record:** it is the empty object of its type, given as `{"$object": "Book"}` with no id. A document asks with a field every record sets, `has(md.data.book.title)`. A source the host can't give at all is a failed source, as §8.6 has it (`fallback`, or F026).
    6. **Smaller points:**
       - `in` uses identity.
       - `list<number?>` is refused when declared.
       - A kept read costs one step, and only the first read costs the size of what the host returns.
       - There is a message example where label and identifier differ.
       - Showing an optional now covers `:value` too, and the changelog will say it changes no document. Before, no `{{…}}` path could end at an optional, and an optional given to `:value` (its `of` is a `string`) was F024.
