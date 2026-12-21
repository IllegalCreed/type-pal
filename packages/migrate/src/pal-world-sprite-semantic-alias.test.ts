import { type AuthorSceneDef, type SpriteDef, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import { assertPalWorldSpriteBindings } from './pal-world-sprite-semantic-alias.js'

function aliasesFixture() {
  const semantic: SpriteDef = {
    id: 'li-xiaoyao',
    asset: 'sprite.pal.002',
    label: '李逍遥',
    layout: { kind: 'directional', framesPerDir: 3 },
  }
  const [authorScene] = validateAuthorScenes([
    {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [{ id: 'e1', pos: { col: 0, row: 0, height: 0 }, sprite: 'li-xiaoyao' }],
    },
  ])
  if (!authorScene) throw new Error('Missing validated scene fixture')
  return {
    currentSprites: [semantic],
    generatedSprites: [semantic],
    currentScenes: new Map([['s001', authorScene]]),
    generatedScenes: new Map([
      ['s001', { id: 's001', entities: [{ id: 'e1', sprite: 'li-xiaoyao' }] }],
    ]),
    roleSpritesByNumber: new Map([[2, semantic]]),
    aliases: [
      {
        semanticId: 'li-xiaoyao',
        references: [{ sceneId: 's001', entityId: 'e1' }],
        evidence: 'The extracted actor and entity use the same source sprite and layout.',
      },
    ],
  }
}

test('rejects a repeated alias, unrecognized role, empty reference list or repeated reference', () => {
  const args = aliasesFixture()
  const [alias] = args.aliases
  if (!alias) throw new Error('Missing alias fixture')
  expect(() => assertPalWorldSpriteBindings({ ...args, aliases: [alias, alias] })).toThrow(
    'PAL 场景角色语义别名清单含重复 semanticId',
  )
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      aliases: [{ ...alias, semanticId: 'ghost' }],
    }),
  ).toThrow('ghost: 语义别名不属于完整角色精灵域')
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      aliases: [{ ...alias, references: [] }],
    }),
  ).toThrow('li-xiaoyao: 语义别名缺逐引用证据')
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      aliases: [{ ...alias, references: [...alias.references, ...alias.references] }],
    }),
  ).toThrow('li-xiaoyao: 语义别名引用清单含重复项')
})

test('requires a current and generated semantic definition and a generated surface without a duplicate', () => {
  const args = aliasesFixture()
  const role = args.generatedSprites[0]
  if (!role) throw new Error('Missing generated sprite fixture')
  expect(() => assertPalWorldSpriteBindings({ ...args, currentSprites: [] })).toThrow(
    'li-xiaoyao: current/generated 缺完整角色域语义 SpriteDef',
  )
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      generatedSprites: [...args.generatedSprites, { ...role, id: 'sprite-2' }],
    }),
  ).toThrow('li-xiaoyao: 重复角色精灵定义 sprite-2')
})

test('diagnoses missing and incompatible current targets without mutating the scene', () => {
  const args = aliasesFixture()
  const authorScene = args.currentScenes.get('s001')
  if (!authorScene) throw new Error('Missing scene fixture')
  const before = structuredClone(args)
  const emptyScenes = new Map<string, AuthorSceneDef>()
  function sceneWith(entities: AuthorSceneDef['entities']): ReadonlyMap<string, AuthorSceneDef> {
    return new Map([['s001', { ...authorScene!, entities }]])
  }
  const pos = { col: 0, row: 0, height: 0 }
  expect(() => assertPalWorldSpriteBindings({ ...args, currentScenes: emptyScenes })).toThrow(
    'li-xiaoyao: current 缺场景 s001',
  )
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      currentScenes: sceneWith([{ id: 'e1', pos, zone: true }]),
    }),
  ).toThrow('s001/e1: 不是 SpriteDef 场景实体')
  expect(() =>
    assertPalWorldSpriteBindings({
      ...args,
      currentScenes: sceneWith([{ id: 'e1', pos, sprite: 'sprite-3' }]),
    }),
  ).toThrow('s001/e1: 期望 li-xiaoyao，实际 sprite-3')
  expect(() => assertPalWorldSpriteBindings({ ...args, currentScenes: sceneWith([]) })).toThrow(
    'li-xiaoyao: current 场景 s001 缺实体 e1',
  )
  expect(args).toEqual(before)
})

test('checks layout by value, tolerates key order and keeps author labels', () => {
  const args = aliasesFixture()
  const role = args.currentSprites[0]!
  args.currentSprites = [
    { ...role, label: '作者命名', layout: { framesPerDir: 3, kind: 'directional' } },
  ]
  const before = structuredClone(args)
  assertPalWorldSpriteBindings(args)
  expect(args).toEqual(before)
  args.currentSprites = [{ ...role, layout: { kind: 'static' } }]
  expect(() => assertPalWorldSpriteBindings(args)).toThrow('资源、布局或动作容器不严格等价')
})

test('extra references in the extracted source stop publication', () => {
  const args = aliasesFixture()
  args.generatedScenes.get('s001')!.entities.push({ id: 'e2', sprite: 'li-xiaoyao' })
  expect(() => assertPalWorldSpriteBindings(args)).toThrow('原盘场景引用集合漂移')
})

test.each([
  'currentSprites',
  'generatedSprites',
] as const)('a duplicate in %s cannot bypass an empty alias list', (key) => {
  const args = aliasesFixture()
  args.aliases = []
  assertPalWorldSpriteBindings(args)
  args[key].push({ ...args[key][0]!, id: 'sprite-2' })
  expect(() => assertPalWorldSpriteBindings(args)).toThrow('重复角色精灵定义 sprite-2')
})
