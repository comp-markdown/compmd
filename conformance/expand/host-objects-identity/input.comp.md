---
md:
  data:
    - from: host:tasks
      as: tasks
    - from: host:task
      as: task
    - from: host:none
      as: none
---

The task's parent's parent is :value[x]{of=(md.data.task.parent.parent.name)}. Its siblings: :value[x]{of=(md.list(md.data.tasks.filter(t, t.parent == md.data.task.parent).map(t, t.name)))}. Siblings of a top-level task: :value[x]{of=(string(size(md.data.tasks.filter(t, t.parent == md.data.tasks[2].parent))))}. An unset parent equals itself: :value[x]{of=(string(md.data.tasks[2].parent == md.data.tasks[2].parent))}. Around the cycle: :value[x]{of=(string(md.data.task.parent.parent == md.data.task))}, :value[x]{of=(string(md.data.task in md.data.tasks))}. No record: :value[x]{of=(string(has(md.data.none.name)))} [{{md.data.none.name}}].
