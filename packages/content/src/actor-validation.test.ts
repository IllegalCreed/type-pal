import { describe, expect, test } from 'vitest'
import { actorWithPortraitsAndBattler } from './__tests__/actor-fixtures.js'
import {
  expectAcceptsUnchanged,
  expectExactError,
  expectRejectUnchanged,
} from './__tests__/validation-assertions.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { ActorDef, CasualtyLine, CasualtyScript } from './actor.js'
import { validateActors } from './validate.js'

function minimalActor(): ActorDef {
  return { id: 'actor.villager', name: 'name.villager', spriteId: 'sprite.villager' }
}

describe('actor identity fields', () => {
  test('最小 actor（仅三必填）通过并原样返回', () => {
    const actors = [minimalActor()]
    expect(validateActors(actors)).toBe(actors)
  })
  test.each(['id', 'name', 'spriteId'] as const)('rejects a numeric %s', (key) => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), [key]: 42 }],
      `actors[0]: ${key} 非string`,
    )
  })
  test.each(['', '  '])('rejects a blank actor id %j without editing the row', (id) => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), id }],
      'actors[0].id: 期望非空字符串',
    )
  })
  test('requires the sprite identity', () => {
    const { spriteId: _missing, ...actor } = minimalActor()
    expectRejectUnchanged(validateActors, [actor], 'actors[0]: 缺键 "spriteId"')
  })
  test('非数组输入拒绝', () => {
    expect(() => validateActors({})).toThrow(new Error('actors: 期望数组'))
  })
})

describe('actor battle metadata', () => {
  const battler = (extra: Record<string, unknown> = {}) => ({
    ...actorWithPortraitsAndBattler('hero', 'name.hero').battler,
    ...extra,
  })
  test('合法 battler 通过', () => {
    expect(() => validateActors([{ ...minimalActor(), battler: battler() }])).not.toThrow()
  })
  test('旧 battleSpriteNum/battleSpritePath 已退役拒绝', () => {
    expect(() =>
      validateActors([{ ...minimalActor(), battler: battler({ battleSpriteNum: 5 }) }]),
    ).toThrow(new Error('actors[0].battler: 旧 battleSpriteNum/battleSpritePath 已退役'))
    expect(() =>
      validateActors([{ ...minimalActor(), battler: battler({ battleSpritePath: 'x' }) }]),
    ).toThrow(new Error('actors[0].battler: 旧 battleSpriteNum/battleSpritePath 已退役'))
  })
  test('battleSprite 空串拒绝', () => {
    expect(() =>
      validateActors([{ ...minimalActor(), battler: battler({ battleSprite: '' }) }]),
    ).toThrow(new Error('actors[0].battler.battleSprite: 期望非空 BattleSpriteDef.id'))
  })

  test('rejects a text base statistic before creating a battle character', () => {
    const valid = battler()
    const broken = { ...valid, baseStats: { ...valid.baseStats, hp: '100' } }
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: broken }],
      'actors[0].battler.baseStats.hp: 期望有限数',
    )
  })

  test('rejects a null equipment map before creating a battle character', () => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: battler({ initialEquipment: null }) }],
      'actors[0].battler.initialEquipment: 期望对象',
    )
  })

  test('requires base stats on a declared battler', () => {
    const { baseStats: _missing, ...definition } = battler()
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: definition }],
      'actors[0].battler: 缺键 "baseStats"',
    )
  })

  test('rejects numeric battle sound addresses', () => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: battler({ sounds: { attack: 9 } }) }],
      'actors[0].battler.sounds.attack: 期望非空 AssetId',
    )
  })

  test.each([
    ['296', ': 期望数组'],
    [[''], '[0]: 期望非空 skill id'],
    [['296', '296'], ': 初始仙术 "296" 重复'],
  ])('rejects malformed initial magic %j', (initialMagic, error) => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: battler({ initialMagic }) }],
      `actors[0].battler.initialMagic${error}`,
    )
  })

  test.each([
    ['coveredBy', 'actor id'],
    ['cooperativeMagicSkillId', 'skill id'],
  ])('rejects a blank combat reference in %s', (field, identity) => {
    expectRejectUnchanged(
      validateActors,
      [{ ...minimalActor(), battler: battler({ [field]: '' }) }],
      `actors[0].battler.${field}: 期望非空 ${identity}`,
    )
  })
})

