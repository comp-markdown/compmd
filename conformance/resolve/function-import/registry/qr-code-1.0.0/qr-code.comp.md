---
md:
  export:
    pack: "@acme/qr-code"
    version: "1.0.0"
    functions: [wifiEscape]
---

```compmd function=wifiEscape
params:
  text: string
returns: string
doc: Escapes the characters a Wi-Fi QR code's fields escape.
---
text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace(":", "\\:")
```

```compmd function=hidden
params:
  text: string
returns: string
---
text
```
