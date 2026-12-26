import assert from 'node:assert/strict'
import test from 'node:test'
import { battleFoundationScenario } from './battle-foundation-scenarios.mjs'
import { gameStoryMenuDriver, nextGameBattleKey } from './battle-game-input.mjs'
import { nextReforgeBattleKey } from './battle-reforge-input.mjs'

const reforgeMenu = (selection, overrides = {}) => ({
  engine: 'reforge',
  phase: 'selectAction',
  busy: false,
  selectingPlayerId: 'hero',
  selection,
  ...overrides,
})

const gameMenu = (overrides = {}) => ({
  engine: 'game',
  phase: 'selectAction',
  busy: false,
  selectingPlayerId: 'hero',
  uiState: 'selectMove',
  menuState: 'main',
  selectedAction: 0,
  uiCursor: 0,
  snapshot: {
    players: [
      { id: 'hero', slot: 0 },
      { id: 'anu', slot: 1 },
    ],
    enemies: [
      { id: 'lamp-a', slot: 0, alive: true },
      null,
      { id: 'lamp-c', slot: 2, alive: true },
      null,
      null,
    ],
  },
  ...overrides,
})

test('Game attack follows the native target cursor without collapsing empty slots', () => {
  const command = { actorId: 'hero', kind: 'attack', targetId: 'lamp-c' }
  assert.equal(nextGameBattleKey(gameMenu(), command), 'Space')
  assert.equal(nextGameBattleKey(gameMenu({ uiState: 'selectTargetEnemy' }), command), 'ArrowRight')
  assert.equal(
    nextGameBattleKey(gameMenu({ uiState: 'selectTargetEnemy', uiCursor: 2 }), command),
    'Space',
  )
  // The boss route supplies only living rows. The second row still has native slot 2.
  const boss = gameMenu({ uiState: 'selectTargetEnemy', uiCursor: 2 })
  boss.snapshot.enemies = boss.snapshot.enemies.filter((enemy) => enemy?.alive)
  assert.equal(nextGameBattleKey(boss, command), 'Space')
  assert.throws(
    () =>
      nextGameBattleKey(gameMenu({ uiState: 'selectTargetEnemy' }), {
        ...command,
        targetId: 'missing',
      }),
    /absent from enemies/,
  )
})

test('Game selects a consumable and a different party member', () => {
  const command = { actorId: 'hero', kind: 'item', targetId: 'anu', itemId: '99' }
  assert.equal(nextGameBattleKey(gameMenu(), command), 'KeyE')
  const itemMenu = {
    cursor: 0,
    items: [
      { itemId: '61', disabled: false },
      { itemId: '99', disabled: false },
    ],
  }
  const selecting = gameMenu({ menuState: 'useItemSelect', itemMenu })
  assert.equal(nextGameBattleKey(selecting, command), 'ArrowRight')
  assert.equal(
    nextGameBattleKey({ ...selecting, itemMenu: { ...itemMenu, cursor: 1 } }, command),
    'Space',
  )
  assert.equal(
    nextGameBattleKey(gameMenu({ uiState: 'selectTargetPlayer' }), command),
    'ArrowRight',
  )
  assert.equal(
    nextGameBattleKey(gameMenu({ uiState: 'selectTargetPlayer', uiCursor: 1 }), command),
    'Space',
  )
  assert.throws(
    () => nextGameBattleKey({ ...selecting, itemMenu: { cursor: 0, items: [] } }, command),
    /absent from the real item menu/,
  )
})

test('Game confirms a group item in the grid and sends no key for an all-target readout', () => {
  const cases = [
    ['item', '145', 'player', 'useItemSelect', 'selectTargetPlayerAll', 'KeyE'],
    ['throw', '67', 'enemy', 'throwItemSelect', 'selectTargetEnemyAll', 'KeyW'],
  ]
  for (const [kind, itemId, targetSide, menuState, uiState, shortcut] of cases) {
    const command = { actorId: 'hero', kind, itemId, targetId: null, targetSide }
    const itemMenu = { cursor: 0, items: [{ itemId, disabled: false }] }
    assert.equal(nextGameBattleKey(gameMenu(), command), shortcut)
    assert.equal(nextGameBattleKey(gameMenu({ menuState, itemMenu }), command), 'Space')
    // A normal CLASSIC tick commits the group immediately. Probe the intermediate view directly.
    assert.equal(nextGameBattleKey(gameMenu({ uiState }), command), null)
    assert.throws(
      () => nextGameBattleKey(gameMenu({ uiState }), { ...command, targetId: 'hero' }),
      /expected a group command/,
    )
  }
})

