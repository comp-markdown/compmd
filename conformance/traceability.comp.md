---
md:
  version: 1
  import:
    - from: "@comp-markdown/chart@0"
      names: [chart]
    - from: "@comp-markdown/data-table@0"
      names: [data-table]
  data:
    - from: ./traceability.csv
      as: cells
      schema: {section: string, area: string, cases: number}
    - from: ./traceability-sections.csv
      as: sections
      schema: {section: string, title: string, status: string, cases: string}
    - from: ./traceability-codes.csv
      as: codes
      schema: {code: string, status: string, cases: string}
    - from: ./traceability-examples.csv
      as: examples
      schema: {section: string, line: number, example: string, status: string, cases: string}
---

# Conformance traceability

Which cases of the [conformance set](README.md) cover each section, diagnostic code and example of [the spec](../spec/compmd-spec-v1.md): a case names its sections in `case.json`'s `sections`, expects its codes in its diagnostics, and holds an example's text in its files (spec §13.2). Its data, `traceability.csv` and the `traceability-*.csv` files beside it, and this page are written by `cargo make traceability`; the coverage test fails while any is out of date, and on any subject without cases.

Sections: :value[67]{of=(string(size(md.data.sections)))}, :value[62]{of=(string(size(md.data.sections.filter(r, r.status == "cases"))))} with cases, :value[5]{of=(string(size(md.data.sections.filter(r, r.status == "left out"))))} left out on purpose, :value[0]{of=(string(size(md.data.sections.filter(r, r.status == "none"))))} without.

Diagnostic codes: :value[73]{of=(string(size(md.data.codes)))}, :value[72]{of=(string(size(md.data.codes.filter(r, r.status == "cases"))))} with cases, :value[1]{of=(string(size(md.data.codes.filter(r, r.status == "left out"))))} left out on purpose, :value[0]{of=(string(size(md.data.codes.filter(r, r.status == "none"))))} without.

Examples: :value[35]{of=(string(size(md.data.examples)))}, :value[35]{of=(string(size(md.data.examples.filter(r, r.status == "cases"))))} with cases, :value[0]{of=(string(size(md.data.examples.filter(r, r.status == "left out"))))} left out on purpose, :value[0]{of=(string(size(md.data.examples.filter(r, r.status == "none"))))} without.

## Sections by area

Each cell is the number of cases of an area (a folder of the set) that name the section, not counting its subsections.

:: chart[The cases of each area that name each section, in traceability.csv] {type=heatmap rows=(md.data.cells) x=area y=section value=cases scale=log xlabel=Area ylabel=Section height=90rem}

## Sections

Each section's cases: those that name it in `case.json`'s `sections`.

::: data-table {rows=(md.data.sections)}
The sections and their cases are in [traceability-sections.csv](traceability-sections.csv).
::: /data-table

## Diagnostic codes

Each code of the catalog (spec §10.2) and the cases that expect it.

::: data-table {rows=(md.data.codes)}
The codes and their cases are in [traceability-codes.csv](traceability-codes.csv).
::: /data-table

## Examples

Each `md` and `yaml` block of the spec, by its section, its line and its first line, and the cases that hold it.

::: data-table {rows=(md.data.examples)}
The examples and their cases are in [traceability-examples.csv](traceability-examples.csv).
::: /data-table
