---
version: v2.14
released: 2026-10-21
---

:value[minor]{of=(md.doc.version.matches(r"^v\d+\.\d+$") ? "minor" : "other")}, :value[2026]{of=(md.doc.released.captures(r"(\d+)-(\d+)-(\d+)").optMap(g, g[0]).orValue(""))}, :value[none]{of=(md.doc.version.captures(r"(\d+)").hasValue() ? "found" : "none")}.

:value[a literal]{of=(string(md.doc.version.matches(md.doc.released)))}

:value[RE2's]{of=(string(md.doc.version.matches(r"(?x)v")))}
