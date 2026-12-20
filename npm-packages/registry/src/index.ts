// `@compmd/registry`: packs from an npm registry, resolved, fetched and checked for the processor
// (docs/resolving-registry-packs.md); and a pack index, read (the registry companion, section 6).

export { defaultCache, memoryCache, type KeptVersions, type PackCache } from "./cache.ts";
export { categoryHeading, categoryOf, compareCategories, isCategory, KNOWN_CATEGORIES } from "./category.ts";
export {
  cardsOf,
  cardsOfListed,
  groupCards,
  sortCards,
  type CardOrder,
  type Downloads,
  type CardSection,
  type ComponentCard,
  type ComponentSummary,
  demoFiles,
  type Demo,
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
  type ListedPack,
  type ListedGroup,
  type Listing,
} from "./pack-index.ts";
export { namespaceOf, writtenCall, writtenType, type EntryFunction, type FunctionParam, type FunctionSummary, type FunctionType } from "./pack-functions.ts";
export { releaseKey, type ReleaseId } from "./release-id.ts";
export { registryProxy, type ProxyOptions } from "./proxy.ts";
export { isPackName, NpmRegistry, type NpmRegistryOptions, type Registry, type VersionInfo, type Versions } from "./registry.ts";
export { DEFAULT_MAX_PACK_SIZE, resolvePacks, type ModulePlace, type Problem, type ResolveOptions, type ResolvedRequest } from "./resolve.ts";
