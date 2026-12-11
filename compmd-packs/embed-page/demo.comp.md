---
md:
  import:
    - from: "@comp-markdown/embed-page@0"
      names: [embed-page]
---

Each example of `embed-page` shows its source, then what it draws. The pack is permissive here, with `https://compmd.dev` in its `network`, so CompMD's pages open as the page draws. A host that keeps the pack strict asks the reader first, showing the page's full address.

# A page

The page's address, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-page@0"
      names: [embed-page]
---

:: embed-page[[CompMD's site](https://compmd.dev/)]{url="https://compmd.dev/"}
````

# Taller, beside the text

A page reads better taller: `aspect-ratio` sizes the box, here in a row with what it goes with.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-page@0"
      names: [embed-page]
---

::: row {gap=m align-items=center}
:: embed-page[[The Author's Guide](https://compmd.dev/guides/authors/)]{url="https://compmd.dev/guides/authors/" max-width=24rem aspect-ratio=3/4}

**Read the guide here**, beside what the post says about it, or follow the link to the site.
::: /row
````
