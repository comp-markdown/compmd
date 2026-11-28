---
distance: " 12.5 "
elapsed: "1,000"
---

:value[12.5 km]{of=("%.1f km".format([md.parseNumber(md.doc.distance).orValue(0.0)]))}, :value[none]{of=(md.parseNumber(md.doc.elapsed).hasValue() ? "a number" : "none")}, :value[1:05]{of=("%d:%02d".format([65 / 60, 65 % 60]))}, :value[  7.5|100%]{of=("%5.1f|%d%%".format([7.5, 100]))}.

:value[one value a verb]{of=("%d %d".format([1]))}
