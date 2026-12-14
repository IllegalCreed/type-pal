import { describe, test } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { checkThrowSpec } from './validate.js'

describe('throwing item shape', () => {
  const legalMagic = () => ({
    kind: 'magicDamage',
    baseDamage: 1,
    element: 'none',
    strength: { kind: 'fixed', value: 1 },
  })

  const casterAttackMagic = () => ({
    kind: 'magicDamage',
    baseDamage: 1,
    element: 'none',
    strength: {
      kind: 'casterAttack',
      bonus: 0,
      multiplier: { kind: 'uniformInt', min: 0, max: 3 },
    },
  })

  test('投掷效果全分支正控（含完整 magicDamage/casterAttack 强度）', () => {
    expectAcceptsUnchanged((value) => checkThrowSpec(value), {
      target: 'oneEnemy',
      effects: [
        { kind: 'fixedDamage', amount: 5 },
        legalMagic(),
        {
          kind: 'magicDamage',
          baseDamage: 1,
          element: 'fire',
          strength: {
            kind: 'casterAttack',
            bonus: 1,
            multiplier: { kind: 'uniformInt', min: 0, max: 3 },
          },
        },
        { kind: 'applyPoison', poisonId: 'poison.551' },
        { kind: 'currentHpDamage', numerator: 1, denominator: 2, bonus: 0, cap: 9 },
        { kind: 'applyStatus', status: 'sleep', turns: 1, onResist: 'continue' },
        { kind: 'killIfHpAtMost', percent: 30 },
        { kind: 'damageAndHealCaster', damage: 1, heal: 1 },
      ],
    })
  })

  test.each([
    {
      label: 'kind 非字符串',
      control: { kind: 'fixedDamage', amount: 5 },
      bad: { kind: 42, amount: 5 },
      error: 'throw.effects[0].kind: 期望 string',
    },
    {
      label: 'inherited kind constructor',
      control: { kind: 'fixedDamage', amount: 5 },
      bad: { kind: 'constructor', amount: 5 },
      error: 'throw.effects[0].kind: 未知投掷效果 constructor',
    },
    {
      label: 'inherited kind __proto__',
      control: { kind: 'fixedDamage', amount: 5 },
      bad: { kind: '__proto__', amount: 5 },
      error: 'throw.effects[0].kind: 未知投掷效果 __proto__',
    },
    {
      label: '未知元素',
      control: legalMagic(),
      bad: {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'metal',
        strength: { kind: 'fixed', value: 1 },
      },
      error: 'throw.effects[0].element: 未知投掷元素 metal',
    },
    {
      label: '元素数组',
      control: legalMagic(),
      bad: { ...legalMagic(), element: ['none'] },
      error: 'throw.effects[0].element: 未知投掷元素 none',
    },
    {
      label: '强度 kind',
      control: legalMagic(),
      bad: { ...legalMagic(), strength: { ...legalMagic().strength, kind: 'gauss' } },
      error: 'throw.effects[0].strength.kind: 期望 fixed/casterAttack',
    },
    {
      label: '强度 multiplier kind',
      control: casterAttackMagic(),
      bad: {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: { kind: 'casterAttack', bonus: 0, multiplier: { kind: 'gauss', min: 0, max: 3 } },
      },
      error: 'throw.effects[0].strength.multiplier.kind: 期望 uniformInt',
    },
    {
      label: '强度 min 负',
      control: casterAttackMagic(),
      bad: {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: {
          kind: 'casterAttack',
          bonus: 0,
          multiplier: { kind: 'uniformInt', min: -1, max: 3 },
        },
      },
      error: 'throw.effects[0].strength.multiplier: min/max 不得小于 0',
    },
    {
      label: '强度 min>max',
      control: casterAttackMagic(),
      bad: {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: {
          kind: 'casterAttack',
          bonus: 0,
          multiplier: { kind: 'uniformInt', min: 3, max: 1 },
        },
      },
      error: 'throw.effects[0].strength.multiplier: min 不得大于 max',
    },
    {
      label: '强度 bonus 负',
      control: casterAttackMagic(),
      bad: {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: {
          kind: 'casterAttack',
          bonus: -1,
          multiplier: { kind: 'uniformInt', min: 0, max: 3 },
        },
      },
      error: 'throw.effects[0].strength.bonus: 不得小于 0',
    },
    {
      label: 'fixedDamage 零',
      control: { kind: 'fixedDamage', amount: 5 },
      bad: { kind: 'fixedDamage', amount: 0 },
      error: 'throw.effects[0].amount: 期望正数',
    },
    {
      label: 'applyPoison 空毒 id',
      control: { kind: 'applyPoison', poisonId: 'poison.551' },
      bad: { kind: 'applyPoison', poisonId: '' },
      error: 'throw.effects[0].poisonId: 期望非空稳定 id',
    },
    {
      label: 'currentHpDamage 分子',
      control: { kind: 'currentHpDamage', numerator: 1, denominator: 2, bonus: 0, cap: 9 },
      bad: { kind: 'currentHpDamage', numerator: 0, denominator: 2 },
      error: 'throw.effects[0].numerator: 期望正数',
    },
    {
      label: 'currentHpDamage 零分母',
      control: { kind: 'currentHpDamage', numerator: 1, denominator: 2, bonus: 0, cap: 9 },
      bad: { kind: 'currentHpDamage', numerator: 1, denominator: 0, bonus: 0, cap: 9 },
      error: 'throw.effects[0].denominator: 期望正数',
    },
    {
      label: 'applyStatus 未知状态',
      control: { kind: 'applyStatus', status: 'sleep', turns: 1, onResist: 'continue' },
      bad: { kind: 'applyStatus', status: 'bogus', turns: 1 },
      error: 'throw.effects[0].status: 未知状态 bogus',
    },
    {
      label: 'applyStatus onResist',
      control: { kind: 'applyStatus', status: 'sleep', turns: 1, onResist: 'continue' },
      bad: { kind: 'applyStatus', status: 'sleep', turns: 1, onResist: 'x' },
      error: 'throw.effects[0].onResist: 期望 continue/stopTarget',
    },
    {
      label: 'killIfHpAtMost 上界',
      control: { kind: 'killIfHpAtMost', percent: 30 },
      bad: { kind: 'killIfHpAtMost', percent: 101 },
      error: 'throw.effects[0].percent: 不得大于 100',
    },
    {
      label: 'killIfHpAtMost 零阈值',
      control: { kind: 'killIfHpAtMost', percent: 1 },
      bad: { kind: 'killIfHpAtMost', percent: 0 },
      error: 'throw.effects[0].percent: 期望正数',
    },
    {
      label: 'damageAndHealCaster 零伤害',
      control: { kind: 'damageAndHealCaster', damage: 1, heal: 1 },
      bad: { kind: 'damageAndHealCaster', damage: 0, heal: 1 },
      error: 'throw.effects[0].damage: 期望正数',
    },
    {
      label: 'damageAndHealCaster 零回复',
      control: { kind: 'damageAndHealCaster', damage: 1, heal: 1 },
      bad: { kind: 'damageAndHealCaster', damage: 1, heal: 0 },
      error: 'throw.effects[0].heal: 期望正数',
    },
  ] as const)('$label拒绝（同kind合法投掷基线先过真实守卫、仅改所测字段）', ({
    control,
    bad,
    error,
  }) => {
    expectAcceptsUnchanged((value) => checkThrowSpec(value), {
      target: 'oneEnemy',
      effects: [control],
    })
    expectRejectUnchanged(
      (value) => checkThrowSpec(value),
      { target: 'oneEnemy', effects: [bad] },
      error,
    )
  })

  test('投掷效果可显式留空，字段缺失会报错', () => {
    const presentation = {
      target: 'oneEnemy',
      sound: 'sound.pal.028',
      presentation: { kind: 'magic', animation: { effectSprite: 1 } },
    }
    expectAcceptsUnchanged(checkThrowSpec, { ...presentation, effects: [] })
    expectRejectUnchanged(checkThrowSpec, presentation, 'throw.effects: 期望数组')
  })

  test('target 域与 presentation 正负控', () => {
    const legalPresentation = {
      target: 'oneEnemy',
      presentation: { kind: 'magic', animation: { effectSprite: 1, speed: -1 } },
      effects: [{ kind: 'fixedDamage', amount: 5 }],
    }
    expectAcceptsUnchanged((value) => checkThrowSpec(value), legalPresentation)
    const badTarget = { ...legalPresentation, target: 'random' }
    expectRejectUnchanged(
      (value) => checkThrowSpec(value),
      badTarget,
      'throw.target: 期望 oneEnemy/allEnemies',
    )
    const badPresentation = {
      ...legalPresentation,
      presentation: { ...legalPresentation.presentation, kind: 'firework' },
    }
    expectRejectUnchanged(
      (value) => checkThrowSpec(value),
      badPresentation,
      'throw.presentation.kind: 期望 magic',
    )
    expectRejectUnchanged(
      (value) => checkThrowSpec(value),
      {
        ...legalPresentation,
        presentation: { kind: 'magic', animation: { effectSprite: 1, speed: -5 } },
      },
      'throw.presentation.animation.speed: 帧时长必须为正的有限数',
    )
  })
})

