## editors/emacs/README.md:22 · round 1 · t1
> From MELPA, with MELPA in `package-archives`:

- [x] **Hakan Serce** · 2026-11-27T06:49:42Z · c1
  where is the step to publish it to MELPA? Is there a task I am missing?
  - **claude:89a77ee9** · 2026-11-27T06:49:58Z · c2
    It is CMD-451, *Publish compmd-ts-mode, and list it on MELPA*: you asked for the publishing steps as tasks of their own after the 0.12 release (CMD-449), so it depends on CMD-449. It covers the first split to `comp-markdown/compmd-ts-mode` and the MELPA recipe PR (`melpa/compmd-ts-mode` is the recipe it sends). This README describes the package once it is listed; until then, the `package-vc-install` line below works.
