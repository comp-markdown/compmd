---
md:
  version: 1
  data:
    - from: ./team.yaml
      as: team
    - from: ./plans.csv
      as: plans
      schema: {name: string, price: number, seats: number}
    - from: "@myorg/ui/icons.json"
      as: icons
    - from: ./site.comp.md
      as: site
    - from: https://api.example.com/status.json
      as: status
      cache: 1h
      fallback: ./status.json
---

::: each {in=(md.data.team.filter(p, p.active)) as=p join=list}
- **{{p.name}}**, {{p.role}}
::: /each
