import { expect, test } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { AuthorItemData } from './author-item.js'
import { validateAuthorItems } from './validate-author.js'

function item() {
  return {
    id: 'herb',
    name: '药草',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: { target: 'scene', consuming: true, effects: [] },
  } satisfies AuthorItemData
}

function scriptEffects() {
  return {
    shared: { kind: 'runScript', script: 'shared/user/teleport' },
    privateUse: {
      kind: 'itemPrivateScript',
      script: { id: 'use', body: [{ kind: 'setFlag', flag: 'used', value: true }] },
    },
  } satisfies Record<string, NonNullable<AuthorItemData['use']>['effects'][number]>
}

test('keeps stable shared scripts and one inline private script in the author document', () => {
  const base = item()
  const { shared, privateUse } = scriptEffects()
  const input = [
    { ...base, id: 'shared', use: { ...base.use, effects: [shared] } },
    { ...base, id: 'private', use: { ...base.use, effects: [privateUse] } },
  ]
  const before = deepSnapshot(input)
  expect(validateAuthorItems(input)).toEqual(before)
  expect(input).toEqual(before)
})

test('allows an empty draft and private scripts with character or scene effects', () => {
  const base = item()
  const { privateUse } = scriptEffects()
  const input = [
    base,
    {
      ...base,
      id: 'character-effect',
      use: { ...base.use, target: 'oneAlly', effects: [privateUse, { kind: 'healHp', amount: 1 }] },
    },
    {
      ...base,
      id: 'scene-effect',
      use: {
        ...base.use,
        effects: [
          privateUse,
          { kind: 'modifyHostileAwareness', rangeMultiplier: 0, durationMs: 1 },
        ],
      },
    },
  ] satisfies AuthorItemData[]
  const before = deepSnapshot(input)
  expect(validateAuthorItems(input)).toEqual(before)
  expect(input).toEqual(before)
})

test('rejects runtime-shaped script refs and a differently named private slot', () => {
  const base = item()
  const { privateUse } = scriptEffects()
  expect(() =>
    validateAuthorItems([
      {
        ...base,
        use: { ...base.use, effects: [{ kind: 'runScript', script: { chunk: 'old', id: 's' } }] },
      },
    ]),
  ).toThrow(new Error('items[0].use.effects[0].script: 期望稳定 shared script id'))
  expect(() =>
    validateAuthorItems([
      {
        ...base,
        use: {
          ...base.use,
          effects: [{ ...privateUse, script: { ...privateUse.script, id: 'old' } }],
        },
      },
    ]),
  ).toThrow(new Error('items[0].use.effects[0].script.id: item-private 固定为 use'))
})

test('rejects more than one private use slot', () => {
  const base = item()
  const { privateUse } = scriptEffects()
  const duplicate = deepSnapshot(privateUse)
  expect(() =>
    validateAuthorItems([{ ...base, use: { ...base.use, effects: [privateUse, duplicate] } }]),
  ).toThrow(new Error('items[0].use.effects: item-private use 槽只能出现一次'))
})

test('requires a shared script effect to stand alone and target the scene', () => {
  const base = item()
  const { shared } = scriptEffects()
  expect(() =>
    validateAuthorItems([
      { ...base, use: { ...base.use, effects: [shared, { kind: 'healHp', amount: 1 }] } },
    ]),
  ).toThrow(
    new Error(
      'items[0].use.effects: 外部脚本/场景钩子必须作为唯一效果；复杂编排请放入被引用脚本，以免失败时提交半套世界修改',
    ),
  )
  expect(() =>
    validateAuthorItems([{ ...base, use: { ...base.use, target: 'oneAlly', effects: [shared] } }]),
  ).toThrow(new Error('items[0].use.target: 场景/剧情效果必须使用 scene'))
})

