---
digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
---

A small one: :value[10]{of=(string(size(md.doc.digits)))}.

A runaway one: :value[too much work]{of=(string(size(md.doc.digits.map(a, md.doc.digits.map(b, md.doc.digits.map(c, md.doc.digits.map(d, md.doc.digits.map(e, a))))))))}.
