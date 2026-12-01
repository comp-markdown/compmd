---
title: Harbour Kit, getting started
md:
  inputs:
    pm: string = npm
---

# Harbour Kit, getting started

Harbour Kit draws tide tables and harbour charts for your site. This page's tabs, steps and folding sections come with every document, without an import: `@compmd/basics`.

## Install it

Pick your package manager once: every group of tabs on this page bound to it follows.

::: tabs {selected=pm}
::: tab {label=npm}
```sh
npm install @harbour/kit
```
::: /tab
::: tab {label=pnpm}
```sh
pnpm add @harbour/kit
```
::: /tab
::: tab {label=yarn}
```sh
yarn add @harbour/kit
```
::: /tab
::: /tabs

## Set up your first port

::: steps
1. **Name your port** in `harbour.json`, by the name its harbour master uses:

   ```json
   { "port": "Lisbon" }
   ```
2. **Fetch its soundings** once; they're kept with your site.
3. **Draw its chart**, below, and put it on any page with `:: harbour-chart`.
::: /steps

## Run its first chart

::: tabs {selected=pm}
::: tab {label=npm}
```sh
npx harbour chart --port Lisbon
```
::: /tab
::: tab {label=pnpm}
```sh
pnpm dlx harbour chart --port Lisbon
```
::: /tab
::: tab {label=yarn}
```sh
yarn dlx harbour chart --port Lisbon
```
::: /tab
::: /tabs

## What it draws

A group of tabs needn't be bound: this one remembers what the reader picked by itself. Use the arrow keys between its tabs; on paper, all three print, one under the other.

::: tabs
::: tab {label="Tide table"}
| Time  | Height |
|-------|--------|
| 06:12 | 3.4 m  |
| 12:30 | 0.9 m  |
| 18:41 | 3.2 m  |
::: /tab
::: tab {label="Harbour chart"}
A chart of the harbour's soundings, its moorings and the channel in, at the scale you give it.
::: /tab
::: tab {label=Forecast}
Wind and swell for the next three days, from the port's own station.
::: /tab
::: /tabs

## When something goes wrong

Each answer folds away under its question; the browser's find in page unfolds the one it matches, and on paper they all print open.

::: foldable {summary="The chart is blank"}
Harbour Kit draws only the ports it has soundings for. Run `harbour ports` to list them, and check the name's spelling: `--port Lisboa` finds nothing, `--port Lisbon` does.
::: /foldable

::: foldable {summary="The tide times are an hour off" open=true}
The table is in the port's own time zone, summer time included. Give `--zone` to show it in yours:

```sh
harbour tides --port Lisbon --zone Europe/London
```
::: /foldable
