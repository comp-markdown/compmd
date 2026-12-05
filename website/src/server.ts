// The site's pages rendered on the server, for the prerender (`scripts/prerender.ts`).
import type { ComponentProps } from "svelte";
import { render } from "svelte/server";
import type { BookProps } from "../build/book.ts";
import type { RenderedPage } from "../build/prerender.ts";
import App from "./App.svelte";
import BlogLayout from "./BlogLayout.svelte";
import Book from "./Book.svelte";
import Guide from "./Guide.svelte";
import NotFound from "./NotFound.svelte";
import Spec from "./Spec.svelte";

/** The landing page, which the client hydrates. */
export function renderPage(): RenderedPage {
  const { head, body } = render(App);
  return { head, body };
}

/** A version of the spec, static: nothing hydrates it. */
export function renderSpecPage(props: ComponentProps<typeof Spec>): RenderedPage {
  const { head, body } = render(Spec, { props });
  return { head, body };
}

/** A page of the guides, static: nothing hydrates it. */
export function renderGuidePage(props: ComponentProps<typeof Guide>): RenderedPage {
  const { head, body } = render(Guide, { props });
  return { head, body };
}

/** The blog's layout, static: the site's header and footer around `content`, where each page of the blog goes. */
export function renderBlogLayout(props: ComponentProps<typeof BlogLayout>): RenderedPage {
  const { head, body } = render(BlogLayout, { props });
  return { head, body };
}

/** The page a wrong address gets, static. */
export function renderNotFoundPage(): RenderedPage {
  const { head, body } = render(NotFound);
  return { head, body };
}

/** A book of the guides as one page, for its PDF. */
export function renderBookPage(props: BookProps): RenderedPage {
  const { head, body } = render(Book, { props });
  return { head, body };
}
