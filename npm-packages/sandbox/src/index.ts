// @compmd/sandbox: CompMD components in a browser at the spec's trust levels
// (docs/running-components-in-the-sandbox.md), in four layers: the protocol (`@compmd/sandbox/protocol`), the frame
// runtime (in the frame documents), the host runtime, and defaults.
export { createSandbox, type Sandbox, type SandboxOptions, type View, type ViewEvents, type ViewOptions, type ViewSpliceOptions } from "./sandbox.ts";
export type { DocumentFileSource, DocumentFolderOptions, FileKind } from "./document-folder.ts";
export { diagnosticOf, type SandboxDiagnostic } from "./protocol/messages.ts";
export { HostRuntime, type HostEvents, type HostRuntimeOptions, type ModuleSource } from "./host/runtime.ts";
export type { RefusedStyle } from "./refused-styles.ts";
export type { BundleModuleSource } from "./found.ts";
export { frameUse, type UseFrame, type UseFrameOptions } from "./use.ts";
export { hostClient, localHost, serveHost, type Caller, type HostApi, type HostClient, type HostSource } from "./host-api.ts";
export { BASICS, basics } from "./basics/index.ts";
export { networkPolicy } from "./frame/narrow.ts";
export { shikiHighlight, type ShikiOptions } from "./highlight/highlight.ts";
export {
  allowOrigins,
  askWithDialog,
  loadData,
  localAnswers,
  originQuestion,
  type AllowOriginsOptions,
  type AskOrigin,
  type ConfiguredOrigins,
  type LoadDataOptions,
  type LoadedData,
  type OriginAnswer,
  type OriginAnswers,
  type OriginKind,
} from "./origins.ts";
export { ImageGate, type ImageDecision, type ImageGateOptions } from "./image-gate.ts";
export { HostFiles } from "./host-files.ts";
export { FILE_CAP } from "./capped-body.ts";
export type { OpenFile } from "./file-offer.ts";
export { cacheStorage, COMPILER, compiledKey, type CompiledModule, type CompiledCache } from "./compiled-cache.ts";
export { Observer } from "./observer.ts";
export type { Observation, ObservedEvent } from "./observation.ts";
export type { FrameId, GoneReason, ObserverEntry, Renders } from "./protocol/observed.ts";
// eslint-disable-next-line @typescript-eslint/no-deprecated -- the old name stays exported, deprecated, until 2.0
export type { Gone } from "./protocol/observed.ts";
