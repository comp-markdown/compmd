// A blog's `blog.config.json` (docs/blog-tool.md, decision 2): its title, address, author and language, its
// comments, and its default social image.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { messageOf } from "./message-of.ts";
import { socialImageOf, type SocialImage } from "./social-image.ts";
import { DEFAULT_TIMEZONE, isTimeZone } from "./zone-day.ts";

/** A blog's comments, by their provider: giscus alone for now, each other a key of its own (decision 7). */
export interface Comments {
  giscus: Giscus;
}

/** Comments as a repository's GitHub Discussions, through giscus: what giscus.app gives for the repository. */
export interface Giscus {
  /** The repository, `owner/name`. */
  repo: string;
  /** Its id, as giscus.app gives it. */
  repoId: string;
  /** The Discussions category the posts' discussions are in. */
  category: string;
  /** Its id, as giscus.app gives it. */
  categoryId: string;
}

/** A blog's configuration. */
export interface BlogConfig {
  title: string;
  /** Its address, ending in `/`: `https://host/blog/`. */
  url: string;
  /** Who writes it, when a post doesn't say. */
  author: string;
  /** Its language, a BCP 47 tag: `en` when it doesn't say. */
  lang: string;
  /**
   * The time zone its days are in, an IANA name (`Europe/Istanbul`): `UTC` when it doesn't say. A post dated after the
   * build's day in it is scheduled, and left out until a build on that day.
   */
  timezone: string;
  /** One sentence on what it is, for the list's description and the feed's subtitle. */
  description?: string;
  /** Its comments; none when it has no `comments`. */
  comments?: Comments;
  /** The image a link to any of its pages shows, when a post has none of its own: `defaultSocialImage`; none without it. */
  defaultSocialImage?: SocialImage;
}

/** What is wrong with a blog: its configuration, a post, a command's arguments. Its message says what to fix. */
export class BlogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlogError";
  }
}

/** The configuration's file in a blog's folder. */
export const CONFIG = "blog.config.json";

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** Whether `tag` is a language tag, as the pages' dates are formatted in: `Intl` refuses one that isn't (audit B17). */
function isLanguageTag(tag: string): boolean {
  try {
    Intl.getCanonicalLocales(tag);
    return true;
  } catch {
    return false;
  }
}

/** `given`, read as a blog's configuration. @throws BlogError naming every field that is missing or wrong. */
export function configOf(given: unknown): BlogConfig {
  const fields = (typeof given === "object" && given !== null ? given : {}) as Record<string, unknown>;
  const problems: string[] = [];
  for (const name of ["title", "url", "author"] as const) if (!isText(fields[name])) problems.push(`\`${name}\` is missing`);
  if (isText(fields.url) && !/^https?:\/\/[^/]+\/(.*\/)?$/.test(fields.url)) problems.push("`url` is an http(s) address ending in `/`");
  for (const name of ["lang", "description", "timezone"] as const) if (fields[name] !== undefined && !isText(fields[name])) problems.push(`\`${name}\` is text`);
  if (isText(fields.lang) && !isLanguageTag(fields.lang)) problems.push("`lang` is a language tag (BCP 47), such as `en` or `pt-BR`");
  if (isText(fields.timezone) && !isTimeZone(fields.timezone)) problems.push("`timezone` is a time zone's IANA name, such as `Europe/Istanbul` or `UTC`");
  const comments = fields.comments as Record<string, unknown> | undefined;
  const giscus = comments?.giscus as Record<string, unknown> | undefined;
  if (comments !== undefined && Object.keys(comments).some((name) => name !== "giscus")) problems.push("`comments` names its provider: `giscus` is the one there is");
  else if (comments !== undefined && !["repo", "repoId", "category", "categoryId"].every((name) => isText(giscus?.[name]))) {
    problems.push("`comments.giscus` has `repo`, `repoId`, `category` and `categoryId`, as giscus.app gives them");
  }
  const image = fields.defaultSocialImage === undefined || !isText(fields.url) ? undefined : socialImageOf(fields.defaultSocialImage, "defaultSocialImage", fields.url);
  if (image && "problem" in image) problems.push(image.problem);
  if (problems.length > 0) throw new BlogError(`${CONFIG}: ${problems.join("; ")}`);
  const config: BlogConfig = { title: fields.title as string, url: fields.url as string, author: fields.author as string, lang: (fields.lang as string | undefined) ?? "en", timezone: (fields.timezone as string | undefined) ?? DEFAULT_TIMEZONE };
  if (isText(fields.description)) config.description = fields.description;
  if (giscus !== undefined) config.comments = { giscus: { repo: giscus.repo as string, repoId: giscus.repoId as string, category: giscus.category as string, categoryId: giscus.categoryId as string } };
  if (image && "image" in image) config.defaultSocialImage = image.image;
  return config;
}

/** The configuration of the blog in `dir`. @throws BlogError when it is missing, isn't JSON, or is wrong. */
export async function readConfig(dir: string): Promise<BlogConfig> {
  let text: string;
  try {
    text = await readFile(join(dir, CONFIG), "utf8");
  } catch {
    throw new BlogError(`${dir} has no ${CONFIG}: it is what makes a folder a blog`);
  }
  try {
    return configOf(JSON.parse(text));
  } catch (error) {
    if (error instanceof BlogError) throw error;
    throw new BlogError(`${CONFIG} isn't JSON: ${messageOf(error)}`);
  }
}
