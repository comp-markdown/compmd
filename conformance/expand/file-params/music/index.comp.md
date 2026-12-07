---
md:
  export:
    pack: "@acme/music"
    version: "1.0.0"
    names: "*"
---

```jsx component=guitar-tab runtime=react@19
export default function GuitarTab({ src }) { return null; }
```

```compmd component=guitar-tab signature
params:
  src:
    type: file
    accept: [.gp5, .musicxml]
```

```jsx component=attachment runtime=react@19
export default function Attachment({ src }) { return null; }
```

```compmd component=attachment signature
params:
  src:
    type: file
    read: false
```

```jsx component=page runtime=react@19
export default function Page({ src }) { return null; }
```

```compmd component=page signature
params:
  src: url
```

```compmd component=song
params:
  src: file
---
:: guitar-tab[The tab] {src=(src)}
```

```compmd component=scale
---
:: guitar-tab[A scale] {src=./samples/scale.gp5}
```
