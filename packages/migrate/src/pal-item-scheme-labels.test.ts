import {
  type AuthorCommand,
  type AuthorItemData,
  type AuthorSceneDef,
  type AuthorStagesFlow,
  type SceneTimelineTrack,
  validateAuthorItems,
  validateAuthorScenes,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  selectHook as hook,
  schemeItem as item,
  scheme,
  selectBehavior,
  stages,
} from './__tests__/item-scheme-fixtures.js'
import {
  expectedPalAuthorItemSchemes,
  inspectPalItemSchemeRoots,
} from './pal-item-scheme-labels.js'

function scene(args: {
  hookBody?: AuthorCommand[]
  behaviors?: Record<string, { label: string; order: number; flow: AuthorStagesFlow }>
}): AuthorSceneDef {
  return {
    id: 's001',
    mapId: 'map-1',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'e1',
        pos: { col: 0, row: 0, height: 0 },
        zone: true,
        behaviors: { auto: args.behaviors ?? {} },
      },
    ],
    ...(args.hookBody
      ? {
          hooks: {
            onEnter: {
              variants: {
                'c8-hook': {
                  label: '信物剧情方案 3',
                  order: 20,
                  flow: stages(args.hookBody),
                },
              },
            },
          },
        }
      : {}),
  }
}

function inspect(args: Parameters<typeof inspectPalItemSchemeRoots>[0]) {
  return inspectPalItemSchemeRoots({
    ...args,
    items: validateAuthorItems(args.items),
    scenes: validateAuthorScenes(args.scenes),
  })
}

describe('PAL item scheme label invariant', () => {
  test('取物奖励不会伪造成物品用途脚本的选择关系', () => {
    const authored = scene({})
    authored.entities[0]!.behaviors = {
      trigger: {
        search: {
          label: '找到信物',
          order: 0,
          flow: {
            kind: 'acquisition',
            recipe: 'builtin/item/pickup',
            stages: { available: { id: 'first' } },
            rewards: [{ kind: 'item', itemId: '292', count: 1 }],
            notice: { kind: 'silent' },
          },
        },
      },
    }
    expect(
      inspect({
        items: [item('292', '信物', [])],
        scenes: [authored],
        expectedSchemes: 0,
        expectedItemRoots: 0,
      }),
    ).toMatchObject({ schemes: 0, itemRoots: 0, labels: [] })
  })

  test('沿 hooks[channel].variants 与固有挂载方案闭包，并按 order + id 稳定消歧', () => {
    const result = inspect({
      items: [item('292', '信物', [hook('c8-hook')])],
      scenes: [
        scene({
          hookBody: [selectBehavior('c8-b'), selectBehavior('c8-a')],
          behaviors: {
            'c8-a': {
              label: '信物剧情方案 2',
              order: 20,
              flow: stages([
                {
                  kind: 'repeat',
                  count: 2,
                  body: [{ kind: 'confirm', onYes: [selectBehavior('c8-b')], onNo: [] }],
                },
              ]),
            },
            'c8-b': { label: '信物剧情方案', order: 10, flow: stages([]) },
          },
        }),
      ],
      expectedSchemes: 3,
    })

    expect(result).toMatchObject({
      schemes: 3,
      itemRoots: 1,
      opaqueLabels: 0,
    })
    expect(result.labels.map(({ id, label }) => [id, label])).toEqual([
      ['c8-b', '信物剧情方案'],
      ['c8-a', '信物剧情方案 2'],
      ['c8-hook', '信物剧情方案 3'],
    ])
  })

  test('零 root fail-loud', () => {
    expect(() =>
      inspect({
        items: [item('1', '孤儿', [])],
        scenes: [
          scene({
            behaviors: {
              'c8-orphan': { label: '孤儿剧情方案', order: 1, flow: stages([]) },
            },
          }),
        ],
        expectedSchemes: 1,
      }),
    ).toThrow(/零 item root/)
  })

  test('作者可读名称保留，审计不把它重新生成为物品序号名', () => {
    const input = {
      items: [item('292', '信物', [selectBehavior('custom')])],
      scenes: [
        scene({
          behaviors: {
            custom: { label: '交还信物后的告别', order: 0, flow: stages([]) },
          },
        }),
      ],
      expectedSchemes: 1,
      expectedItemRoots: 1,
    }
    const before = structuredClone(input)
    expect(inspect(input).labels).toEqual([
      {
        id: 'custom',
        itemId: '292',
        path: 'scenes.s001.entities.e1.behaviors.auto.custom',
        label: '交还信物后的告别',
      },
    ])
    expect(input).toEqual(before)
  })

  test('多 root fail-loud', () => {
    expect(() =>
      inspect({
        items: [
          item('1', '甲', [selectBehavior('c8-shared')]),
          item('2', '乙', [selectBehavior('c8-shared')]),
        ],
        scenes: [
          scene({
            behaviors: {
              'c8-shared': { label: '甲剧情方案', order: 1, flow: stages([]) },
            },
          }),
        ],
        expectedSchemes: 1,
      }),
    ).toThrow(/多个 item root/)
  })

  test('选择图成环 fail-loud', () => {
    expect(() =>
      inspect({
        items: [item('1', '循环', [selectBehavior('c8-a')])],
        scenes: [
          scene({
            behaviors: {
              'c8-a': { label: '循环剧情方案', order: 1, flow: stages([selectBehavior('c8-b')]) },
              'c8-b': { label: '循环剧情方案 2', order: 2, flow: stages([selectBehavior('c8-a')]) },
            },
          }),
        ],
        expectedSchemes: 2,
      }),
    ).toThrow(/选择图成环/)
  })

  test('悬空选择 fail-loud', () => {
    expect(() =>
      inspect({
        items: [item('1', '悬空', [selectBehavior('c8-missing')])],
        scenes: [scene({})],
        expectedSchemes: 1,
      }),
    ).toThrow(/悬空引用/)
  })

  test('opaque label fail-loud', () => {
    expect(() =>
      inspect({
        items: [item('1', '药', [selectBehavior('c8-old')])],
        scenes: [
          scene({
            behaviors: {
              'c8-old': { label: '物品剧情行为 123456789abc', order: 1, flow: stages([]) },
            },
          }),
        ],
        expectedSchemes: 1,
      }),
    ).toThrow(/opaque label/)
  })
})

