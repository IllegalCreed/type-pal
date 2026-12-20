// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'

import {
  encounterScene,
  finishBattle,
  installBattleShell,
} from './__tests__/runtime-shell/battle.js'
import { key, paintedText } from './__tests__/runtime-shell/driver.js'
import { hostileEncounterClaimed } from './__tests__/runtime-shell/motion-observation.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import {
  advance,
  bootScenario,
  combatActor,
  medicine,
  opponent,
  session,
  state,
} from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'

test('public battle runs actual settlement and onDefeated before resolving, preserving nonempty inventory', async () => {
  const host = await installBattleShell()
  const fixture = await bootScenario(host, {
    items: [medicine()],
    inventory: [{ itemId: 'tonic', count: 3 }],
    enemies: [opponent({ onDefeated: [{ kind: 'giveMoney', delta: 11 }] })],
  })
  const expected = structuredClone(state().world)
  const pending = state().startBattle('encounter')
  // Consume the exact public promise even if an assertion fails.
  const outcome = pending.then(
    (result) => ({ result }),
    (error: unknown) => ({ error }),
  )
  try {
    await advance(host, () => state().renderDebug.inBattle)
    expect(state().world).toEqual(expected)
    await finishBattle(host)
    expect(await outcome).toEqual({ result: 'victory' })
    expected.money += 18
    // Current rewards contract restores half the missing HP/MP, even when exp is zero.
    expectDefined(expected.party[0]).hp = 90
    expectDefined(expected.party[0]).mp = 35
    expect(state().world).toEqual(expected)
    for (let i = 0; i < 10; i++) await host.frame()
    expect(state().world).toEqual(expected)
    await key(host, 'Escape')
    expect(state().renderDebug.menuActive).toBe(true)
    fixture.assertInputUnchanged()
  } finally {
    if (state().renderDebug.inBattle) session().cancel()
    await outcome
  }
})

test('author startBattle waits for real victory then runs the following command exactly once', async () => {
  const host = await installBattleShell()
  const fixture = await bootScenario(host, {
    first: sceneWithCommands('a', [
      { kind: 'startBattle', enemyTeamId: 'encounter', auto: true },
      { kind: 'giveMoney', delta: 5 },
    ]),
  })
  await advance(host, () => state().renderDebug.inBattle)
  expect(state().world.money).toBe(50)
  expect(state().script.running).toBe(true)
  await finishBattle(host)
  await advance(host, () => !state().script.running)
  expect(state().world.money).toBe(62)
  expect(state().world.party[0]?.hp).toBe(90)
  fixture.assertInputUnchanged()
})

