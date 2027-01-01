import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  type CommandTargetReference,
  collectCommandTargetReferences,
  rewriteExplicitSceneReferences,
  validateAuthorScenes,
  validateSceneIndex,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'

const repo = resolve(import.meta.dirname, '../../..')
const read = (path: string): unknown =>
  JSON.parse(readFileSync(resolve(repo, 'projects/pal', path), 'utf8'))
const index = validateSceneIndex(read('content/scenes/index.json'))
const scenes = validateAuthorScenes(index.scenes.map((entry) => read(entry.path)))

function targetSceneId(reference: CommandTargetReference): string | undefined {
  switch (reference.target.kind) {
    case 'scene':
      return reference.target.id
    case 'scene-entry':
    case 'scene-hook':
    case 'entity':
      return reference.target.sceneId
    default:
      return undefined
  }
}

function targetWithScene(reference: CommandTargetReference, sceneId: string): unknown {
  switch (reference.target.kind) {
    case 'scene':
      return { ...reference, target: { ...reference.target, id: sceneId } }
    case 'scene-entry':
    case 'scene-hook':
    case 'entity':
      return { ...reference, target: { ...reference.target, sceneId } }
    default:
      return reference
  }
}

describe('PAL full-tree scene copy differential', () => {
  test('294 场景逐一 self 全改、external 多重集不变且输入不 mutate', () => {
    expect(scenes).toHaveLength(294)
    const selfCounts: Array<{ id: string; count: number }> = []
    for (const scene of scenes) {
      const beforeBytes = JSON.stringify(scene)
      const before = collectCommandTargetReferences(scene, `scene:${scene.id}`)
      const self = before.filter((reference) => targetSceneId(reference) === scene.id)
      const external = before.filter((reference) => targetSceneId(reference) !== scene.id)
      const copyId = `${scene.id}-copy`
      const copied = rewriteExplicitSceneReferences(scene, scene.id, copyId)
      const after = collectCommandTargetReferences(copied, `scene:${scene.id}`)

      if (scene.id === 's019') {
        // The farewell prepares both the pose and the visibility of Ling'er before the reveal.
        const preparation =
          'scene:s019.hooks.onEnter.variants.legacy-001.flow.stages[0].entry.prepare'
        const targets = after.filter(({ where }) => where.startsWith(`${preparation}[`))
        expect(
          targets.filter(
            ({ target }) =>
              target.kind === 'entity' && target.sceneId === copyId && target.entityId === 'e283',
          ),
        ).toHaveLength(2)
      }

      expect(JSON.stringify(scene), `${scene.id}: input mutated`).toBe(beforeBytes)
      expect(
        after.filter((reference) => targetSceneId(reference) === scene.id),
        `${scene.id}: source SceneId remains`,
      ).toEqual([])
      expect(
        after.filter((reference) => targetSceneId(reference) === copyId),
        `${scene.id}: rewritten self multiset`,
      ).toEqual(self.map((reference) => targetWithScene(reference, copyId)))
      expect(
        after.filter((reference) => targetSceneId(reference) !== copyId),
        `${scene.id}: external multiset`,
      ).toEqual(external)
      selfCounts.push({ id: scene.id, count: self.length })
    }

    const withSelf = selfCounts.filter(({ count }) => count > 0)
    expect(withSelf).toHaveLength(246)
    // s199 prepares the embrace before the first visible frame. The tower's
    // water animation in s168 now sets frames without reissuing every facing.
    expect(withSelf.filter(({ id }) => id === 's168' || id === 's199')).toEqual([
      { id: 's168', count: 361 },
      { id: 's199', count: 1 },
    ])
    expect([...selfCounts].sort((left, right) => right.count - left.count).slice(0, 5)).toEqual([
      { id: 's019', count: 1339 },
      { id: 's108', count: 1194 },
      // L35725 retires 21 repeated self-targets per actor, L35799 retires six.
      // The two maps use those programs 5/7 and 4/3 times respectively.
      { id: 's176', count: 736 },
      { id: 's186', count: 447 },
      { id: 's244', count: 438 },
    ])
  })
})
