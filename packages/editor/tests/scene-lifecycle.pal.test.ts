import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { collectCommandTargetReferences } from '@type-pal/content'
import {
  type FileSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadStampTemplates,
} from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { toEditorState } from '../src/core/project-io.js'
import { projectReferenceSourceSceneId } from '../src/core/project-reference.js'
import { collectCurrentProjectReferenceIndex } from '../src/core/project-reference-adapters.js'

const root = resolve(import.meta.dirname, '../../../projects/pal')
function read(path: string) {
  try {
    return readFileSync(resolve(root, path))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
      throw new DOMException(`missing ${path}`, 'NotFoundError')
    throw error
  }
}
const source: FileSource = {
  async readText(path) {
    return read(path).toString('utf8')
  },
  async readJson<T>(path: string) {
    return JSON.parse(read(path).toString('utf8')) as T
  },
  async readBytes(path) {
    const bytes = read(path)
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  },
  async urlFor(path) {
    return path
  },
}

test('s108 的结构化自引用由删除范围排除，只保留外部阻断项', async () => {
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const shell = toEditorState(project, scenes, {}, {}, await loadStampTemplates(project))
  const canonical = {
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  }
  const s108 = scenes.find((scene) => scene.id === 's108')!
  const selfReferences = collectCommandTargetReferences(s108, 'scene:s108').filter((reference) => {
    switch (reference.target.kind) {
      case 'scene':
        return reference.target.id === 's108'
      case 'scene-entry':
      case 'scene-hook':
      case 'entity':
        return reference.target.sceneId === 's108'
      default:
        return false
    }
  })
  // e2012–e2033 的自动行为压缩后，13 组各有 40 个目标，9 组各有 65 个。
  // 以 e2000 至 e2009 为目标的引用净减 40 处，巡逻之外共 89 处。
  expect(selfReferences).toHaveLength(1_194)

  const index = collectCurrentProjectReferenceIndex(shell, canonical)
  const target = { kind: 'scene' as const, id: 's108' }
  const impact = index.deletionImpact(target, index.deletionScopeFor([target]))
  // 外部仍有 3 个进场入口、2 个场景钩子和 8 个实体地址。
  expect(impact.blockers).toHaveLength(13)
  expect(
    impact.blockers.filter((edge) => projectReferenceSourceSceneId(edge.source.owner) === 's108'),
  ).toEqual([])
  expect(
    impact.blockers.every((edge) => {
      switch (edge.target.kind) {
        case 'scene':
          return edge.target.id === 's108'
        case 'scene-entry':
        case 'scene-hook':
        case 'entity':
          return edge.target.sceneId === 's108'
        default:
          return false
      }
    }),
  ).toBe(true)
})