test.each([
  'confirm',
  'replace',
] as const)('victory holds the battle frame through loot until %s', async (completion) => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawWorld = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const first =
    completion === 'replace'
      ? sceneWithCommands('a', [
          { kind: 'startBattle', enemyTeamId: 'encounter', auto: true },
          { kind: 'giveMoney', delta: 100 },
        ])
      : encounterScene({ kind: 'hide', ticks: 800 })
  const secondLine = completion === 'confirm' ? 'line.one' : 'line.two'
  const foe = opponent({
    onDefeated: ['line.one', secondLine].flatMap((text) => [
      { kind: 'giveItem', itemId: 'tonic', count: 1 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, slot: 'narration', rows: [{ text }] },
      },
    ]),
  })
  const fixture = await bootScenario(host, {
    first,
    items: [medicine()],
    enemies: [foe],
    seedStats: { hero: { hp: 80, mp: 30 } },
  })
  const oldEncounterRunning = () =>
    completion === 'replace' ? state().script.running : hostileEncounterClaimed()
  host.trackVictory(oldEncounterRunning)
  const health = () => state().world.party.map(({ hp, mp }) => [hp, mp])
  const textDraws = (text: string) =>
    host.text.mock.calls.filter(([, spans]) => spans.some((span) => span.text === text)).length
  if (completion === 'confirm') await key(host, 'ArrowRight')
  await advance(host, () => state().renderDebug.inBattle)
  const worldFrames = drawWorld.mock.calls.length
  await finishBattle(host)
  await advance(host, () => textDraws('First') > 0)
  expect(state().world.money).toBe(57)
  expect(state().world.inventory).toEqual([{ itemId: 'tonic', count: 1 }])
  expect(health()).toEqual([[80, 30]])
  expect(drawWorld.mock.calls).toHaveLength(worldFrames)
  expect(state().dialogue).toBe(true)
  now = 1399
  await host.frame()
  expect(state().dialogue).toBe(true)
  expect(textDraws('Second')).toBe(0)
  if (completion === 'confirm') {
    const earlierDraws = textDraws('First')
    const earlierCanvas = host.draws.length
    host.key('Enter')
    try {
      now = 1400
      await host.frame()
      expect(host.draws.slice(earlierCanvas).some(({ method }) => method === 'putImageData')).toBe(
        true,
      )
      expect(textDraws('First')).toBe(earlierDraws) // A real held battle render separates the copies.
      now = 1439
      await host.frame()
      expect(textDraws('First')).toBe(earlierDraws)
      now = 1440
      await host.frame()
      expect(textDraws('First')).toBe(earlierDraws + 1)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true }))
      await host.frame()
      expect(state().dialogue).toBe(true)
    } finally {
      host.release('Enter')
    }
  } else {
    now = 1400
    await host.frame()
    now = 1416
    await host.frame()
    expect(textDraws('Second')).toBe(1)
  }
  expect(state().world.inventory).toEqual([{ itemId: 'tonic', count: 2 }])
  expect(health()).toEqual([[80, 30]])
  expect(drawWorld.mock.calls).toHaveLength(worldFrames)
  expect(oldEncounterRunning()).toBe(true)
  if (completion === 'replace') {
    let result: unknown
    const outcome = state()
      .startBattle('encounter')
      .then(
        (value) => {
          result = value
        },
        (error: unknown) => {
          result = error
        },
      )
    try {
      await advance(host, () => result !== undefined || state().renderDebug.inBattle)
      expect(result).toBeUndefined()
      expect(oldEncounterRunning()).toBe(false)
      expect(state().dialogue).toBe(false)
      expect(health()).toEqual([[80, 30]])
      expect(state().world.money).toBe(57)
    } finally {
      if (state().renderDebug.inBattle) session().cancel()
      await outcome
    }
    fixture.assertInputUnchanged()
    return
  }
  await key(host, 'Enter')
  await advance(host, () => !hostileEncounterClaimed())
  expect(state().dialogue).toBe(false)
  expect(health()).toEqual([[90, 35]])
  expect(drawWorld.mock.calls.length).toBeGreaterThan(worldFrames)
  expect(state().entities.find(({ id }) => id === 'chaser')?.hidden).toBe(true)
  fixture.assertInputUnchanged()
})

test.each([
  'early-key',
  'automatic',
] as const)('native encounter settles the actual reward page by %s', async (method) => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const first = encounterScene({ kind: 'hide', ticks: 800 })
  const foe = opponent()
  foe.stats.exp = 1
  const fixture = await bootScenario(host, { first, enemies: [foe], withBattleMusic: true })
  const { BattleSettlementPresentation } = await import(
    './battle/battle-settlement-presentation.js'
  )
  const pageDrawn = vi.spyOn(BattleSettlementPresentation.prototype, 'markPageDrawn')
  await key(host, 'ArrowRight')
  await advance(host, () => state().renderDebug.inBattle)
  // Keep submitting ordinary attack while playing; an input from before the page exists
  // cannot skip it. Stop on the first actual renderer receipt, before any later game tick.
  for (let i = 0; i < 80 && !pageDrawn.mock.calls.length; i++) {
    await key(host, 'Enter')
    await host.settleIO()
  }
  expect(pageDrawn).toHaveBeenCalledOnce()
  expect(state().renderDebug.inBattle).toBe(true)
  if (method === 'early-key') {
    await key(host, 'ArrowLeft', 1)
  } else {
    for (let i = 0; i < 29; i++) await host.frame(100)
    await host.frame(99)
    expect(state().renderDebug.inBattle).toBe(true)
    await host.frame(1)
  }
  await host.settleIO()
  expect(state().renderDebug.inBattle).toBe(false)
  expect(state().renderDebug.menuActive).toBe(false)
  expect(state().world.money).toBe(57)
  fixture.assertInputUnchanged()
})

