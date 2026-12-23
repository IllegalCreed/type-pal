// Load the TypeScript graph once, including the native codec and compiler.
// Re-registering the TS loader on every restore stacks resolution hooks.
export { buildEntityLifecycleReferenceIndex } from '../../packages/content/src/index.ts'
export {
  projectProgramDigest,
  verifyCheckpointSource,
} from '../../packages/reforge/src/checkpoint-content.ts'
export { loadAllScenes, loadCurrentProjectFrom } from '../../packages/reforge/src/project-loader.ts'
export {
  normalizeCurrentSave,
  preflightCurrentSave,
} from '../../packages/reforge/src/save/current-codec.ts'
