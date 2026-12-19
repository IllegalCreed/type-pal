import {
  type EntityAddress,
  emptyWorldScriptState,
  ownedItemCount,
  removeOwnedItems,
  type WorldState,
} from '@type-pal/content'
import { deriveEntityLifecycleGates } from '../entity-lifecycle.js'
import { palReferences, palScene, roundTripPalWorld } from '../pal-scene-fixture.js'
import type { RuntimeLeafCommand } from '../runtime-script-compiler.js'
import { ScriptProjectRuntime } from '../runtime-script-project.js'
import { makeTestWorld } from './party-inventory-fixture.js'

/** Headless script boundary: real compiler, conditions, lifecycle and cursors;
 * the host records rendering effects and applies only inventory/money effects. */
export function correctionRuntime(sceneId: string, savedWorld?: WorldState) {
  let currentScene = sceneId
  const world = savedWorld ?? {
    ...makeTestWorld(),
    money: 0,
    inventory: [],
    script: emptyWorldScriptState(),
  }
  const effects: RuntimeLeafCommand[] = []
  const order: string[] = []
  const answers: boolean[] = []
  const reveals: Record<string, boolean>[] = []
  const signal = new AbortController().signal
  function gates(target: EntityAddress) {
    const definition = palScene(target.scene).entities.find((entity) => entity.id === target.entity)
    if (!definition) throw new Error(`missing canonical entity ${target.scene}/${target.entity}`)
    return deriveEntityLifecycleGates({
      staticHidden: definition.hidden,
      staticCollide: definition.collide,
      entityState: world.script?.entityState[target.scene]?.[target.entity],
      lifecycle: world.entityLifecycles?.[target.scene]?.[target.entity],
    })
  }
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, 'a'.repeat(64), {
    lifecycleReferences: palReferences,
    currentSceneId: () => currentScene,
    currentSceneSessionId: () => `correction-${currentScene}`,
    scene: palScene,
    executeEffect(command) {
      effects.push(command)
      order.push(command.kind)
      applyPalInventoryEffect(world, command)
    },
    query: {
      hasItem: (id, count) =>
        world.inventory.some((item) => item.itemId === id && item.count >= count),
      ownsItem: (id, count) => ownedItemCount(world, id) >= count,
      itemEquipped: (id, count) =>
        world.party.reduce(
          (total, member) =>
            total + Object.values(member.equipment).filter((item) => item === id).length,
          0,
        ) >= count,
      money: () => world.money,
      inParty: (actor) =>
        world.party.some((member) => member.id === actor || member.template === actor),
      entityInScene: (target) =>
        target.scene === currentScene &&
        palScene(currentScene).entities.some((entity) => entity.id === target.entity),
      entitiesNear: () => false,
      allFullHp: () => world.party.every((member) => member.hp >= member.maxHP),
      facingEntity: () => true,
    },
    revealSceneEntry: async () => {
      reveals.push(
        Object.fromEntries(
          palScene(currentScene).entities.map((entity) => [
            entity.id,
            gates({ scene: currentScene, entity: entity.id }).visible,
          ]),
        ),
      )
    },
    confirm: async () => {
      order.push('confirm')
      const answer = answers.shift()
      if (answer === undefined) throw new Error('unexpected confirmation')
      return answer
    },
    wait: async () => {},
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
    startBattle: async () => 'victory',
    teleportOut: async () => false,
  })
  return {
    world,
    runtime,
    effects,
    order,
    answers,
    signal,
    reveals,
    gates,
    enter(id: string) {
      currentScene = id
    },
    activate(entity: string) {
      return runtime.runEntityBehavior(palScene(currentScene), entity, 'trigger', { signal })
    },
    hook() {
      return runtime.runSceneHook(palScene(currentScene), 'onEnter', { signal })
    },
    async restore() {
      const restored = await roundTripPalWorld(world, currentScene)
      return correctionRuntime(currentScene, restored.world)
    },
  }
}

export function dialogueTexts(run: ReturnType<typeof correctionRuntime>) {
  return run.effects.flatMap((command) =>
    command.kind === 'dialog'
      ? command.cue.rows.flatMap((row) => ('text' in row ? [row.text] : []))
      : [],
  )
}

// 只处理同步的金额与物品增减，异步素材和弹窗不在此宿主中模拟。
export function applyPalInventoryEffect(world: WorldState, command: RuntimeLeafCommand) {
  if (command.kind === 'halveMoney') world.money = Math.floor(world.money / 2)
  if (command.kind === 'giveMoney') world.money = Math.max(0, world.money + command.delta)
  if (command.kind === 'loseItem') removeOwnedItems(world, command.itemId, command.count ?? 1)
  if (command.kind === 'giveItem') {
    const item = world.inventory.find((entry) => entry.itemId === command.itemId)
    if (item) item.count += command.count ?? 1
    else world.inventory.push({ itemId: command.itemId, count: command.count ?? 1 })
  }
}
