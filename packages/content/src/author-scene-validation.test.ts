import { describe, expect, test } from 'vitest'
import { createReferenceProject } from './__tests__/reference-project.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { collectAssetReferences } from './asset.js'
import type { AuthorSceneDef } from './author-scene.js'
import type { EntityDef } from './index.js'
import { validateAuthorScenes } from './validate-author.js'

function sceneWithDialogue() {
  const { scene, entity } = createReferenceProject()
  const actor = {
    ...entity,
    initialPage: 'default',
    pages: [{ id: 'default', label: '默认', trigger: 'talk' }],
    behaviors: {
      trigger: {
        talk: {
          label: '对话',
          order: 0,
          flow: { kind: 'stages', initial: 'start', stages: [{ id: 'start', body: [] }] },
        },
      },
    },
  } satisfies AuthorSceneDef['entities'][number]
  return { scene, actor }
}

test('场景战斗曲的生效阶段必须能在本场景对应的触发行为中解析', () => {
  const { scene, actor } = sceneWithDialogue()
  const gate = { entity: actor.id, behavior: 'talk', stage: 'start' }
  const base = { ...scene, entities: [actor], battleMusicStage: gate }
  const valid = { ...base, battleMusic: 'battle-music' }
  expectAcceptsUnchanged(validateAuthorScenes, [valid])
  const path = 'scenes[0].battleMusicStage'
  const staged = { ...valid, battleMusicStage: { ...gate, otherwise: 'before' } }
  expectAcceptsUnchanged(validateAuthorScenes, [staged])
  expect(collectAssetReferences({ scenes: [staged] })).toContainEqual({
    asset: 'before',
    expectedKind: 'music',
    where: `${path}.otherwise`,
    site: `${path}.otherwise`,
    origin: { kind: 'scene', id: scene.id, section: 'battleMusic' },
  })
  for (const otherwise of ['', null, ' ', 3]) {
    expectRejectUnchanged(
      validateAuthorScenes,
      [{ ...valid, battleMusicStage: { ...gate, otherwise } }],
      `${path}.otherwise: 需要有效的音乐资源 ID`,
    )
  }
  expectRejectUnchanged(
    validateAuthorScenes,
    [base],
    `${path}: 需要场景战斗曲和有效的实体、触发行为、阶段`,
  )
  for (const key of ['entity', 'behavior', 'stage']) {
    expectRejectUnchanged(
      validateAuthorScenes,
      [{ ...valid, battleMusicStage: { ...gate, [key]: 'missing' } }],
      `${path}: 本场景不存在指定的触发阶段`,
    )
  }
})

test('战斗曲的备选传送条件只能指向同场景的真实传送阶段', () => {
  const { scene, actor } = sceneWithDialogue()
  const flow = actor.behaviors.trigger.talk.flow
  const exit = { label: '离洞', order: 0, flow }
  const hook = { variants: { exit }, initial: 'exit' }
  const gate = {
    entity: actor.id,
    behavior: 'talk',
    stage: 'start',
    alsoOnTeleport: { hook: 'exit', stage: 'start' },
  }
  const sceneWithExit = {
    ...scene,
    entities: [actor],
    battleMusic: 'music',
    battleMusicStage: gate,
    hooks: { onTeleport: hook },
  }
  expectAcceptsUnchanged(validateAuthorScenes, [sceneWithExit])
  const reason = 'scenes[0].battleMusicStage.alsoOnTeleport: 本场景不存在指定的传送阶段'
  expectRejectUnchanged(
    validateAuthorScenes,
    [{ ...sceneWithExit, hooks: { onEnter: hook } }],
    reason,
  )
  for (const alsoOnTeleport of [
    { hook: 'exit', stage: 'missing' },
    { hook: 'toString', stage: 'start' },
  ]) {
    expectRejectUnchanged(
      validateAuthorScenes,
      [{ ...sceneWithExit, battleMusicStage: { ...gate, alsoOnTeleport } }],
      reason,
    )
  }
})

