import type { ProjectMap } from '@type-pal/content'

/** Author map IDs may also be members of Object.prototype. */
export function mapDocumentById(
  documents: Readonly<Record<string, ProjectMap>>,
  mapId: string,
): ProjectMap | undefined {
  return Object.hasOwn(documents, mapId) ? documents[mapId] : undefined
}

/** Publish a lookup with only loaded documents, even for consumers that use bracket access. */
export function mapDocumentLookup(
  documents: Record<string, ProjectMap>,
): Record<string, ProjectMap> {
  if (Object.getPrototypeOf(documents) === null) return documents
  const lookup = { ...documents }
  Object.setPrototypeOf(lookup, null)
  return lookup
}