test('real defeat draws the authored loss dialogue before continuing with zero HP', async () => {
  const host = await installBattleShell()
  // Keep the enemy hit deterministic so this test reaches the losing arm.
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const hero = combatActor()
  if (!hero.battler) throw new Error('missing battler')
  hero.battler.baseStats.hp = 1
  hero.battler.baseStats.attack = 1
  const foe = opponent({ onDefeated: [{ kind: 'giveMoney', delta: 1000 }] })
  foe.stats.health = 999
  foe.stats.attackStrength = 300
  const fixture = await bootScenario(host, {
    actors: [hero],
    enemies: [foe],
    first: sceneWithCommands('a', [
      {
        kind: 'startBattle',
        enemyTeamId: 'encounter',
        auto: true,
        onLose: [
          { kind: 'giveMoney', delta: 3 },
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'narration' },
              slot: 'top',
              rows: [{ text: 'line.one', speed: 0 }],
            },
          },
        ],
      },
      { kind: 'giveMoney', delta: 5 },
    ]),
  })
  await advance(host, () => state().renderDebug.inBattle)
  const expected = structuredClone(state().world)
  const battle = session()
  await advance(host, () => battle.debugPlayers()[0]?.hp === 0)
  expect(state().renderDebug.inBattle).toBe(true)
  expect(state().world.party[0]?.hp).toBe(1)
  expect(state().world.money).toBe(50)
  await advance(host, () => battle.debugReadiness().phase === 'over')
  expect(state().renderDebug.inBattle).toBe(false)
  expect(state().world.party[0]?.hp).toBe(0)
  await advance(host, () => paintedText(host, (text) => text === 'First'))
  expect(state().dialogue).toBe(true)
  expect(state().world.money).toBe(53)
  await key(host, 'Enter')
  await advance(host, () => !state().script.running)
  expectDefined(expected.party[0]).hp = 0
  expected.money += 8
  if (!expected.script) throw new Error('missing script state')
  expected.script.behaviors = {
    scenes: { a: { onEnter: { cursor: { hook: 'main', at: { kind: 'stage', stage: 's0' } } } } },
  }
  expect(state().world).toEqual(expected)
  fixture.assertInputUnchanged()
})

test('thrown inventory is consumed by real battle and reaches the host world after victory', async () => {
  const host = await installBattleShell()
  const dart = medicine('dart')
  dart.throw = {
    target: 'oneEnemy',
    effects: [{ kind: 'currentHpDamage', numerator: 1, denominator: 2, bonus: 20, cap: 500 }],
  }
  const fixture = await bootScenario(host, {
    items: [dart, medicine()],
    inventory: [
      { itemId: 'dart', count: 2 },
      { itemId: 'tonic', count: 3 },
    ],
  })
  const expected = structuredClone(state().world)
  const pending = state().startBattle('encounter')
  const outcome = pending.then(
    (result) => ({ result }),
    (error: unknown) => ({ error }),
  )
  try {
    await advance(host, () => state().renderDebug.inBattle)
    await key(host, 'w')
    await key(host, 'Enter')
    await key(host, 'Enter')
    await finishBattle(host)
    expect(await outcome).toEqual({ result: 'victory' })
    expected.money += 7
    expectDefined(expected.inventory[0]).count = 1
    expectDefined(expected.party[0]).hp = 90
    expectDefined(expected.party[0]).mp = 35
    expect(state().world).toEqual(expected)
    fixture.assertInputUnchanged()
  } finally {
    if (state().renderDebug.inBattle) session().cancel()
    await outcome
  }
})

test('missing enemy team rejects before any active session and leaves menu operable', async () => {
  const host = await installBattleShell()
  const fixture = await bootScenario(host)
  const before = structuredClone(state().world)
  await expect(state().startBattle('missing')).rejects.toThrow('敌队没有有效敌人')
  expect(state().renderDebug.inBattle).toBe(false)
  expect(state().world).toEqual(before)
  await key(host, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  fixture.assertInputUnchanged()
})
