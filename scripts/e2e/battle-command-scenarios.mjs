import assert from 'node:assert/strict'
import { copy, defineSetup } from './battle-scenario-builder.mjs'

function lanterns(enemyCount) {
  return Array.from({ length: enemyCount }, (_, slot) => ({
    id: `lantern-${String.fromCharCode(97 + slot)}`,
    slot,
    templateId: 'enemy-399',
  }))
}

function partyMember(actorId, speed, hp = 150) {
  return {
    id: actorId,
    hp,
    maxHP: 150,
    level: 1,
    attack: 250,
    defense: 100,
    speed,
  }
}

function oneRoundVictory(id, title, actorIds, enemyCount, { medicine = false } = {}) {
  const inventory = medicine ? [{ itemId: '99', count: 2 }] : []
  const scenario = defineSetup({
    id,
    title,
    inventory,
    team: enemyCount === 1 ? 1 : 3,
    enemyHP: 30,
    enemies: lanterns(enemyCount),
    members: actorIds.map((actor, slot) =>
      partyMember(actor, [900, 500, 100][slot], medicine && slot === 0 ? 50 : 150),
    ),
  })
  const {
    party,
    enemies,
    expected: { start },
  } = scenario
  const commands = medicine
    ? [
        { turn: 1, actorId: party[0].id, kind: 'item', itemId: '99', targetId: party[0].id },
        { turn: 1, actorId: party[1].id, kind: 'attack', targetId: enemies[0].id },
      ]
    : party.map((player, slot) => ({
        turn: 1,
        actorId: player.id,
        kind: 'attack',
        targetId: enemies[slot].id,
      }))
  const state = copy(start)
  const actions = commands.map((command) => {
    const before = copy(state)
    if (command.kind === 'item') {
      state.players[0].hp = 100
      state.inventory[0].count = 1
    } else {
      const target = state.enemies.find((enemy) => enemy?.id === command.targetId)
      assert(target, `scenario ${id} references a missing enemy`)
      target.hp = 0
      target.alive = false
    }
    return { ...command, before, after: copy(state) }
  })
  state.money = enemyCount * 3
  for (const player of state.players) {
    player.exp = enemyCount
    if (medicine && player.id === party[0].id) player.hp = 125
  }
  Object.assign(scenario.expected, {
    commands,
    actions,
    terminal: { result: 'victory', settlementCount: 1, after: state },
  })
  return scenario
}

function defineTwoRoundScenario() {
  const scenario = defineSetup({
    id: 'two-round-commands',
    title: '防御、替队友用药、取消后施法与普攻',
    members: [
      { ...partyMember('li-xiaoyao', 900, 50), defense: 31, skills: ['296'] },
      { ...partyMember('wu-hou', 500, 50), skills: [] },
    ],
    inventory: [{ itemId: '99', count: 2 }],
    seed: 4,
    team: 1,
    enemyHP: 30,
    enemies: lanterns(1),
  })
  const {
    party,
    expected: { start },
  } = scenario
  const [hero, ally] = party.map(({ id }) => id)
  const lantern = scenario.enemies[0].id
  const commands = [
    { turn: 1, actorId: hero, kind: 'defend', targetId: null },
    { turn: 1, actorId: ally, kind: 'item', itemId: '99', targetId: hero },
    { turn: 2, actorId: hero, kind: 'cast', skillId: '296', targetId: ally, cancelTargetId: hero },
    { turn: 2, actorId: ally, kind: 'attack', targetId: lantern },
  ]
  const state = copy(start)
  const step = (command, apply) => {
    const before = copy(state)
    apply(state)
    return { ...command, before, after: copy(state) }
  }
  const actions = [
    step(commands[0], () => {}),
    step(commands[1], ({ players, inventory }) => {
      players[0].hp = 100
      inventory[0].count = 1
    }),
    step(
      { turn: 1, actorId: lantern, actorSide: 'enemy', kind: 'attack', targetId: hero },
      ({ players }) => {
        // Seed 4 targets slot 0 without a block. Attack 43 meets doubled defense 80,
        // which is below the physical threshold and therefore deals the minimum 1.
        players[0].hp = 99
      },
    ),
    step(commands[2], ({ players }) => {
      players[0].mp = 94
      players[1].hp = 125
    }),
    step(commands[3], ({ enemies }) => {
      enemies[0].hp = 0
      enemies[0].alive = false
    }),
  ]
  actions[0].guard = { before: false, after: true }
  actions[2].guard = { before: true, after: true }
  actions[3].guard = { before: false, after: false }
  state.players[0].hp = 124
  state.players[0].mp = 97
  state.players[1].hp = 137
  state.money = 3
  for (const player of state.players) player.exp = 1
  scenario.expected = {
    start,
    commands,
    actions,
    terminal: { result: 'victory', settlementCount: 1, after: state },
  }
  return scenario
}

export function commandScenarios() {
  return [
    oneRoundVictory('solo-lantern', '单人单灯笼', ['li-xiaoyao'], 1),
    oneRoundVictory(
      'party-lanterns',
      '三名队员分别选择三个灯笼',
      ['li-xiaoyao', 'wu-hou', 'anu'],
      3,
    ),
    oneRoundVictory('herb-settlement', '止血草治疗、消耗与正式结算', ['li-xiaoyao', 'anu'], 1, {
      medicine: true,
    }),
    defineTwoRoundScenario(),
  ]
}
