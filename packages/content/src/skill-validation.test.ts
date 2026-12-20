import { expect, test } from 'vitest'
import palSkills from '../../../projects/pal/content/skills.json' with { type: 'json' }
import { minimalSkill, skillDocument } from './__tests__/skill-fixtures.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateSkills } from './validate.js'

test('最小技能文件保留内容，缺少习得表则精确报错', () => {
  const input = skillDocument()
  const result = validateSkills(input)
  expect(result.levelUp).toEqual({})
  expect(result.skills).toEqual([
    {
      id: '370',
      name: '技能370',
      desc: '',
      cost: {},
      usableOutsideBattle: false,
      target: 'oneEnemy',
      effects: [],
      animation: { effectSprite: 1 },
    },
  ])
  expectRejectUnchanged(validateSkills, { skills: input.skills }, 'skills: 缺键 "levelUp"')
})

test('技能必须声明目标、效果与动画', () => {
  for (const key of ['target', 'effects', 'animation'] as const) {
    const { [key]: _missing, ...invalid } = minimalSkill()
    expectRejectUnchanged(
      validateSkills,
      { skills: [invalid], levelUp: {} },
      `skills.skills[0]: 缺键 "${key}"`,
    )
  }
})

test.each([
  [{ target: ['oneEnemy'] }, 'target: 期望 oneEnemy/allEnemies/oneAlly/allAllies/self'],
  [{ target: 'constructor' }, 'target: 期望 oneEnemy/allEnemies/oneAlly/allAllies/self'],
  [{ effects: [{ kind: 'unknown' }] }, 'effects[0].kind: 未知技能效果 unknown'],
  [{ effects: [{ kind: '__proto__' }] }, 'effects[0].kind: 未知技能效果 __proto__'],
] as const)('拒绝未登记的技能路由 %j', (fields, reason) => {
  expectRejectUnchanged(validateSkills, skillDocument(fields), `skills.skills[0].${reason}`)
})

const prepare = { kind: 'remainingResourceDamage', resource: 'mp', multiplier: 8, consume: 'all' }

test('玩家剩余真气前置效果与敌方扣血覆写可以共存', () => {
  const input = skillDocument({
    id: '370',
    name: '酒神',
    cost: { mp: 1, items: [{ itemId: '86', amount: 1 }] },
    animation: { effectSprite: 34, preShake: { frames: 20, level: 3 } },
    execution: {
      player: { prepare: [prepare] },
      enemy: { effects: [{ kind: 'resourceDelta', resource: 'hp', delta: -1 }] },
    },
  })
  expectAcceptsUnchanged(validateSkills, input)
})

test.each([
  ['未知类型', [{ ...prepare, kind: 'other' }], '[0].kind: 未知前置效果'],
  ['消耗体力', [{ ...prepare, resource: 'hp' }], '[0]: 只支持清空剩余 MP'],
  ['叠加两次', [prepare, { ...prepare }], ': 只允许一个前置资源效果'],
] as const)('拒绝玩家前置效果%s', (_name, prepare, error) => {
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ execution: { player: { prepare } } }),
    `skills.skills[0].execution.player.prepare${error}`,
  )
})

test('敌方覆写拒绝未实现的效果与前置阶段', () => {
  const base = { effects: [{ kind: 'damage', power: 1, elemental: 0 }] }
  const enemy = (override: unknown) => skillDocument({ ...base, execution: { enemy: override } })
  expectAcceptsUnchanged(
    validateSkills,
    enemy({ effects: [{ kind: 'resourceDelta', resource: 'hp', delta: -1 }] }),
  )
  expectRejectUnchanged(
    validateSkills,
    enemy({ effects: [{ kind: 'healMp', amount: 1 }] }),
    'skills.skills[0].execution.enemy.effects[0].kind: 敌方 runtime 不支持 healMp',
  )
  expectRejectUnchanged(
    validateSkills,
    enemy({ prepare: [prepare] }),
    'skills.skills[0].execution.enemy.prepare: 敌方 runtime 不支持施法前置效果',
  )
})

