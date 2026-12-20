import { expect, test } from 'vitest'
import { skillDocument } from './__tests__/skill-fixtures.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateSkills } from './validate.js'

test('公共与玩家分支允许不同循环和有符号速度', () => {
  expectAcceptsUnchanged(
    validateSkills,
    skillDocument({
      animation: { effectSprite: 1, speed: -1, fireDelay: 0, effectTimes: 0, shake: 0 },
      execution: {
        player: {
          animation: { effectSprite: 2, speed: -4.5, fireDelay: 2, effectTimes: 3, shake: 1 },
        },
      },
    }),
  )
})

test.each([
  ['base', 'fireDelay', 0.5, '期望整数'],
  ['player', 'effectTimes', -1, '期望非负整数'],
  ['enemy', 'shake', 0.5, '期望整数'],
  ['base', 'effectTimes', Number.MAX_SAFE_INTEGER + 1, '期望安全整数'],
  ['base', 'speed', -5, '帧时长必须为正的有限数'],
  ['enemy', 'speed', -6, '帧时长必须为正的有限数'],
  ['player', 'speed', Number.MAX_VALUE, '帧时长必须为正的有限数'],
] as const)('%s animation rejects %s=%s', (scope, field, value, reason) => {
  const animation = { effectSprite: 1, [field]: value }
  const override = scope === 'base' ? { animation } : { execution: { [scope]: { animation } } }

  const path = scope === 'base' ? 'animation' : `execution.${scope}.animation`
  expectRejectUnchanged(
    validateSkills,
    skillDocument(override),
    `skills.skills[0].${path}.${field}: ${reason}`,
  )
})

test.each([
  ['effectSprite', -1, '期望非负整数'],
  ['placement', 'bogus', '非法落点模式'],
  ['placement', ['normal'], '非法落点模式'],
  ['xOffset', 'x', '期望有限数'],
  ['keepEffect', 'yes', '期望 boolean'],
  ['sound', 45, '期望非空 AssetId'],
] as const)('基础动画拒绝 %s=%j', (key, value, reason) => {
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ animation: { effectSprite: 1, [key]: value } }),
    `skills.skills[0].animation.${key}: ${reason}`,
  )
})

test('玩家覆写音效也只接受资源编号', () => {
  const player = { animation: { effectSprite: 1, sound: 45 } }
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ execution: { player } }),
    'skills.skills[0].execution.player.animation.sound: 期望非空 AssetId',
  )
})

test('前置震屏至少持续一帧', () => {
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ animation: { effectSprite: 1, preShake: { frames: 0, level: 3 } } }),
    'skills.skills[0].animation.preShake.frames: 期望正数',
  )
})

test('有符号吹飞允许公共层和玩家群攻覆写，拒绝敌方覆写和单体攻击', () => {
  const animation = { effectSprite: 44, placement: 'attackField', blow: -2 }
  const spell = {
    id: 'wind',
    name: '横风',
    cost: { mp: 5 },
    target: 'allEnemies',
    effects: [{ kind: 'damage', power: 10, elemental: 1 }],
    animation,
  }
  const input = skillDocument({
    ...spell,
    execution: { player: { animation: { ...animation, blow: 32767 } } },
  })
  const [validated] = validateSkills(input).skills
  expect(validated?.animation.blow).toBe(-2)
  expect(validated?.execution?.player?.animation?.blow).toBe(32767)
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ ...spell, execution: { enemy: { animation } } }),
    'skills.skills[0].execution.enemy.animation.blow: 未知字段',
  )
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ ...spell, target: 'oneEnemy' }),
    'skills.skills[0].animation.blow: 未知字段',
  )
})

test.each([
  [{ blow: -1.5 }, '期望整数'],
  [{ blow: -32769 }, '期望有符号 16 位整数'],
  [{ blow: 32768 }, '期望有符号 16 位整数'],
  [{ placement: 'normal' }, '需要全体攻击落点'],
] as const)('拒绝群攻吹飞配置 %j', (fields, reason) => {
  const animation = { effectSprite: 44, placement: 'attackField', blow: -2, ...fields }
  expectRejectUnchanged(
    validateSkills,
    skillDocument({ target: 'allEnemies', animation }),
    `skills.skills[0].animation.blow: ${reason}`,
  )
})
