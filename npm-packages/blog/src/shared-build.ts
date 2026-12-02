// A build a dev server shares among the requests that need it: the blog's, which a page of it and every file that page
// asks for come from (`cblo dev`, and a site's dev server that serves its blog). Building it again for each request ran
// dozens of whole builds side by side for one post with framed examples (each frame asks for its own files), so its
// charts waited seconds and the server ran out of memory.

/**
 * What `build` makes, built once and shared: every request until `drop()` gets the same build, those asking while it
 * builds included. A build that fails is dropped, so the next request tries again.
 *
 * @example
 * const blog = new SharedBuild(() => buildBlog(options));
 * watcher.on("all", () => blog.drop());
 * const { site } = await blog.get();
 */
export class SharedBuild<T> {
  readonly #build: () => Promise<T>;
  #built: Promise<T> | undefined;

  constructor(build: () => Promise<T>) {
    this.#build = build;
  }

  /** The build: the one made or being made, or a new one. */
  get(): Promise<T> {
    if (this.#built) return this.#built;
    const built = this.#build();
    this.#built = built;
    built.catch(() => {
      if (this.#built === built) this.#built = undefined;
    });
    return built;
  }

  /** What it builds from changed: the next `get()` builds again. */
  drop(): void {
    this.#built = undefined;
  }
}
