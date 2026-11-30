import type { AssetCatalogV1, CurrentManifest } from '@type-pal/content'

/** A sidecar file must own its path on case-insensitive directories as well. */
export function assertProjectSidecarPathAvailable(
  project: { manifest: CurrentManifest; assetCatalog: AssetCatalogV1 },
  indexedDocuments: readonly { readonly path: string }[],
  sidecar: { path: string; label: string },
): void {
  const projectPaths = [
    project.manifest.assets.catalog,
    ...Object.entries(project.manifest.content).flatMap(([key, path]) =>
      typeof path === 'string'
        ? [key === 'scenes' ? `${path.replace(/\/?$/, '/')}index.json` : path]
        : [],
    ),
    ...indexedDocuments.map((entry) => entry.path),
    ...Object.values(project.assetCatalog.assets).map((entry) => entry.path),
  ]
  const reserved = sidecar.path.toLowerCase()
  for (const path of projectPaths) {
    const key = path.toLowerCase()
    if (key === reserved || key.startsWith(`${reserved}/`) || reserved.startsWith(`${key}/`))
      throw new Error(`${sidecar.label}保留路径冲突：${sidecar.path} 与 ${path}`)
  }
}
