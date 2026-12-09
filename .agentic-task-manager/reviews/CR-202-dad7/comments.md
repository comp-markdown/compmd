## docs/typed-values-in-cel.md:54 · round 1 · t1
> - **Zero padding.** `1:05` needs `%02d`, which decision 4 leaves out: `value % 60 < 10 ? "0" + string(...)` works, but is clumsy. Add widths (`%02d`, `%5.1f`) to `format`?

- [x] **Hakan Serce** · 2026-11-28T00:03:23Z · c1
  add

## docs/typed-values-in-cel.md:55 · round 1 · t2
> - **`int` from a matched group.** `int(g[0])` is an error on `""` (an optional group that took no part); the examples use `double`, which is too. A pattern with optional groups needs `md.parseNumber` on each, or separate patterns, as above.

- [x] **Hakan Serce** · 2026-11-28T00:03:23Z · c2
  ok
