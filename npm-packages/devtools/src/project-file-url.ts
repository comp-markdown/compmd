/**
 * The URL of the project's file at `path` (relative to the project, `/` between folders; a folder's ends in `/`) where
 * the preview's server serves the project's files, `files`: each name encoded, so a page's base and a changed file's
 * URL are written alike.
 *
 * @example
 * projectFileUrl("songs/my tune.gp", "http://127.0.0.1:4000/t/files/"); // "http://127.0.0.1:4000/t/files/songs/my%20tune.gp"
 * projectFileUrl("notes/", "http://127.0.0.1:4000/t/files/"); // "http://127.0.0.1:4000/t/files/notes/"
 */
export const projectFileUrl = (path: string, files: string): string => new URL(path.split("/").map(encodeURIComponent).join("/"), files).href;
