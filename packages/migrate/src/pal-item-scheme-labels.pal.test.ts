import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAuthorItems, validateAuthorScenes, validateSceneIndex } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { inspectPalItemSchemeRoots } from './pal-item-scheme-labels.js'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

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
    // The 49 historical trigger addresses, owners and original labels from 2c6678e54.
    // Keep an independent expectation without loading full scenes from a retired baseline.
    const seed = [
      ['scenes.s186.entities.e3133.behaviors.trigger.c8-ada8a05f3c2f', '263', '风灵珠剧情方案'],
      ['scenes.s137.entities.e2332.behaviors.trigger.c8-33211f0dd717', '271', '布包剧情方案'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-f0eb9cfbf43b', '271', '布包剧情方案 2'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-adc3f9a19936', '271', '布包剧情方案 3'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-aa132f81f20b', '271', '布包剧情方案 4'],
      ['scenes.s097.entities.e1782.behaviors.trigger.c8-4ddfec39e30e', '271', '布包剧情方案 5'],
      [
        'scenes.s001.entities.e19.behaviors.trigger.c8-74bc98f07f8e',
        '272',
        '赠酒后：给钱托逍遥买鲜虾',
      ],
      [
        'scenes.s003.entities.e62.behaviors.trigger.c8-321c0a7d7de1',
        '272',
        '赠桂花酒：约定山神庙学剑',
      ],
      ['scenes.s001.hooks.onEnter.variants.c8-731fd69bc3f4', '273', '紫金丹剧情方案'],
      ['scenes.s004.entities.e101.behaviors.trigger.c8-18260e3b04d3', '273', '紫金丹剧情方案 2'],
      ['scenes.s004.entities.e102.behaviors.trigger.c8-a49fcfb469c6', '273', '紫金丹剧情方案 3'],
      ['scenes.s004.entities.e103.behaviors.trigger.c8-96cfd20629e0', '273', '紫金丹剧情方案 4'],
      ['scenes.s004.entities.e104.behaviors.trigger.c8-b7ccf413fdd9', '273', '紫金丹剧情方案 5'],
      ['scenes.s003.entities.e59.behaviors.auto.c8-9013d2e11d8c', '273', '紫金丹剧情方案 6'],
      ['scenes.s003.entities.e60.behaviors.auto.c8-460397709cd4', '273', '紫金丹剧情方案 7'],
      ['scenes.s003.entities.e61.behaviors.auto.c8-714c2db7894a', '273', '紫金丹剧情方案 8'],
      ['scenes.s003.entities.e59.behaviors.trigger.c8-ed1d621e396b', '273', '紫金丹剧情方案 9'],
      ['scenes.s013.entities.e200.behaviors.trigger.c8-297728a43c0a', '273', '紫金丹剧情方案 10'],
      ['scenes.s004.entities.e95.behaviors.trigger.c8-f04b1ec7b076', '273', '紫金丹剧情方案 11'],
      ['scenes.s002.entities.e34.behaviors.trigger.c8-e5c9958448aa', '273', '紫金丹剧情方案 12'],
      ['scenes.s051.entities.e876.behaviors.trigger.c8-c79ffa02dfec', '284', '钓竿剧情方案'],
      ['scenes.s049.entities.e830.behaviors.trigger.c8-399fa4daabe1', '284', '钓竿剧情方案 2'],
      ['scenes.s049.hooks.onEnter.variants.c8-9d186873b205', '286', '六神丹剧情方案'],
      ['scenes.s053.entities.e905.behaviors.trigger.c8-9c72a3fbf458', '286', '六神丹剧情方案 2'],
      ['scenes.s053.entities.e908.behaviors.trigger.c8-d51e059934fe', '286', '六神丹剧情方案 3'],
      ['scenes.s049.entities.e813.behaviors.trigger.c8-d175236a94ed', '286', '六神丹剧情方案 4'],
      ['scenes.s053.entities.e904.behaviors.trigger.c8-a962aeca50ea', '286', '六神丹剧情方案 5'],
      ['scenes.s118.entities.e2167.behaviors.trigger.c8-a8371e99d252', '287', '情书剧情方案'],
      ['scenes.s118.entities.e2165.behaviors.trigger.c8-b88cfe32b808', '287', '情书剧情方案 2'],
      ['scenes.s118.entities.e2165.behaviors.trigger.c8-52f500a4f853', '288', '玉佩剧情方案'],
      ['scenes.s100.entities.e1814.behaviors.trigger.c8-111ec5fb644a', '288', '玉佩剧情方案 2'],
      ['scenes.s100.entities.e1817.behaviors.trigger.c8-bbe7bfb24978', '288', '玉佩剧情方案 3'],
      ['scenes.s047.entities.e757.behaviors.trigger.c8-602d89c238c1', '289', '石钥匙剧情方案'],
      ['scenes.s192.entities.e3302.behaviors.auto.c8-a3ab3a119e22', '291', '香蕉剧情方案'],
      ['scenes.s192.entities.e3301.behaviors.trigger.c8-ace628880e93', '291', '香蕉剧情方案 2'],
      ['scenes.s192.entities.e3300.behaviors.trigger.c8-7e64ec2dc136', '291', '香蕉剧情方案 3'],
      ['scenes.s273.hooks.onEnter.variants.c8-440a584eee79', '292', '凤纹手绢剧情方案'],
      ['scenes.s268.hooks.onEnter.variants.c8-e8b842591a52', '292', '凤纹手绢剧情方案 2'],
      ['scenes.s273.entities.e4724.behaviors.auto.c8-a0ab54723b62', '292', '凤纹手绢剧情方案 3'],
      ['scenes.s273.entities.e4728.behaviors.auto.c8-ce8bb918cff0', '292', '凤纹手绢剧情方案 4'],
      ['scenes.s273.entities.e4727.behaviors.auto.c8-ac7ee72b9150', '292', '凤纹手绢剧情方案 5'],
      ['scenes.s273.entities.e4726.behaviors.auto.c8-7f025c388a79', '292', '凤纹手绢剧情方案 6'],
      ['scenes.s273.entities.e4723.behaviors.auto.c8-3278127a7af6', '292', '凤纹手绢剧情方案 7'],
      ['scenes.s273.entities.e4727.behaviors.auto.c8-0c47a1f79fad', '292', '凤纹手绢剧情方案 8'],
      ['scenes.s268.entities.e4673.behaviors.trigger.c8-b3088e3c8aaf', '292', '凤纹手绢剧情方案 9'],
      ['scenes.s273.entities.e4726.behaviors.auto.c8-119ab4af0281', '292', '凤纹手绢剧情方案 10'],
      ['scenes.s273.entities.e4728.behaviors.auto.c8-900c5edf30b3', '292', '凤纹手绢剧情方案 11'],
      ['scenes.s273.entities.e4729.behaviors.auto.c8-80a10b0fd027', '292', '凤纹手绢剧情方案 12'],
      [
        'scenes.s273.entities.e4724.behaviors.trigger.c8-f4bde04ce9f0',
        '292',
        '凤纹手绢剧情方案 13',
      ],
    ] as const
    const labels = seed.map(([path, itemId, label]) => ({
      path,
      itemId,
      label,
      id: path.slice(path.lastIndexOf('.') + 1),
    }))
    const current = projectContent()
    const before = structuredClone(current)
    const project = inspectPalItemSchemeRoots({
      ...current,
      expectedSchemes: 45,
      expectedItemRoots: 11,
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
      ['scenes.s186.entities.e3133.behaviors.trigger.c8-ada8a05f3c2f', '风灵珠已驱雾'],
      ['scenes.s192.entities.e3302.behaviors.auto.c8-a3ab3a119e22', '小猴赶来'],
      ['scenes.s192.entities.e3301.behaviors.trigger.c8-ace628880e93', '递出香蕉'],
      ['scenes.s192.entities.e3300.behaviors.trigger.c8-7e64ec2dc136', '递出香蕉'],
      ['scenes.s137.entities.e2332.behaviors.trigger.c8-33211f0dd717', '归还布包：告知古董商死讯'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-f0eb9cfbf43b', '接到失而复得的布包'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-adc3f9a19936', '清点失物后质问二人'],
      ['scenes.s097.entities.e1782.behaviors.auto.c8-aa132f81f20b', '怀疑二人私藏葫芦'],
      ['scenes.s097.entities.e1782.behaviors.trigger.c8-4ddfec39e30e', '归还布包时清点失物'],
      ['scenes.s051.entities.e876.behaviors.trigger.c8-c79ffa02dfec', '钓获鲤鱼：归还钓竿'],
      ['scenes.s049.entities.e830.behaviors.trigger.c8-399fa4daabe1', '使用钓竿：在桥上钓鱼'],
      ['scenes.s049.hooks.onEnter.variants.c8-9d186873b205', '灵儿康复后回村'],
      ['scenes.s049.entities.e813.behaviors.trigger.c8-d175236a94ed', '让路后为三人指路'],
      ['scenes.s053.entities.e904.behaviors.trigger.c8-a962aeca50ea', '服下六神丹：灵儿苏醒归队'],
      ['scenes.s118.entities.e2167.behaviors.trigger.c8-a8371e99d252', '误递情书：夫人疑问'],
      [
        'scenes.s118.entities.e2165.behaviors.trigger.c8-b88cfe32b808',
        '递交阿辉情书：阿香托还玉佩',
      ],
      [
        'scenes.s118.entities.e2165.behaviors.trigger.c8-52f500a4f853',
        '说明玉佩来源：阿香拒绝两人',
      ],
      ['scenes.s100.entities.e1814.behaviors.trigger.c8-111ec5fb644a', '玉佩归属：阿德承认赠佩'],
      ['scenes.s100.entities.e1817.behaviors.trigger.c8-bbe7bfb24978', '追问玉佩：阿辉否认赠佩'],
      ['scenes.s001.entities.e19.behaviors.trigger.c8-74bc98f07f8e', '赠酒后：给钱托逍遥买鲜虾'],
      ['scenes.s003.entities.e62.behaviors.trigger.c8-321c0a7d7de1', '赠桂花酒：约定山神庙学剑'],
      ['scenes.s047.entities.e757.behaviors.trigger.c8-602d89c238c1', '石钥匙解锁并打开石门'],
      [
        'scenes.s273.entities.e4724.behaviors.trigger.c8-f4bde04ce9f0',
        '船商接过凤纹手绢，现出灵月宫主',
      ],
    ])
    expect(
      labels
        .filter(({ path }) => retiredPaths.has(path))
        .map(({ path, itemId, label }) => [path, itemId, label]),
    ).toEqual(retiredSchemes)
    expect(labels.filter((entry) => authoredNames.has(entry.path))).toHaveLength(23)
    expect(project.labels).toEqual(
      labels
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
