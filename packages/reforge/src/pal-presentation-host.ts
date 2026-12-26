import { emptyWorldScriptState, type WorldState } from '@type-pal/content'
import { makeTestWorld } from './__tests__/party-inventory-fixture.js'
import type { BattleResult } from './battle/battle-result.js'
import { SupersedingFadeDriver } from './fade-driver.js'
import { palReferences, palScene } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

// For tests of presentation order. Query overrides represent branch preconditions,
// and the virtual clock advances only at explicit waits, ticks and fades.
export function palPresentationHost(
  sceneId: string,
  options: {
    battleResult?: BattleResult
    eligible?: boolean
    hasItem?: (itemId: string, atLeast: number) => boolean
    near?: boolean
    restoredWorld?: WorldState
    beforeEffect?: (
      command: RuntimeLeafCommand,
      opacity: number,
      controller: AbortController,
    ) => void
  } = {},
) {
  let currentScene = sceneId,
    time = 0
  const world: WorldState = options.restoredWorld ?? {
    ...makeTestWorld(),
    money: 99999,
    inventory: [],
    script: emptyWorldScriptState(),
  }
  const effects: { command: RuntimeLeafCommand; opacity: number }[] = []
  const choices: boolean[] = []
  const controller = new AbortController()
  const fade = new SupersedingFadeDriver()
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, 'f'.repeat(64), {
    lifecycleReferences: palReferences,
    currentSceneId: () => currentScene,
    currentSceneSessionId: () => `pal-presentation-${currentScene}`,
    scene: palScene,
    gameplayNow: () => time,
    async executeEffect(command, _context, signal) {
      options.beforeEffect?.(command, fade.value, controller)
      signal.throwIfAborted()
      effects.push({ command, opacity: fade.value })
      if (command.kind === 'wait') time += command.ms
      if (command.kind === 'giveMoney') world.money = Math.max(0, world.money + command.delta)
      if (command.kind === 'giveItem') {
        const item = world.inventory.find((entry) => entry.itemId === command.itemId)
        if (item) item.count += command.count ?? 1
        else world.inventory.push({ itemId: command.itemId, count: command.count ?? 1 })
      }
      if (command.kind === 'fade') {
        const ms = command.ms ?? 300
        const pending = fade.begin(command.dir === 'out' ? 1 : 0, time, ms, signal)
        time += ms
        fade.advance(time)
        await pending
      }
    },
    query: {
      hasItem: options.hasItem ?? (() => options.eligible ?? true),
      ownsItem: () => options.eligible ?? true,
      itemEquipped: () => options.eligible ?? true,
      money: () => world.money,
      inParty: () => options.eligible ?? true,
      entityInScene: () => options.eligible ?? true,
      entitiesNear: () => options.near ?? false,
      allFullHp: () => true,
      facingEntity: () => options.eligible ?? true,
    },
    wait: async (ms) => {
      effects.push({ command: { kind: 'wait', ms }, opacity: fade.value })
      time += ms
    },
    waitWorldTick: async () => {
      time += 100
    },
    yieldMacroTask: async () => {},
    confirm: async () => choices.shift() ?? true,
    startBattle: async () => options.battleResult ?? 'victory',
    teleportOut: async () => true,
  })
  return {
    world,
    runtime,
    effects,
    fade,
    controller,
    choices,
    enter(id: string) {
      currentScene = id
    },
    async activate(entity: string) {
      return runtime.runEntityBehavior(palScene(currentScene), entity, 'trigger', {
        signal: controller.signal,
      })
    },
    async auto(entity: string) {
      return runtime.runEntityBehavior(palScene(currentScene), entity, 'auto', {
        signal: controller.signal,
      })
    },
    async install(entity: string, behavior: string) {
      await runtime.runCommands(
        [
          {
            kind: 'selectEntityBehavior',
            target: { scene: currentScene, entity },
            channel: 'trigger',
            selection: { kind: 'use', value: behavior },
          },
        ],
        { signal: controller.signal },
      )
      effects.length = 0
    },
  }
}
