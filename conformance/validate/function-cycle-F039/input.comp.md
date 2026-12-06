---
count: 3
---

```compmd function=countdown
params:
  n: int
returns: string
---
n == 0 ? "lift-off" : countdown(n - 1)
```

```compmd function=even
params:
  n: int
returns: boolean
---
n == 0 || odd(n - 1)
```

```compmd function=odd
params:
  n: int
returns: boolean
---
n != 0 && even(n - 1)
```

```compmd function=twice
params:
  n: number
returns: number
---
n * 2
```

Doubled: :value[6]{of=(string(twice(md.doc.count)))}.
