import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validateSceneIndex,
} from '@type-pal/content'
import { assertMigrationFilePath } from '../migration-path.js'

/** Follow the shipped manifest and scene index. An unregistered file on disk is not a scene. */
export function readRegisteredProject(id: 'demo' | 'pal') {
  const root = fileURLToPath(new URL(`../../../../projects/${id}/`, import.meta.url))
  const readJson = (path: string): unknown =>
    JSON.parse(readFileSync(assertMigrationFilePath(root, path, id), 'utf8'))
  const { manifest } = validateCurrentManifestStartup(readJson('manifest.json'))
  function contentPath(key: string) {
    const path = manifest.content[key]
    if (!path) throw new Error(`${id} manifest.content.${key} 缺失`)
    return path
  }
  const indexPath = contentPath('scenes').replace(/\/?$/, '/index.json')
  const index = validateSceneIndex(readJson(indexPath), indexPath)
  const { defaultEntry } = validateCurrentManifestStartup(
    manifest,
    index.scenes.map(({ id }) => id),
  )
  const scenes = validateAuthorScenes(index.scenes.map((entry) => readJson(entry.path)))
  for (const [position, entry] of index.scenes.entries()) {
    if (scenes[position]?.id !== entry.id)
      throw new Error(`${entry.path} 与场景编号 ${entry.id} 不一致`)
  }
  const readContent = (key: string) => readJson(contentPath(key))
  return { manifest, defaultEntry, scenes, readContent, readJson }
}