test('honors battle-only context for healing and rejects world-only scripts', () => {
  const base = item()
  const { shared } = scriptEffects()
  const control = [
    {
      ...base,
      use: {
        ...base.use,
        battleOnly: true,
        target: 'oneAlly',
        effects: [{ kind: 'healHp', amount: 1 }],
      },
    },
  ] satisfies AuthorItemData[]
  const before = deepSnapshot(control)
  expect(validateAuthorItems(control)).toEqual(before)
  expect(() =>
    validateAuthorItems([{ ...base, use: { ...base.use, battleOnly: true, effects: [shared] } }]),
  ).toThrow(new Error('items[0].use.effects: battleOnly 用途包含不可用于战斗的效果'))
})

test.each([
  'nope',
  'constructor',
  '__proto__',
])('rejects unlisted author effect kind %s', (kind) => {
  const base = { ...item(), id: 'constructor' }
  expectAcceptsUnchanged(validateAuthorItems, [base])
  expectRejectUnchanged(
    validateAuthorItems,
    [{ ...base, use: { ...base.use, target: 'oneAlly', effects: [{ kind }] } }],
    `items[0].use.effects[0].kind: 未知作者物品效果 ${kind}`,
  )
})

test('validates the private use script label at the author entry', () => {
  const base = item()
  const { privateUse } = scriptEffects()
  const privateWithLabel = { ...privateUse, script: { ...privateUse.script, label: '使用' } }
  const document = [{ ...base, use: { ...base.use, effects: [privateWithLabel] } }]
  expectAcceptsUnchanged(validateAuthorItems, document)
  expectRejectUnchanged(
    validateAuthorItems,
    [
      {
        ...base,
        use: {
          ...base.use,
          effects: [{ ...privateWithLabel, script: { ...privateWithLabel.script, label: 42 } }],
        },
      },
    ],
    'items[0].use.effects[0].script.label: 期望 string',
  )
})

test('rejects a private script mixed with a battle-only hiding effect', () => {
  const base = item()
  const { privateUse } = scriptEffects()
  const hiding = { kind: 'hideParty', turns: 1 } as const
  const hide = { ...base, use: { ...base.use, target: 'allAllies', effects: [hiding] } }
  expectAcceptsUnchanged(validateAuthorItems, [hide])
  expectRejectUnchanged(
    validateAuthorItems,
    [{ ...hide, use: { ...hide.use, effects: [privateUse, hiding] } }],
    'items[0].use.effects: 效果组合不存在可执行的世界/战斗上下文',
  )
})

test('物品升级按单次成长上限准入，并指出超限的效果位置', () => {
  const input = [
    {
      ...item(),
      use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'levelUp', levels: 65535 }] },
    },
  ]
  expectAcceptsUnchanged(validateAuthorItems, input)
  input[0]!.use.effects[0]!.levels = 65536
  expectRejectUnchanged(
    validateAuthorItems,
    input,
    'items[0].use.effects[0].levels: 单次升级次数不能超过 65535',
  )
})

test('物品按实际 ID 唯一登记，内置属性名也可首次使用', () => {
  const row = { ...item(), id: 'constructor' }
  expectAcceptsUnchanged(validateAuthorItems, [row])
  expectRejectUnchanged(
    validateAuthorItems,
    [row, { ...row, name: '另一件' }],
    'items[1].id: 重复编号 constructor',
  )
})
test.each([
  [{ buyPrice: '10' }, 'buyPrice: 期望有限数'],
  [{ buyPrice: -1 }, 'buyPrice: 期望非负整数'],
  [{ sellPrice: '0', sellable: true }, 'sellPrice: 期望有限数'],
  [{ sellable: 'false' }, 'sellable: 期望 boolean'],
  [{ desc: undefined }, 'desc: 期望数组'],
  [{ desc: ['说明', 0] }, 'desc[1]: 期望字符串'],
] as const)('拒绝不能安全交易或展示的物品字段 %j', (patch, why) => {
  expectRejectUnchanged(validateAuthorItems, [{ ...item(), ...patch }], `items[0].${why}`)
})
