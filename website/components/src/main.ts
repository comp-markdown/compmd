import { mount } from "svelte";
// The guides' and the blog's styles, which the page's text and its cards share (the guides' shelf).
import "../../src/base.css";
import "../../src/spec.css";
import { attachSearch } from "../../src/search.ts";
import App from "./App.svelte";

const target = document.getElementById("app");
if (target) {
  // The page says it needs its script until the script runs: then the page is what it draws.
  target.replaceChildren();
  mount(App, { target });
}
// The header's search, as on every page of the site.
attachSearch(document);
