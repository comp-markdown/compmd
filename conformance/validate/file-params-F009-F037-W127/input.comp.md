```jsx component=viewer runtime=react@19
export default function Viewer({ src, page, picked, notes }) { return null; }
```

```compmd component=viewer signature
params:
  src:
    type: file
    default: ./sample.pdf
  page:
    type: file?
    read: maybe
  picked: input<file>?
  notes:
    type: string?
    accept: [.txt]
```

:: viewer[The minutes] {src=ftp://example.org/minutes.pdf}
