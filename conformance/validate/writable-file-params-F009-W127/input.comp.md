```jsx component=sketch runtime=react@19
export default function Sketch({ src, plan, notes, page, outline }) { return null; }
```

```compmd component=sketch signature
params:
  src: {type: file, write: true, accept: [.excalidraw]}
  plan: {type: file?, write: maybe, accept: [.excalidraw]}
  notes: {type: string?, write: true}
  page: {type: file?, write: true, read: false, accept: [.excalidraw]}
  outline: {type: file?, write: true}
  draft: {type: file?, write: true, accept: [.excalidraw, .MD]}
```

:: sketch[The garden plan] {src=https://example.org/plan.excalidraw}
