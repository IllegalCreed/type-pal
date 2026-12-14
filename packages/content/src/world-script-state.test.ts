import { describe, expect, test } from 'vitest'
import { expectAcceptsUnchanged, expectExactError } from './__tests__/validation-assertions.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { checkWorldScriptState, emptyWorldScriptState } from './world-script-state.js'

describe('saved world script state', () => {
  test('空状态、跟随者、地图覆写与实体步骤游标通过且输入保真', () => {
    const empty = emptyWorldScriptState()
    expect(empty).toEqual({ flags: {}, vars: {}, entityState: {}, behaviors: {} })
    expectAcceptsUnchanged((value) => checkWorldScriptState(value), empty)
    const full = {
      flags: { opened: true },
      vars: { visits: 2 },
      entityState: { s001: { e1: 3 } },
      entityPos: { s001: { e1: { col: 4, row: 5, height: 0 } } },
      entityLayer: { s001: { e1: 7 } },
      behaviors: {
        entities: {
          s001: {
            e1: {
              page: 'default',
              trigger: {
                selection: { kind: 'use', value: 'talk' },
                cursor: {
                  behavior: 'talk',
                  at: { kind: 'stage', stage: 'waiting' },
                },
              },
              auto: { selection: { kind: 'disabled' } },
              triggerActivation: { kind: 'use', value: { on: 'interact', range: 2 } },
            },
          },
        },
        scenes: {
          s001: {
            onEnter: {
              selection: { kind: 'use', value: 'default' },
              cursor: { hook: 'default', at: { kind: 'stage', stage: 'revealed' } },
            },
          },
        },
      },
      followers: ['sprite-82'],
      mapOverride: { s001: 'map-001' },
    }
    expectAcceptsUnchanged((value) => checkWorldScriptState(value), full)
  })

  test.each([
    ['flags 非布尔', { flags: { opened: 'yes' } }, 'world.script.flags.opened: 期望 boolean'],
    ['vars 非有限数', { vars: { broken: Number.NaN } }, 'world.script.vars.broken: 期望有限数'],
    ['旧的扁平实体值', { entityState: { e1: 2 } }, 'world.script.entityState.e1: 期望对象'],
    ['旧的独立步骤表', { entityStage: {} }, 'world.script.entityStage: 未知字段'],
    [
      'entityState 嵌套值非整数',
      { entityState: { s001: { e1: 1.5 } } },
      'world.script.entityState.s001.e1: 期望有限整数',
    ],
    [
      'entityPos 轴非有限数',
      { entityPos: { s001: { e1: { col: Number.NaN, row: 1, height: 0 } } } },
      'world.script.entityPos.s001.e1.col: 期望有限数',
    ],
    [
      'entityLayer 非整数',
      { entityLayer: { s001: { e1: 1.5 } } },
      'world.script.entityLayer.s001.e1: 期望有限整数',
    ],
    ['followers 非数组', { followers: 'sprite-82' }, 'world.script.followers: 期望 string[]'],
    [
      'mapOverride 空串',
      { mapOverride: { s001: '' } },
      'world.script.mapOverride.s001: 期望非空字符串',
    ],
    [
      '持久化继承',
      {
        behaviors: { entities: { s001: { e1: { trigger: { selection: { kind: 'inherit' } } } } } },
      },
      'world.script.behaviors.entities.s001.e1.trigger.selection.kind: 持久覆写只允许 disabled|use',
    ],
    [
      '缺少钩子游标所有者',
      {
        behaviors: {
          scenes: { s001: { onTeleport: { cursor: { at: { kind: 'stage', stage: 'next' } } } } },
        },
      },
      'world.script.behaviors.scenes.s001.onTeleport.cursor.hook: 期望非空字符串',
    ],
  ] as const)('%s拒绝且实际输入不变', (_label, over, error) => {
    const bad = { ...emptyWorldScriptState(), ...over }
    const before = deepSnapshot(bad)
    expectExactError(() => checkWorldScriptState(bad), error)
    expect(bad).toEqual(before)
  })

  test('behavior 槽 cursor.at 非法 kind 拒绝', () => {
    const control = {
      ...emptyWorldScriptState(),
      behaviors: {
        entities: {
          s001: {
            e1: {
              page: 'default',
              trigger: {
                cursor: { behavior: 'talk', at: { kind: 'stage', stage: 'revealed' } },
              },
            },
          },
        },
      },
    }
    expectAcceptsUnchanged((value) => checkWorldScriptState(value), control)
    const bad = deepSnapshot(control)
    Object.assign(bad.behaviors.entities.s001.e1.trigger.cursor, { at: { kind: 'bogus' } })
    const before = deepSnapshot(bad)
    expectExactError(
      () => checkWorldScriptState(bad),
      'world.script.behaviors.entities.s001.e1.trigger.cursor.at.kind: 期望 stage|completed',
    )
    expect(bad).toEqual(before)
  })

  test('保留已完成的行为游标，拒绝仍指定步骤的已完成钩子游标', () => {
    const world = emptyWorldScriptState()
    world.behaviors.entities = {
      s001: { e1: { auto: { cursor: { behavior: 'once', at: { kind: 'completed' } } } } },
    }
    expectAcceptsUnchanged((value) => checkWorldScriptState(value), world)
    expectExactError(
      () =>
        checkWorldScriptState({
          ...world,
          behaviors: {
            ...world.behaviors,
            scenes: {
              s001: {
                onEnter: { cursor: { hook: 'once', at: { kind: 'completed', stage: 'one' } } },
              },
            },
          },
        }),
      'world.script.behaviors.scenes.s001.onEnter.cursor.at.stage: 未知字段',
    )
  })
})
