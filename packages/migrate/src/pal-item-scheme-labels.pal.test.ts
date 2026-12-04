import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAuthorItems, validateAuthorScenes, validateSceneIndex } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { loadPalBaseline } from './migration-baseline.js'
import { inspectPalItemSchemeRoots } from './pal-item-scheme-labels.js'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

function baselineContent() {
  const baseline = loadPalBaseline(repo)
  if (!baseline) throw new Error('缺 PAL baseline')
  const sceneIndex = validateSceneIndex(baseline.files.get('content/scenes/index.json'))
  return {
    items: validateAuthorItems(baseline.files.get('content/items.json')),
    scenes: validateAuthorScenes(sceneIndex.scenes.map((entry) => baseline.files.get(entry.path))),
  }
}

function projectContent() {
  const readJson = (path: string): unknown =>
    JSON.parse(readFileSync(resolve(repo, 'projects/pal', path), 'utf8'))
  const sceneIndex = validateSceneIndex(readJson('content/scenes/index.json'))
  return {
    items: validateAuthorItems(readJson('content/items.json')),
    scenes: validateAuthorScenes(sceneIndex.scenes.map((entry) => readJson(entry.path))),
  }
}

describe('PAL item scheme author labels', () => {
  test('author publication preserves seed scheme ownership after the four approved retirements', () => {
    const baseline = inspectPalItemSchemeRoots({
      ...baselineContent(),
      expectedSchemes: 49,
      expectedItemRoots: 11,
    })
    const current = projectContent()
    const before = structuredClone(current)
    const project = inspectPalItemSchemeRoots({
      ...current,
      expectedSchemes: 45,
      expectedItemRoots: 11,
    })

    expect(baseline).toMatchObject({
      schemes: 49,
      itemRoots: 11,
      opaqueLabels: 0,
    })
    expect(project).toMatchObject({
      schemes: 45,
      itemRoots: 11,
      opaqueLabels: 0,
    })
    const retiredSchemes = [
      ['scenes.s003.entities.e59.behaviors.auto.c8-9013d2e11d8c', '273', '紫金丹剧情方案 6'],
      ['scenes.s003.entities.e60.behaviors.auto.c8-460397709cd4', '273', '紫金丹剧情方案 7'],
      ['scenes.s003.entities.e61.behaviors.auto.c8-714c2db7894a', '273', '紫金丹剧情方案 8'],
      ['scenes.s273.entities.e4724.behaviors.auto.c8-a0ab54723b62', '292', '凤纹手绢剧情方案 3'],
    ]
    const retiredPaths = new Set(retiredSchemes.map(([path]) => path))
    const authoredNames = new Map([
      ['scenes.s001.entities.e19.behaviors.trigger.c8-74bc98f07f8e', '赠酒后：给钱托逍遥买鲜虾'],
      ['scenes.s003.entities.e62.behaviors.trigger.c8-321c0a7d7de1', '赠桂花酒：约定山神庙学剑'],
      ['scenes.s047.entities.e757.behaviors.trigger.c8-602d89c238c1', '石钥匙解锁并打开石门'],
      [
        'scenes.s273.entities.e4724.behaviors.trigger.c8-f4bde04ce9f0',
        '船商接过凤纹手绢，现出灵月宫主',
      ],
    ])
    expect(
      baseline.labels
        .filter(({ path }) => retiredPaths.has(path))
        .map(({ path, itemId, label }) => [path, itemId, label]),
    ).toEqual(retiredSchemes)
    expect(baseline.labels.filter((entry) => authoredNames.has(entry.path))).toHaveLength(4)
    expect(project.labels).toEqual(
      baseline.labels
        .filter(({ path }) => !retiredPaths.has(path))
        .map((entry) => ({ ...entry, label: authoredNames.get(entry.path) ?? entry.label })),
    )
    expect(current).toEqual(before)
    const handkerchief = project.labels.filter(({ itemId }) => itemId === '292')
    expect(handkerchief).toHaveLength(12)
  })

  test('current author-name auditing still rejects an actual item root selecting a missing scheme', () => {
    const current = projectContent()
    const root = current.items
      .flatMap((item) => item.use?.effects ?? [])
      .find((effect) => effect.kind === 'itemPrivateScript')
    if (root?.kind !== 'itemPrivateScript') throw new Error('actual PAL item root missing')
    root.script.body = [
      {
        kind: 'selectEntityBehavior',
        target: { scene: 's001', entity: 'e19' },
        channel: 'trigger',
        selection: { kind: 'use', value: 'missing-author-scheme' },
      },
    ]
    expect(() =>
      inspectPalItemSchemeRoots({
        ...current,
        expectedSchemes: 45,
        expectedItemRoots: 11,
      }),
    ).toThrow('PAL 物品剧情方案悬空引用')
  })
})
