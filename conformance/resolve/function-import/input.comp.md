---
network: "Harbour;Guest"
host: ana lima
md:
  import:
    - from: ./text-functions.comp.md
      functions: "*"
    - from: "@acme/qr-code"
      functions: [wifiEscape, hidden]
    - from: ./other/text.comp.md
      functions: [initial]
    - from: ./other/text.comp.md
      functions: [initial]
      as: names
---

Welcome, :value[host]{of=(text.shout(md.doc.host))} (:value[A]{of=(names.initial(md.doc.host))}).

Network: :value[network]{of=(qrCode.wifiEscape(md.doc.network))}.