describe('PAL publication census follows exact authored retirements', () => {
  test('an inn auto counts as replaced only if its own actor moves in the live trigger', () => {
    const track = (
      entity: string,
      body: SceneTimelineTrack['cues'][number]['body'],
      sceneId = 's003',
    ) => ({
      id: entity,
      label: entity,
      target: { scene: sceneId, entity },
      cues: [{ atMs: 100, body }],
    })
    const leader = track('e59', [{ kind: 'nudgeEntity', dx: -4, dy: 2 }])
    const left = track('e60', [{ kind: 'nudgeEntity', dx: 0, dy: 4 }])
    const right = track('e61', [{ kind: 'nudgeEntity', dx: 4, dy: 2 }])
    const actor = (id: string): AuthorSceneDef['entities'][number] => ({
      id,
      pos: { col: 0, row: 0, height: 0 },
      zone: true,
    })
    function withExit(tracks: SceneTimelineTrack[]): AuthorSceneDef {
      return {
        ...scene({}),
        id: 's003',
        entities: [
          {
            ...actor('e59'),
            behaviors: {
              trigger: {
                'c8-ed1d621e396b': scheme('苗人离开', 0, [
                  { kind: 'sceneTimeline', label: '走出门口', tracks },
                ]),
              },
            },
          },
          actor('e60'),
          actor('e61'),
        ],
      }
    }
    const exterior = { ...scene({}), id: 's004', entities: [actor('e60')] }
    const expected = (inn: AuthorSceneDef) =>
      expectedPalAuthorItemSchemes([], validateAuthorScenes([inn, exterior]))

    const current = withExit([leader, left, right])
    expect(expected(current)).toBe(46)
    const innLeader = current.entities.find(({ id }) => id === 'e59')
    if (!innLeader?.behaviors) throw new Error('缺苗人头领')
    innLeader.behaviors.auto = { 'c8-9013d2e11d8c': scheme('仍运行的旧走位', 1) }
    expect(expected(current)).toBe(49)
    expect(
      expected(
        withExit([leader, track('e60', [{ kind: 'setEntityFacing', facing: 'down' }]), right]),
      ),
    ).toBe(49)
    expect(
      expected(
        withExit([leader, track('e60', [{ kind: 'nudgeEntity', dx: 0, dy: 4 }], 's004'), right]),
      ),
    ).toBe(49)
    const unmodifiedInn = scene({})
    unmodifiedInn.id = 's003'
    expect(expected(unmodifiedInn)).toBe(49)
  })

  test('the handkerchief retirement still requires the item to run the surviving trigger', () => {
    const owner: AuthorSceneDef['entities'][number] = {
      id: 'e4724',
      pos: { col: 0, row: 0, height: 0 },
      zone: true,
      behaviors: { trigger: { 'c8-f4bde04ce9f0': scheme('接过手绢', 0) } },
    }
    const sceneWithHandkerchief = { ...scene({}), id: 's273', entities: [owner] }
    const directUse = item('292', '凤纹手绢', [
      { kind: 'runEntityTrigger', target: { scene: 's273', entity: 'e4724' } },
    ])
    const use = (items: AuthorItemData[]) =>
      expectedPalAuthorItemSchemes(
        validateAuthorItems(items),
        validateAuthorScenes([sceneWithHandkerchief]),
      )

    expect(use([directUse])).toBe(48)
    expect(use([item('292', '凤纹手绢', [])])).toBe(49)
    owner.behaviors = { ...owner.behaviors, auto: { 'c8-a0ab54723b62': scheme('旧自动', 1) } }
    expect(use([directUse])).toBe(49)
  })
})
