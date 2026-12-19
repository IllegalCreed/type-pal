import type { WorldState } from '@type-pal/content'
import { expect } from 'vitest'
import { expectDefined } from '../defined.js'
import { palScene, roundTripPalWorld } from '../pal-scene-fixture.js'
import type { RuntimeLeafCommand } from '../runtime-script-compiler.js'
import { correctionRuntime } from './pal-corrections-harness.js'

export function dialogueRows(commands: readonly RuntimeLeafCommand[]) {
  return commands.flatMap((command) =>
    command.kind === 'dialog'
      ? command.cue.rows.map((row) => ('text' in row ? row.text : undefined))
      : [],
  )
}

export async function restoredWorld(world: WorldState, sceneId: string) {
  const restored = await roundTripPalWorld(world, sceneId)
  expect(restored.version).toBe(12)
  expect(restored.world).not.toBe(world)
  expect(restored.world.script).toEqual(world.script)
  return restored.world
}

// 后继用例只执行来源中的选择指令。要核完整调用路径时，直接执行对应实体或入场脚本。
export function installedBehavior(
  sourceScene: string,
  targetScene: string,
  targetEntity: string,
  behaviorId = 'legacy-001',
) {
  const source = palScene(sourceScene)
  const behaviors = source.entities.flatMap((entity) =>
    Object.values(entity.behaviors?.trigger ?? {}),
  )
  const hooks = Object.values(source.hooks?.onEnter?.variants ?? {})
  const commands = [...behaviors, ...hooks].flatMap((behavior) =>
    behavior.flow.stages.flatMap((stage) => stage.body),
  )
  const matches = commands.filter(
    (command) =>
      command.kind === 'selectEntityBehavior' &&
      command.target.scene === targetScene &&
      command.target.entity === targetEntity &&
      command.channel === 'trigger' &&
      command.selection.kind === 'use' &&
      command.selection.value === behaviorId,
  )
  expect(matches).toHaveLength(1)
  return expectDefined(matches[0])
}

// 每次交互截取独立的效果序列。切场只更新查询上下文，不模拟渲染或加载资源。
export function palInteraction(sceneId: string, world?: WorldState) {
  const host = correctionRuntime(sceneId, world)
  const { effects, answers, order } = host
  function begin() {
    effects.length = 0
    order.length = 0
    expect(answers).toEqual([])
  }
  return {
    world: host.world,
    effects,
    order,
    enter(id: string) {
      sceneId = id
      host.enter(id)
    },
    async activate(entity: string, ...choices: boolean[]) {
      begin()
      answers.push(...choices)
      expect(await host.activate(entity)).toBe(true)
      expect(answers).toEqual([])
      return [...effects]
    },
    async hook(...choices: boolean[]) {
      begin()
      answers.push(...choices)
      expect(await host.hook()).toBe(true)
      expect(answers).toEqual([])
    },
    async install(source: string, entity: string, behavior?: string) {
      await host.runtime.runCommands([installedBehavior(source, sceneId, entity, behavior)], {
        signal: host.signal,
      })
    },
    cursor(entity: string) {
      return host.world.script?.behaviors.entities?.[sceneId]?.[entity]?.trigger?.cursor?.at
    },
  }
}