test('Reforge uses the requested consumable in the native inventory grid', () => {
  const command = { actorId: 'hero', kind: 'item', targetId: 'anu', itemId: '104' }
  const items = [{ itemId: '99' }, { itemId: '104' }, { itemId: '145' }]
  const reforgeItem = (cursor) =>
    reforgeMenu({ phase: 'item', itemIndex: cursor }, { itemMenu: { cursor, items } })
  assert.equal(nextReforgeBattleKey(reforgeItem(0), command), 'ArrowRight')
  assert.equal(nextReforgeBattleKey(reforgeItem(2), command), 'ArrowLeft')
  assert.equal(nextReforgeBattleKey(reforgeItem(1), command), 'Enter')
  assert.throws(
    () => nextReforgeBattleKey(reforgeItem(1), { ...command, itemId: '95' }),
    /absent from the real item menu/,
  )
})

test('throw follows each native inventory to the specified weapon', () => {
  const command = { actorId: 'hero', kind: 'throw', targetId: 'lamp-a', itemId: '166' }
  const items = [{ itemId: '165' }, { itemId: '166' }]
  const gameThrow = (cursor) =>
    gameMenu({
      menuState: 'throwItemSelect',
      itemMenu: { cursor, items: items.map((item) => ({ ...item, disabled: false })) },
    })
  const reforgeThrow = (cursor) =>
    reforgeMenu({ phase: 'throwItem', itemIndex: cursor }, { throwMenu: { cursor, items } })
  assert.equal(nextGameBattleKey(gameMenu(), command), 'KeyW')
  assert.equal(nextReforgeBattleKey(reforgeMenu({ phase: 'menu', menuIndex: 0 }), command), 'KeyW')
  assert.equal(nextGameBattleKey(gameThrow(0), command), 'ArrowRight')
  assert.equal(nextReforgeBattleKey(reforgeThrow(0), command), 'ArrowRight')
  assert.equal(nextGameBattleKey(gameThrow(1), command), 'Space')
  assert.equal(nextReforgeBattleKey(reforgeThrow(1), command), 'Enter')
  assert.throws(() => nextGameBattleKey(gameThrow(1), { ...command, itemId: '167' }), /absent/)
  assert.throws(
    () => nextReforgeBattleKey(reforgeThrow(1), { ...command, itemId: '167' }),
    /absent/,
  )
})

test('Game uses the raw enemy slot while Reforge counts living targets after a defeat', () => {
  const snapshot = battleFoundationScenario('party-lanterns').expected.actions[0].after
  const command = { kind: 'attack', actorId: 'anu', targetId: 'lantern-c' }
  const actor = { selectingPlayerId: 'anu', snapshot }
  const game = (uiCursor) => gameMenu({ ...actor, uiState: 'selectTargetEnemy', uiCursor })
  const reforge = (targetIndex) =>
    reforgeMenu({ phase: 'target', targetSide: 'enemy', targetIndex }, actor)
  assert.equal(nextGameBattleKey(game(1), command), 'ArrowRight')
  assert.equal(nextGameBattleKey(game(2), command), 'Space')
  assert.equal(nextReforgeBattleKey(reforge(0), command), 'ArrowRight')
  assert.equal(nextReforgeBattleKey(reforge(1), command), 'Enter')
  const dead = { ...command, targetId: 'lantern-a' }
  assert.throws(() => nextGameBattleKey(game(1), dead), /defeated enemy/)
  assert.throws(() => nextReforgeBattleKey(reforge(0), dead), /lantern-a is absent/)
})

test('Reforge resolves the ally from the party cursor and refuses an absent target', () => {
  const { expected } = battleFoundationScenario('herb-settlement')
  const state = reforgeMenu(
    { phase: 'target', targetSide: 'ally', targetIndex: 0 },
    { selectingPlayerId: 'anu', snapshot: expected.start },
  )
  const command = { kind: 'item', actorId: 'anu', itemId: '99', targetId: 'li-xiaoyao' }
  assert.equal(nextReforgeBattleKey(state, command), 'Enter')
  assert.throws(
    () => nextReforgeBattleKey(state, { ...command, targetId: 'missing' }),
    /target missing is absent/,
  )
})