describe('actor casualty dialogue', () => {
  const opening = {
    text: 'dlg.casualty.first',
    style: 'top',
    portrait: { asset: 'portrait.hero.concerned', side: 'left' },
  } satisfies CasualtyLine
  const continuation = {
    text: 'dlg.casualty.next',
    style: 'top',
    sameCue: true,
    autoAdvance: 685,
  } satisfies CasualtyLine
  const narration = { text: 'dlg.casualty.narration', style: 'narration' } satisfies CasualtyLine

  function withLines(lines: readonly unknown[]) {
    const actor = actorWithPortraitsAndBattler('hero', 'name.hero')
    return [
      {
        ...actor,
        battler: {
          ...actor.battler,
          casualty: { dying: { gates: [], fallback: { lines, effects: [] } } },
        },
      },
    ]
  }

  test('保留肖像、同段续行和全显后的等待时间', () => {
    const lines = [
      opening,
      continuation,
      {
        text: 'dlg.casualty.reply',
        style: 'bottom',
        portrait: { ...opening.portrait, side: 'right' },
      },
      { ...narration, autoAdvance: 0 },
    ] satisfies CasualtyLine[]
    const expected = deepSnapshot(lines)
    const [actor] = validateActors(withLines(lines))
    expect(actor?.battler?.casualty?.dying?.fallback.lines).toEqual(expected)
  })

  test.each([
    ['缺少资源', { ...opening, portrait: { side: 'left' } }],
    ['空资源', { ...opening, portrait: { ...opening.portrait, asset: '' } }],
    ['不支持的朝向', { ...opening, portrait: { ...opening.portrait, side: 'center' } }],
    ['旁白使用肖像', { ...narration, portrait: opening.portrait }],
  ])('拒绝无效肖像：%s', (_reason, line) => {
    expect(() => validateActors(withLines([line]))).toThrow(
      new Error(
        'actors[0].battler.casualty.dying.fallback.lines[0].portrait: 期望上方或下方对白的头像资源和朝向',
      ),
    )
  })

  test.each(['685', Number.POSITIVE_INFINITY, -1])('拒绝无效自动等待：%s', (autoAdvance) => {
    expect(() => validateActors(withLines([{ ...opening, autoAdvance }]))).toThrow(
      new Error('actors[0].battler.casualty.dying.fallback.lines[0].autoAdvance: 期望非负有限数'),
    )
  })

  test('reports the unsupported battle dialogue style', () => {
    expectRejectUnchanged(
      validateActors,
      withLines([{ text: 'dlg.casualty.first', style: 'center' }]),
      'actors[0].battler.casualty.dying.fallback.lines[0].style: 期望 bottom|top|narration',
    )
  })

  test('清屏标记只允许在新页显式开启', () => {
    expect(() => validateActors(withLines([opening, { ...opening, clearBefore: false }]))).toThrow(
      'clearBefore: 期望 true 或省略',
    )
  })
  test.each([
    ['首行没有上一段', [], continuation],
    ['清屏后续行', [opening], { ...continuation, clearBefore: true }],
    ['续接标记为 false', [opening], { ...continuation, sameCue: false }],
    ['续行换到另一处对白槽', [opening], { ...continuation, style: 'bottom' }],
    ['上一行已经设定自动结束', [{ ...opening, autoAdvance: 685 }], continuation],
    ['续行重复声明肖像', [opening], { ...continuation, portrait: opening.portrait }],
    ['旁白声明续行', [narration], { ...narration, text: 'dlg.casualty.after', sameCue: true }],
  ])('拒绝无效同段续行：%s', (_reason, preceding, line) => {
    expect(() => validateActors(withLines([...preceding, line]))).toThrow(
      new Error(
        `actors[0].battler.casualty.dying.fallback.lines[${preceding.length}].sameCue: 期望续接同一对白页`,
      ),
    )
  })
})

const nonCombatActor = () => ({
  ...minimalActor(),
  face: 'face.villager',
  portraits: { default: 'portrait.villager', expressions: { smile: 'portrait.smile' } },
})

const battlerActor = (over: Record<string, unknown> = {}) => {
  const template = actorWithPortraitsAndBattler('hero', 'name.hero')
  return { ...template, battler: { ...template.battler, ...over } }
}

describe('actor experience thresholds', () => {
  test('preserves a short numeric table with the zero sentinel', () => {
    expectAcceptsUnchanged(validateActors, [battlerActor({ leveling: { expTable: [0, 10] } })])
  })

  test.each([
    [{ expTable: { 1: 10 } }, 'expTable: 期望数组'],
    [{ expTable: [0, '10'] }, 'expTable[1]: 期望有限数'],
  ] as const)('rejects a malformed experience table (%j)', (leveling, error) => {
    expectExactError(
      () => validateActors([battlerActor({ leveling })]),
      `actors[0].battler.leveling.${error}`,
    )
  })
})