test('preserves entity IDs when display labels match or are absent', () => {
  const { scene, actor } = sceneWithDialogue()
  const input = [
    {
      ...scene,
      entities: [
        { ...actor, id: 'guard', label: '苗人' },
        { ...actor, id: 'chief', label: '苗人' },
        { ...actor, id: 'merchant' },
      ],
    },
  ]
  const before = deepSnapshot(input)
  expect(validateAuthorScenes(input)).toEqual(before)
  expect(input).toEqual(before)
  expect(input[0]?.entities.map((entity) => entity.id)).toEqual(['guard', 'chief', 'merchant'])
})

test('rejects a string coordinate at the entity placement boundary', () => {
  const { scene, actor } = sceneWithDialogue()
  const input = [{ ...scene, entities: [actor] }]
  expectAcceptsUnchanged(validateAuthorScenes, input)
  const invalid = [{ ...scene, entities: [{ ...actor, pos: { ...actor.pos, col: '2' } }] }]
  expect(() => validateAuthorScenes(invalid)).toThrow(
    new Error('scenes[0].entities[0].pos.col: 期望有限数'),
  )
})

type AllowsOnlyNoFacing<T extends { facing?: never }> = T
export type ZoneDirectionContract = AllowsOnlyNoFacing<Extract<EntityDef, { zone: true }>>

test('retains actor, sprite and touch zone placement as distinct entity kinds', () => {
  const { scene, entity, actor } = createReferenceProject()
  const entities: AuthorSceneDef['entities'] = [
    { ...entity, hidden: false, collide: false, zBias: 0 },
    { id: 'image', sprite: actor.spriteId, pos: entity.pos, facing: 'left' },
    { id: 'touch', zone: true, pos: entity.pos },
  ]
  const output = validateAuthorScenes([{ ...scene, entities }])
  expect(output[0]?.entities).toEqual(entities)
})

test('rejects a facing value on a placed zone', () => {
  const { scene, entity } = createReferenceProject()
  expectRejectUnchanged(
    validateAuthorScenes,
    [{ ...scene, entities: [{ id: 'touch', zone: true, pos: entity.pos, facing: 'down' }] }],
    'scenes[0].entities[0].facing: zone 无朝向',
  )
})

test.each([
  { field: 'numeric id', fields: { id: 1, zone: true }, error: 'id: 期望非空 id' },
  { field: 'blank id', fields: { id: ' ', zone: true }, error: 'id: 期望非空 id' },
  { field: 'array actor', fields: { actor: ['hero'] }, error: 'actor: 期望 string' },
  { field: 'null sprite', fields: { sprite: null }, error: 'sprite: 期望 string' },
  { field: 'false zone', fields: { zone: false }, error: 'zone: 期望 true' },
  {
    field: 'text hidden',
    fields: { sprite: 'sprite.hero', hidden: 'false' },
    error: 'hidden: 期望 boolean',
  },
  {
    field: 'numeric collide',
    fields: { sprite: 'sprite.hero', collide: 0 },
    error: 'collide: 期望 boolean',
  },
  {
    field: 'text layer',
    fields: { sprite: 'sprite.hero', zBias: '1' },
    error: 'zBias: 期望有限数',
  },
])('rejects an invalid entity field: $field', ({ fields, error }) => {
  const { scene, entity } = createReferenceProject()
  const input = [{ ...scene, entities: [{ id: entity.id, pos: entity.pos, ...fields }] }]
  expectRejectUnchanged(validateAuthorScenes, input, `scenes[0].entities[0].${error}`)
})

test.each([
  { label: 'empty', value: '' },
  { label: 'whitespace', value: '   ' },
  { label: 'null', value: null },
  { label: 'number', value: 42 },
  { label: 'object', value: {} },
  { label: 'array', value: [] },
])('rejects an explicit $label entity label', ({ value }) => {
  const { scene, actor } = sceneWithDialogue()
  const input = [{ ...scene, entities: [{ ...actor, label: value }] }]
  expect(() => validateAuthorScenes(input)).toThrow(
    new Error('scenes[0].entities[0].label: 期望非空字符串'),
  )
})

test('keeps a named page behavior and a named teleport hook through validation', () => {
  const { scene, actor } = sceneWithDialogue()
  const input = [
    {
      ...scene,
      entities: [actor],
      hooks: {
        onTeleport: {
          initial: 'leave',
          variants: { leave: { ...actor.behaviors.trigger.talk, label: '离场' } },
        },
      },
    },
  ] satisfies AuthorSceneDef[]
  const before = deepSnapshot(input)
  expect(validateAuthorScenes(input)).toEqual(before)
  expect(input).toEqual(before)
})