test('召唤与变身使用战斗精灵编号', () => {
  expectAcceptsUnchanged(validateSkills, {
    skills: [
      { ...minimalSkill(), effects: [{ kind: 'summon', battleSprite: 'bs.x', sound: 's.x' }] },
      { ...minimalSkill(), id: '371', effects: [{ kind: 'trance', battleSprite: 'bs.x' }] },
    ],
    levelUp: {},
  })
})

test.each([
  [{ kind: 'summon', godId: 'g.1', battleSprite: 'bs.x' }, 'godId: 已退役；请使用 battleSprite'],
  [{ kind: 'trance', sprite: 's.1', battleSprite: 'bs.x' }, 'sprite: 已退役；请使用 battleSprite'],
  [{ kind: 'summon', battleSprite: '' }, 'battleSprite: 期望非空 BattleSpriteDef.id'],
  [{ kind: 'resourceDelta', resource: 'chi', delta: -1 }, 'resource: 只支持 hp/mp'],
  [{ kind: 'summon', battleSprite: 'bs.x', xOffset: 1.5 }, 'xOffset: 期望整数'],
  [{ kind: 'summon', battleSprite: 'bs.x', yOffset: '-16' }, 'yOffset: 期望有限数'],
] as const)('拒绝非法技能效果 %j', (effect, reason) => {
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ effects: [effect] }),
    `skills.skills[0].effects[0].${reason}`,
  )
})

test('PAL 召唤本体坐标使用原盘有符号偏移，独立于后续 FIRE', () => {
  const offsets = Object.fromEntries(
    validateSkills(palSkills).skills.flatMap(({ id, effects }) =>
      effects.flatMap((effect) =>
        effect.kind === 'summon' ? [[id, [effect.xOffset, effect.yOffset]]] : [],
      ),
    ),
  )
  // DATA.MKF 第 4 块的 9 条 MAGIC type 9，按 SHORT 解码 wXOffset / wYOffset。
  expect(offsets).toEqual({
    315: [-16, 16],
    320: [0, 10],
    325: [0, 32],
    336: [-28, 13],
    348: [8, -5],
    351: [-8, 22],
    363: [0, 0],
    370: [0, 18],
    389: [0, 0],
  })
})

test('仅配置实际耗材时才接受缺货提示，且提示不得为空白', () => {
  const cost = { items: [{ itemId: '86', amount: 1 }], missingItemsText: 'Shortage' }
  const out = validateSkills(skillDocument({ cost }))
  expect(out.skills[0]?.cost).toStrictEqual({
    items: [{ itemId: '86', amount: 1 }],
    missingItemsText: 'Shortage',
  })
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ cost: { ...cost, items: [] } }),
    'skills.skills[0].cost.missingItemsText: 需要物品消耗',
  )
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ cost: { ...cost, missingItemsText: ' ' } }),
    'skills.skills[0].cost.missingItemsText: 期望非空提示文字',
  )
})

test('物品消耗只接受非空物品编号与正安全整数数量', () => {
  const input = (entry: unknown) =>
    skillDocument({
      id: '352',
      name: '三尸咒',
      cost: { mp: 22, items: [entry] },
      target: 'allEnemies',
    })
  const valid = { itemId: '148', amount: 1 }
  expectAcceptsUnchanged(validateSkills, input(valid))
  for (const [fields, reason] of [
    [{ itemId: '' }, 'itemId: 期望非空物品 ID'],
    [{ amount: 0 }, 'amount: 期望正整数'],
    [{ amount: 1.5 }, 'amount: 期望整数'],
    [{ amount: Number.MAX_SAFE_INTEGER + 1 }, 'amount: 期望安全整数'],
    [{ extra: true }, 'extra: 未知字段'],
  ] as const)
    expectRejectUnchanged(
      validateSkills,
      input({ ...valid, ...fields }),
      `skills.skills[0].cost.items[0].${reason}`,
    )
})

test('一生限用次数填写时须是正安全整数', () => {
  expectAcceptsUnchanged(validateSkills, skillDocument({ lifetimeLimit: 9 }))
  for (const [value, reason] of [
    [0, '期望正整数'],
    [-1, '期望正整数'],
    [1.5, '期望整数'],
    ['9', '期望有限数'],
    [{}, '期望有限数'],
    [Number.MAX_SAFE_INTEGER + 1, '期望安全整数'],
  ] as const) {
    expectRejectUnchanged(
      validateSkills,
      skillDocument({ lifetimeLimit: value }),
      `skills.skills[0].lifetimeLimit: ${reason}`,
    )
  }
})