const validCasualty = (): { friendDeath: CasualtyScript } => ({
  friendDeath: {
    gates: [{ chance: 75, branch: { lines: [{ text: 'dlg.1', style: 'bottom' }], effects: [] } }],
    fallback: { lines: [], effects: [{ kind: 'heal', resource: 'hp' }] },
  },
})

describe('actor portraits and casualty effects', () => {
  test('非战斗人物的头像与战斗人物的可选字段通过且输入保真', () => {
    expectAcceptsUnchanged(validateActors, [
      nonCombatActor(),
      battlerActor({
        coveredBy: 'hero2',
        cooperativeMagicSkillId: '99',
        casualty: validCasualty(),
      }),
    ])
  })

  test.each([
    [{ face: 1 }, '.face'],
    [{ portraits: { default: 1 } }, '.portraits.default'],
    [
      { portraits: { default: 'portrait.villager', expressions: { hurt: 2 } } },
      '.portraits.expressions["hurt"]',
    ],
  ])('rejects a numeric portrait or face asset at %j', (patch, path) => {
    expectRejectUnchanged(
      validateActors,
      [{ ...nonCombatActor(), ...patch }],
      `actors[0]${path}: 期望非空 AssetId`,
    )
  })

  test('portraits.expressions 空表情名拒绝', () => {
    const bad = [
      {
        ...nonCombatActor(),
        portraits: { default: 'portrait.villager', expressions: { '': 'portrait.x' } },
      },
    ]
    const before = deepSnapshot(bad)
    expectExactError(() => validateActors(bad), 'actors[0].portraits.expressions: 表情名不能为空')
    expect(bad).toEqual(before)
  })

  test.each([
    [
      'casualty fallback 空文本',
      {
        casualty: {
          friendDeath: {
            gates: [],
            fallback: { lines: [{ text: '', style: 'bottom' }], effects: [] },
          },
        },
      },
      'actors[0].battler.casualty.friendDeath.fallback.lines[0].text: 期望非空 TextId',
    ],
    [
      'casualty heal resource chi',
      {
        casualty: {
          friendDeath: {
            gates: [],
            fallback: { lines: [], effects: [{ kind: 'heal', resource: 'chi' }] },
          },
        },
      },
      'actors[0].battler.casualty.friendDeath.fallback.effects[0].resource: 期望 hp|mp',
    ],
    [
      'casualty tempStatBuff stat 域',
      {
        casualty: {
          friendDeath: {
            gates: [],
            fallback: { lines: [], effects: [{ kind: 'tempStatBuff', stat: 'hp', percent: 2 }] },
          },
        },
      },
      'actors[0].battler.casualty.friendDeath.fallback.effects[0].stat: 期望 attack|magic|speed|luck',
    ],
    [
      'casualty tempStatBuff percent 非整数',
      {
        casualty: {
          friendDeath: {
            gates: [],
            fallback: {
              lines: [],
              effects: [{ kind: 'tempStatBuff', stat: 'attack', percent: 1.5 }],
            },
          },
        },
      },
      'actors[0].battler.casualty.friendDeath.fallback.effects[0].percent: 期望整数 ≥1',
    ],
  ] as const)('%s拒绝且实际输入不变', (_label, over, error) => {
    expectAcceptsUnchanged(
      (value) => validateActors(value),
      [battlerActor({ casualty: validCasualty() })],
    )
    const bad = [battlerActor(over)]
    const before = deepSnapshot(bad)
    expectExactError(() => validateActors(bad), error)
    expect(bad).toEqual(before)
  })

  test.each([0, 101, 50.5])('rejects invalid casualty chance %s', (chance) => {
    const casualty = validCasualty()
    const [gate] = casualty.friendDeath.gates
    expectRejectUnchanged(
      validateActors,
      [
        battlerActor({
          casualty: { friendDeath: { ...casualty.friendDeath, gates: [{ ...gate, chance }] } },
        }),
      ],
      'actors[0].battler.casualty.friendDeath.gates[0].chance: 期望整数 ∈[1,100]（原版 0x06 概率门 r∈[1,100] r≥chance）',
    )
  })

  test.each([
    [{ kind: 'nuke' }, 'kind: 期望 heal|tempStatBuff'],
    [{ kind: 'tempStatBuff', stat: 'attack', percent: 0 }, 'percent: 期望整数 ≥1'],
  ])('rejects malformed casualty effects %j', (effect, error) => {
    expectRejectUnchanged(
      validateActors,
      [
        battlerActor({
          casualty: { dying: { gates: [], fallback: { lines: [], effects: [effect] } } },
        }),
      ],
      `actors[0].battler.casualty.dying.fallback.effects[0].${error}`,
    )
  })
})
