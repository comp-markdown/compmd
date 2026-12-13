---
md:
  data:
    - from: host:tasks?status=open&project={{md.input.project}}
      as: tasks
      schema: {title: string, due: date, project: string}
---