test('允许技能 ID 与内置属性同名，拒绝同表的第二条同名技能', () => {
  const row = { ...minimalSkill(), id: 'constructor' }
  const doc = { skills: [row], levelUp: { constructor: [{ level: 1, skillId: row.id }] } }
  expectAcceptsUnchanged(validateSkills, doc)
  expectRejectUnchanged(
    validateSkills,
    { ...doc, skills: [row, { ...row, name: '重复' }] },
    'skills.skills[1].id: 重复编号 constructor',
  )
})

test.each([
  [{ desc: null }, 'desc: 期望字符串'],
  [{ usableOutsideBattle: 'false' }, 'usableOutsideBattle: 期望 boolean'],
  [{ cost: { mp: '0' } }, 'cost.mp: 期望有限数'],
  [{ cost: { money: -1 } }, 'cost.money: 期望非负整数'],
  [{ effects: [{ kind: 'healHp' }] }, 'effects[0].amount: 期望有限数'],
  [
    {
      execution: {
        player: { effects: [{ kind: 'moneyDamage', maxSpend: 10, num: 1, den: 0, elemental: 0 }] },
      },
    },
    'execution.player.effects[0].den: 期望正数',
  ],
  [
    { execution: { enemy: { effects: [{ kind: 'damage', power: '42', elemental: 0 }] } } },
    'execution.enemy.effects[0].power: 期望有限数',
  ],
] as const)('核对技能公共字段和实际执行分支 %j', (patch, why) => {
  expectRejectUnchanged(validateSkills, skillDocument(patch), `skills.skills[0].${why}`)
})

test.each([
  [{}, ': 期望数组'],
  [[{ level: 1, skillId: 370 }], '[0].skillId: 期望非空字符串'],
  [[{ level: '1', skillId: '370' }], '[0].level: 期望有限数'],
] as const)('升级习得逐角色检查数组和行字段 %j', (rows, why) => {
  expectRejectUnchanged(
    validateSkills,
    { ...skillDocument(), levelUp: { hero: rows } },
    `skills.levelUp.hero${why}`,
  )
})

test('合法的零消耗、负效果、空治疗条件和缺省分支互不覆盖', () => {
  const data = skillDocument({
    cost: { mp: 0, money: 0, stamina: 0 },
    effects: [{ kind: 'curePoison' }, { kind: 'resourceDelta', resource: 'mp', delta: -5 }],
    execution: { player: { effects: [] } },
  })
  expectAcceptsUnchanged(validateSkills, data)
})

test('技能灵力增益使用 magic，拒绝装备字段 magicAttack', () => {
  const buff = { kind: 'buffStat', stat: 'magic', percent: 25, duration: 'battle' }
  expectAcceptsUnchanged(validateSkills, skillDocument({ effects: [buff] }))
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ effects: [{ ...buff, stat: 'magicAttack' }] }),
    'skills.skills[0].effects[0].stat: 未知增益属性 magicAttack',
  )
})

test.each([
  [{ kind: 'gate', magicResist: 'false' }, 'magicResist: 期望 boolean'],
  [{ kind: 'curePoison', curesTier: 'x' }, 'curesTier: 期望 common/severe/incurable'],
  [{ kind: 'removeStatus', statuses: ['sleep', 'other'] }, 'statuses[1]: 未知状态 other'],
  [{ kind: 'applyStatus', status: 'sleep', turns: '1' }, 'turns: 期望有限数'],
  [{ kind: 'buffStat', stat: 'defense', percent: -5, duration: 'day' }, 'duration: 期望有限数'],
  [{ kind: 'summon', battleSprite: 'bs.x', tint: 'dark' }, 'tint: 期望有限数'],
] as const)('分支效果按自身字段拒绝 %j', (effect, why) => {
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ execution: { player: { effects: [effect] } } }),
    `skills.skills[0].execution.player.effects[0].${why}`,
  )
})
