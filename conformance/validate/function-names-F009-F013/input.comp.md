```compmd function=size
params:
  text: string
returns: int
---
1
```

```compmd function=int
returns: int
---
1
```

```compmd function=Shout
params:
  text: string
returns: string
---
text
```

```compmd function=echo
params:
  text: string
returns: string
---
text
```

```compmd function=echo
params:
  text: string
returns: string
---
text + text
```

```compmd function=wordy
params:
  text: string
slots: [body]
---
text
```

```compmd function=escape signature
params:
  text: string
returns: string
```

```compmd function=since
params:
  day: dat
returns: string
---
day
```
