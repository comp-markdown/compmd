+++
id = "01a251dd-14e6-74da-98e5-edfe1111309e"
number = 393
title = "Processor: file and url params"
status = "approved"
tasks = ["CMD-633"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T18:56:13Z
updated = 2026-12-07T19:14:10Z
+++

The processor side of a component's files (spec §7.3, §8.6, §12.1, §12.3, as CMD-632 wrote them). Both conformance cases pass: `expand/file-params` and `validate/file-params-F009-F037-W127`.

- **Types.** `file` and `url` are type names; a param of either takes a destination (`Form::Destination`: relative, `https:` or `http:`), or a URL of a scheme the host names as its own, F009 otherwise. CEL reads them as strings, so a `compmd` definition passes one on.
- **The host's own schemes.** `Policy` gains `schemes` (`["app"]`), the processor's side of the renderer's `ownSchemes`, with the same field in `@compmd/processor`'s `Policy` type. This is a choice of mine: the spec says the host names them, and `Policy` is the host's §15 configuration the processor already gets. Please check you agree with the place.
- **The long form.** `accept` and `read` are read for a `file` param and kept in the parse tree; misused (another type, or not a list of strings and a boolean) they are W127, at the value, beside the signature's other W127s.
- **No default.** A `file` or `url` default is F009 at the default, and dropped, so the param is required unless `?`.
- **F037.** `input<file>` and `input<url>`, with its own message. The field that says where is renamed `refused_at`, since it now covers both cases.
- **The expanded tree.** A host-language component's `file` or `url` param has its value resolved as a link's (`Env::base_of`, so `src=(src)` resolves against the caller), F026 when it leaves the root, and `destination`, `pack`, `accept` and `read: false` beside it (`expanded::ParamDestination`, flattened into `Param`).
- **W134.** Checked in validation, where a use's literal value meets its declaration: a relative `file` value written in a root folder document that names no file. A host says whether it has the folder's files through `Files::has_file`, `None` by default (a page that hands over some files says nothing); the language server's `EditorFiles` answers from the editor and the disk, and the conformance runner's case folder answers too. Validation now takes the host's files for it.
- **The Developer's Guide.** Chapter 20 has `Files::has_file` and `Policy`'s `schemes`. Chapter 26 lists W134 under *Only in the Rust crate*, since a host on WebAssembly can't say a file is missing, and W133 under *In the catalogue, not reported* until the renderer gets files.
- **Tidying.** A URL's scheme and whether it is relative were written three times; they are one module now, `url_scheme`.

Left for CMD-634: the renderer's and the sandbox's side (`ExpandedParam`'s new keys in `@compmd/render`, getting the files, W133).
