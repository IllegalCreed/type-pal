import type { CurrentManifest, EntryPoint } from '@type-pal/content'

/** Resolve the configured direct-start entry without introducing an array-order fallback. */
export function findDefaultEntry(manifest: CurrentManifest): EntryPoint | undefined {
  return manifest.entryPoints.find((entry) => entry.id === manifest.defaultEntryId)
}
