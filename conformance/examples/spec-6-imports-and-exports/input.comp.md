---
md:
  version: 1
  import:
    - from: "@myorg/ui@1"
      names: [card, callout]
    - from: "@other/kit"
      names:
        - name: card
          as: promo
    - from: ./chart.jsx
      names: [chart]
    - from: "@acme/icons"
      names: "*"
    - from: "@acme/harbour-look@1"
      fonts: [harbour-serif]
    - from: "@comp-markdown/qr-code@0"
      functions: [wifiEscape]
      as: qr
  export:
    pack: "@myorg/release-kit"
    version: "1.2.0"
    names: [callout, { name: chart, as: trend-chart }]
    fonts: [harbour-serif]
    functions: [releaseLabel]
---
