// `@compmd/registry`: packs from an npm registry, resolved, fetched and checked for the processor
// (docs/resolving-registry-packs.md); and a pack index, read (the registry companion, section 6).

export { defaultCache, memoryCache, type KeptVersions, type PackCache } from "./cache.ts";
export { categoryOf, isPackCategory, PACK_CATEGORIES, PACK_CATEGORY_LABELS, type PackCategory } from "./category.ts";
export {
  CARD_GROUP_LABELS,
  CARD_GROUPS,
  cardsOf,
  groupCards,
  type CardGroup,
  type CardSection,
  type ComponentCard,
  fileUrl,
  groupListed,
  importOf,
  importYaml,
  inPack,
  isListedName,
  isListedVersion,
  listedCategory,
  newestVersion,
  PACK_INDEX,
  readDemo,
  readEntry,
  readLists,
  type DeclaredParam,
  type Entry,
  type EntryComponent,
  type FetchText,
  type Listed,
  type ListedGroup,
} from "./pack-index.ts";
export { releaseKey, type ReleaseId } from "./release-id.ts";
export { registryProxy, type ProxyOptions } from "./proxy.ts";
export { isPackName, NpmRegistry, type NpmRegistryOptions, type Registry, type VersionInfo, type Versions } from "./registry.ts";
export { DEFAULT_MAX_PACK_SIZE, resolvePacks, type ModulePlace, type Problem, type ResolveOptions, type Resolved } from "./resolve.ts";