test('rejects a scene hook outside hooks and an inline page trigger', () => {
  const { scene, actor } = sceneWithDialogue()
  expect(() => validateAuthorScenes([{ ...scene, onEnter: [] }])).toThrow(
    new Error('scenes[0].onEnter: current 作者态脚本必须位于 hooks.onEnter'),
  )
  const invalidPage = { ...actor.pages[0], trigger: { on: 'interact', stages: [{ body: [] }] } }
  expect(() =>
    validateAuthorScenes([{ ...scene, entities: [{ ...actor, pages: [invalidPage] }] }]),
  ).toThrow(new Error('scenes[0].entities[0].pages[0].trigger: 期望非空字符串'))
})

test('allows a behavior registry without pages and rejects an orphaned initial page', () => {
  const { scene, actor } = sceneWithDialogue()
  const { initialPage, pages: _pages, ...withoutPages } = actor
  const control = [{ ...scene, entities: [withoutPages] }]
  const before = deepSnapshot(control)
  expect(validateAuthorScenes(control)).toEqual(before)
  expect(() =>
    validateAuthorScenes([{ ...scene, entities: [{ ...withoutPages, initialPage }] }]),
  ).toThrow(new Error('scenes[0].entities[0].initialPage: 必须与非空 pages 一起声明'))
})

describe('spatial admission of author scenes', () => {
  function sceneWithNamedEntry() {
    const { scene, entity, actor } = createReferenceProject()
    const named = { label: '西门', pos: scene.entry.pos, facing: 'left' } as const
    return { entity, actor, named, scene: { ...scene, entries: { west: named } } }
  }

  test('retains a registered named entry and validates the key independently', () => {
    const { scene, named } = sceneWithNamedEntry()
    expect(validateAuthorScenes([scene])[0]?.entries).toEqual({ west: named })
    expect(() => validateAuthorScenes([{ ...scene, entries: { '': named } }])).toThrow(
      new Error('scenes[0].entries: 命名落点 id 不能为空'),
    )
  })

  test('requires an explicit position in a named entry', () => {
    const { scene, named } = sceneWithNamedEntry()
    const { pos: _pos, ...withoutPosition } = named
    expect(() => validateAuthorScenes([{ ...scene, entries: { west: withoutPosition } }])).toThrow(
      new Error('scenes[0].entries.west: 缺键 "pos"'),
    )
  })

  test.each([
    ['label', { label: 3 }, 'label: 期望 string'],
    ['orientation', { facing: 'south' }, 'facing: 期望 up/down/left/right'],
  ])('rejects an invalid named entry %s', (_field, patch, reason) => {
    const { scene, named } = sceneWithNamedEntry()
    expect(() =>
      validateAuthorScenes([{ ...scene, entries: { west: { ...named, ...patch } } }]),
    ).toThrow(new Error(`scenes[0].entries.west.${reason}`))
  })

  test.each([0, 2])('requires exactly one character, sprite or zone owner, not %s', (owners) => {
    const { scene, entity, actor } = sceneWithNamedEntry()
    const { id, pos } = entity
    const valid = entity
    expect(validateAuthorScenes([{ ...scene, entities: [valid] }])[0]?.entities).toEqual([valid])
    const invalid = owners === 0 ? { id, pos } : { ...valid, sprite: actor.spriteId }
    expect(() => validateAuthorScenes([{ ...scene, entities: [invalid] }])).toThrow(
      new Error(`scenes[0].entities[0]: 须恰有 actor/sprite/zone 之一(现 ${owners} 个)`),
    )
  })

  test('reports a missing floor coordinate at the default scene entry', () => {
    const { scene } = sceneWithNamedEntry()
    const { col, row } = scene.entry.pos
    expect(() =>
      validateAuthorScenes([{ ...scene, entry: { ...scene.entry, pos: { col, row } } }]),
    ).toThrow(new Error('scenes[0].entry.pos: 缺键 "height"'))
  })
})
