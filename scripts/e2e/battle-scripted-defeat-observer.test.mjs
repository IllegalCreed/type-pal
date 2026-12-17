import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
import { scriptedDefeatObserver } from './battle-scripted-defeat-observer.mjs'

// Project only the fields the observer reads from a live party.
const member = (template) => ({
  template,
  hp: 100,
  maxHP: 100,
  mp: 25,
  maxMP: 25,
  level: 5,
  exp: 0,
  equipment: {},
})

test('native foreground frames keep later battle events within the recorder byte budgets', () => {
  const context = vm.createContext({ structuredClone, TextEncoder, performance })
  vm.runInContext(scriptedDefeatObserver({ engine: 'reforge', scene: 's110', seed: 1 }), context)
  const observer = context.__defeat
  for (let renderId = 0; renderId < 9000; renderId++)
    observer.event('world-render', { scene: 's110', renderId })
  observer.reforgeFinish({ enemySlotDefs: () => [] }, 'terminated', {
    party: [member('li-xiaoyao')],
    money: 0,
    inventory: [],
  })
  assert.equal(observer.read().overflow, false)
  assert.equal(observer.read().outcome, 'terminated')
  assert.equal(observer.trace().events.at(-1).kind, 'battle-finished')
  assert.equal(observer.trace().events.at(-1).seq, 9000)

  observer.event('oversized', { text: 'x'.repeat(4 * 1024 * 1024) })
  assert.equal(observer.read().overflow, true)
  assert.equal(observer.trace().overflow, true)
  assert.equal(observer.trace().events.at(-1).kind, 'battle-finished')
})

test('each palace battle reports its own menu only after the first draw', () => {
  const scene = 's278'
  const owner = 'e4742'
  const position = { col: 114, row: 25, height: 0 }
  const world = {
    party: [],
    inventory: [],
    money: 0,
    script: { entityState: { [scene]: { [owner]: 0 } } },
  }
  const context = vm.createContext({
    structuredClone,
    TextEncoder,
    performance,
    __rfWorld: world,
    __rfScene: { id: scene, entities: [{ id: owner, pos: { col: 113, row: 24, height: 0 } }] },
    __tpObserve: {
      readRuntime: () => ({ sceneId: scene, position, battleActive: true, dialogueSlots: [] }),
      readBoot: () => ({ checkpointLoad: 'loaded' }),
    },
  })
  const script = scriptedDefeatObserver({
    engine: 'reforge',
    scene,
    owner,
    seed: 4,
    encounterCount: 2,
  })
  vm.runInContext(script, context)
  const observer = context.__defeat
  const self = { scene, entity: owner }
  observer.reforgeContact(scene, owner, position)

  // The two starts belong to the same trigger. They never reinstall the observer.
  const battles = [
    {
      index: 64,
      members: ['li-xiaoyao', 'zhao-linger', 'anu'],
      enemyTeamId: 'team-289',
      slots: ['enemy-528', 'enemy-528'],
    },
    { index: 126, members: ['li-xiaoyao', 'anu'], enemyTeamId: 'team-222', slots: ['enemy-462'] },
  ]
  for (const [round, { index, members, enemyTeamId, slots }] of battles.entries()) {
    world.party = members.map(member)
    observer.reforgeOpcode(self, ['initial', index], { kind: 'startBattle', enemyTeamId })
    const session = {
      debugReadiness: () => ({ phase: 'menu' }),
      enemySlotDefs: () => slots.map((id) => ({ id })),
    }
    context.__rfBattle = session
    assert.equal(observer.read().state.battle.menu, false)
    observer.eventOnce('command-menu-drawn', { turn: 1 })
    assert.equal(observer.read().state.battle.menu, true)
    observer.eventOnce('command-menu-drawn', { turn: 1 })
    assert.equal(
      observer.trace().events.filter(({ kind }) => kind === 'command-menu-drawn').length,
      round + 1,
    )
    observer.reforgeFinish(session, 'victory', world)
  }
})
