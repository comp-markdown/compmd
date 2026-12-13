```compmd function=wifiEscape
params:
  text: string
returns: string
doc: Escapes the characters a Wi-Fi QR code's fields escape.
---
text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace(":", "\\:").replace("\"", "\\\"")
```
