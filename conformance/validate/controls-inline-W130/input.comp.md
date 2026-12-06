```compmd component=mooring
params:
  number: number
---
mooring {{number}}
```

```compmd component=harbour-map {controls}
---
The harbour, every mooring numbered.
```

Boats tie up at :mooring[mooring 12]{number=12 controls} and wait for the tide.

The map, :harbour-map[the harbour map], is on the quay; its fence's controls are left out inline, with no warning.

:: harbour-map[The harbour map] {controls=expand}