test('both drivers cancel the first draft only once and then confirm the revised ally', () => {
  const { expected } = battleFoundationScenario('two-round-commands')
  const command = expected.commands[2]
  const actor = { selectingPlayerId: 'li-xiaoyao', turn: 2, snapshot: expected.actions[3].before }
  const game = (uiCursor, targetCancels) =>
    gameMenu({ ...actor, uiState: 'selectTargetPlayer', uiCursor, targetCancels })
  const reforge = (targetIndex, targetCancels) =>
    reforgeMenu({ phase: 'target', targetSide: 'ally', targetIndex }, { ...actor, targetCancels })
  assert.equal(nextGameBattleKey(game(0, 0), command), 'Escape')
  assert.equal(nextReforgeBattleKey(reforge(0, 0), command), 'Escape')
  assert.equal(nextGameBattleKey(game(0, 1), command), 'ArrowRight')
  assert.equal(nextReforgeBattleKey(reforge(0, 1), command), 'ArrowRight')
  assert.equal(nextGameBattleKey(game(1, 1), command), 'Space')
  assert.equal(nextReforgeBattleKey(reforge(1, 1), command), 'Enter')
})

test('drivers wait for the intended turn and actor but can dismiss a ready reward without a command', () => {
  const command = { actorId: 'hero', kind: 'attack', targetId: 'lamp-a', turn: 2 }
  for (const [driver, selecting, confirm] of [
    [nextGameBattleKey, gameMenu(), 'Space'],
    [nextReforgeBattleKey, reforgeMenu({ phase: 'menu', menuIndex: 0 }), 'Enter'],
  ]) {
    const active = { ...selecting, turn: 2 }
    assert.equal(driver(active, command), confirm)
    assert.equal(driver({ ...active, busy: true }, command), null)
    assert.equal(driver({ ...active, phase: 'performAction' }, command), null)
    assert.equal(driver({ ...active, selectingPlayerId: 'anu' }, command), null)
    assert.equal(driver({ ...active, turn: 1 }, command), null)
    assert.throws(() => driver(active, { ...command, kind: 'unknown' }), /unsupported/)
    assert.equal(
      driver({ engine: active.engine, phase: 'won', canConfirmSettlement: true }),
      confirm,
    )
  }
})

test('equipment cleanup waits when the last command is in and turn preparation still owns selection', () => {
  // The equipment runner derives its next attacker from the current slot. During
  // sound preparation neither the menu nor the resulting plan has an actor.
  const waiting = reforgeMenu(
    { phase: 'menu', menuIndex: 0 },
    { selectingPlayerId: undefined, turn: 1 },
  )
  const cleanup = {
    kind: 'attack',
    actorId: waiting.selectingPlayerId,
    turn: 1,
    targetId: 'lantern-first',
  }
  assert.equal(nextReforgeBattleKey(waiting, cleanup), null)
})

test('a late Game tick cannot turn one confirmation into selecting the first healing spell', () => {
  const pick = gameStoryMenuDriver()
  const spell = {
    actorId: 'hero',
    kind: 'cast',
    targetSide: 'enemy',
    targetId: 'lamp-c',
    skillId: '327',
  }
  const main = gameMenu({ turn: 1, selectedAction: 1 })
  const grid = (cursor) => ({
    ...main,
    menuState: 'magicSelect',
    skillMenu: {
      cursor,
      items: [
        { skillId: '310', disabled: false },
        { skillId: '327', disabled: false },
      ],
    },
  })
  assert.equal(pick(main, spell), 'Space')
  assert.equal(pick(structuredClone(main), spell), null)
  assert.equal(pick(grid(0), spell), 'ArrowRight')
  assert.equal(pick(grid(0), spell), null)
  assert.equal(pick(grid(1), spell), 'Space')
  assert.equal(pick(grid(1), spell), null)
  assert.equal(pick({ ...main, uiState: 'selectTargetEnemy', uiCursor: 2 }, spell), 'Space')
  assert.equal(pick({ ...main, turn: 2 }, spell), 'Space')
})
