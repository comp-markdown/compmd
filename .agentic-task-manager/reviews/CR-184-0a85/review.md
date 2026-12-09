+++
id = "01a21be9-6e81-7107-bfad-a58c57800a85"
number = 184
title = "Design: links and headings across a project"
status = "approved"
tasks = ["CMD-443"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T07:30:12Z
updated = 2026-11-27T07:47:46Z
+++

CMD-443 says to write links and headings into the language server's design first. This is that design, for review before any code: decision 15 (a project index per root), the section *Links and headings* under the features, and four questions with proposed answers.

## To decide

- **Q9:** what the project index reads. It skips `node_modules`, hidden folders and what `.gitignore` names (with the `ignore` crate, a new dependency), and stops at 10,000 files or a file over 1 MB.
- **Q10:** the warning for a reference label with no definition. That label is text in the parse tree, so the processor would list such labels (a new processor API). The alternative is no warning for labels.
- **Q11:** wiki links in plain `.md` files, through a parse option for files that aren't CompMD. This needs no spec change.
- **Q12:** CMD-443 split into five tasks, each with its own review: the index with definition, references, hover and workspace symbols; completion; the warning; rename and `willRenameFiles`; wiki links and passages.

The broken-link warning is the server's own: source `compmd`, code `broken-link`, never a spec code.