test.each([
  {
    field: 'baseDamage',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'magicDamage',
        baseDamage: Number.MAX_SAFE_INTEGER + 1,
        element: 'none',
        strength: { kind: 'fixed', value: 1 },
      },
    ],
  },
  {
    field: 'strength.value',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: { kind: 'fixed', value: Number.MAX_SAFE_INTEGER + 1 },
      },
    ],
  },
  {
    field: 'strength.bonus',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'magicDamage',
        baseDamage: 1,
        element: 'none',
        strength: {
          kind: 'casterAttack',
          bonus: Number.MAX_SAFE_INTEGER + 1,
          multiplier: { kind: 'uniformInt', min: 0, max: 3 },
        },
      },
    ],
  },
  {
    field: 'amount',
    target: 'oneEnemy',
    effects: [{ kind: 'fixedDamage', amount: Number.MAX_SAFE_INTEGER + 1 }],
  },
  {
    field: 'cap',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'currentHpDamage',
        numerator: 1,
        denominator: 2,
        bonus: 1,
        cap: Number.MAX_SAFE_INTEGER + 1,
      },
    ],
  },
  {
    field: 'turns',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'applyStatus',
        status: 'sleep',
        turns: Number.MAX_SAFE_INTEGER + 1,
        onResist: 'continue',
      },
    ],
  },
  {
    field: 'percent',
    target: 'oneEnemy',
    effects: [{ kind: 'killIfHpAtMost', percent: Number.MAX_SAFE_INTEGER + 1 }],
  },
  {
    field: 'heal',
    target: 'oneEnemy',
    effects: [
      {
        kind: 'damageAndHealCaster',
        damage: 1,
        heal: Number.MAX_SAFE_INTEGER + 1,
      },
    ],
  },
])('rejects an unsafe integer in $field', ({ field, ...thrown }) => {
  expectRejectUnchanged(checkThrowSpec, thrown, `throw.effects[0].${field}: 期望安全整数`)
})
