import { fsaSource } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { simulatorLibrary } from './__tests__/battle-simulator-fixture.js'
import {
  BATTLE_SIMULATOR_PATH,
  emptyBattleSimulatorLibrary,
  loadBattleSimulatorLibrary,
  parseBattleSimulatorLibrary,
  resolveBattleSimulatorPlan,
} from './battle-simulator-library.js'

describe('simulator author library', () => {
  test('parser/resolver detach nested data and section overrides never change presets', () => {
    const original = simulatorLibrary()
    original.plans[0]!.config.overrides.party = {
      members: [
        { ...structuredClone(original.allies[0]!.config.members[0]!), stats: { level: 20 } },
      ],
    }
    const before = structuredClone(original)
    const resolved = resolveBattleSimulatorPlan(original, 'plan-a')
    expect(resolved.party.members[0]!.stats).toEqual({ level: 20 })
    expect(resolved.music).toEqual({ kind: 'silent' })
    resolved.party.members[0]!.equipment.weapon = 'new-weapon'
    resolved.bag.items.push({ itemId: 'herb', quantity: 7 })
    expect(original).toEqual(before)
    const parsed = parseBattleSimulatorLibrary(original)
    parsed.allies[0]!.config.members[0]!.stats.level = 100
    expect(original).toEqual(before)
  })
  test.each([
    ['allies', '我方预设不存在：party-a'],
    ['enemies', '敌方预设不存在：enemy-a'],
    ['bags', '背包预设不存在：bag-a'],
  ] as const)('a missing %s preset remains repairable but cannot be resolved', (directory, message) => {
    const value = simulatorLibrary()
    value.plans[0]!.config.overrides.party = { members: [] }
    value[directory] = []
    expect(parseBattleSimulatorLibrary(value)).toEqual(value)
    expect(() => resolveBattleSimulatorPlan(value, 'plan-a')).toThrow(message)
  })

  test('an unregistered plan cannot be resolved', () => {
    expect(() => resolveBattleSimulatorPlan(simulatorLibrary(), 'absent')).toThrow(
      '试打方案不存在：absent',
    )
  })
  test('inline plans can be used without creating named presets', () => {
    const value = simulatorLibrary(),
      plan = value.plans[0]!.config
    plan.party = { kind: 'inline', config: value.allies[0]!.config }
    plan.enemies = { kind: 'inline', config: value.enemies[0]!.config }
    plan.bag = { kind: 'inline', config: value.bags[0]!.config }
    value.allies = []
    value.enemies = []
    value.bags = []
    expect(resolveBattleSimulatorPlan(value, 'plan-a').party).toEqual(plan.party.config)
  })
  test('empty directories are legal and must be present explicitly', () => {
    const empty = emptyBattleSimulatorLibrary()
    expect(parseBattleSimulatorLibrary(empty)).toEqual(empty)
    const { allies, ...missing } = empty
    expect(allies).toEqual([])
    expect(() => parseBattleSimulatorLibrary(missing)).toThrow('allies')
  })

  test.each([
    ['version', { version: 2 }, 'version/1'],
    ['document kind', { kind: 'other' }, 'version/1'],
    ['unknown property', { progress: {} }, 'progress: 未知字段'],
    ['sparse rows', { plans: new Array(1) }, 'plans'],
  ] as const)('reports invalid %s at its own boundary', (_, overrides, message) => {
    expect(() => parseBattleSimulatorLibrary({ ...simulatorLibrary(), ...overrides })).toThrow(
      message,
    )
  })

  test.each([
    ['blank name', { name: '   ' }, '名称不能为空'],
    ['non-text description', { description: 7 }, '期望说明文本'],
    ['padded ID', { id: '  bag  ' }, '无首尾空白'],
  ] as const)('rejects a preset with %s', (_, overrides, message) => {
    const value = simulatorLibrary()
    expect(() =>
      parseBattleSimulatorLibrary({ ...value, bags: [{ ...value.bags[0], ...overrides }] }),
    ).toThrow(message)
  })

  test('duplicate preset IDs in one directory are ambiguous and rejected', () => {
    const value = simulatorLibrary()
    value.allies.push(structuredClone(value.allies[0]!))
    expect(() => parseBattleSimulatorLibrary(value)).toThrow('重复预设ID party-a')
  })
  test('only genuine missing files are absent; malformed data and read failures keep their path', async () => {
    const disk = memoryAuthorDirectory()
    const source = fsaSource(disk.dir)
    expect(await loadBattleSimulatorLibrary(source)).toBeUndefined()
    for (const content of ['<html>not JSON</html>', '', '{', JSON.stringify({ version: 2 })]) {
      disk.set(BATTLE_SIMULATOR_PATH, content)
      await expect(loadBattleSimulatorLibrary(source)).rejects.toThrow(BATTLE_SIMULATOR_PATH)
    }
    await expect(
      loadBattleSimulatorLibrary({
        ...source,
        readBytes: async () => {
          throw new DOMException('permission denied', 'NotAllowedError')
        },
      }),
    ).rejects.toThrow('permission denied')
    disk.set(BATTLE_SIMULATOR_PATH, simulatorLibrary())
    expect(await loadBattleSimulatorLibrary(source)).toEqual(simulatorLibrary())
    expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  })
})
