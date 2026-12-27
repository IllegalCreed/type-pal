import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { scenarios } from './boss-entrances/scenarios.mjs'

export const goldenToad = scenarios['golden-toad']
export const toadRoster = [
  [500, 2000],
  [465, 3800],
]
export const toadRoles = ['li-xiaoyao', 'lin-yueru']
export const toadFiles = [101, 68].map((n) => `data/extracted/data/battle-sprite/enemy/${n}.rle`)

// L42642–42675 are move selection only. L42828–42831 is a guaranteed
// death script. The same native victory path must run that script once.
export function admitToad(s) {
  const { raw, commands, definitions, enemies } = s
  const { scene, owner, team, disk } = goldenToad
  assert.deepEqual(
    [scene, owner, team, disk.entry, disk.battle],
    ['s103', 'e1908', 36, 21515, 21549],
  )
  assert.deepEqual([commands[21549].opcode, commands[21549].operands], [7, [36, 41075, 0]])
  assert.deepEqual([commands[21550].opcode, commands[21550].operands], [67, [82, 0, 0]])
  assert.deepEqual(raw.teams[36].enemyObjectIndexes, [500, 465, 65535, 65535, 65535])
  assert.deepEqual(s.teams.find((t) => t.id === 'team-36').slots, ['enemy-500', 'enemy-465'])
  const cave = definitions.s103
  assert.deepEqual([cave.battleFieldId, cave.battleMusic], [36, 'music.pal.045'])
  const body = cave.entities.find((e) => e.id === owner).behaviors.trigger['legacy-001'].flow
    .stages[0].body
  const enter = body.at(-2)
  assert.deepEqual(
    [enter.kind, enter.enemyTeamId, enter.boss, body.at(-1)],
    ['startBattle', 'team-36', true, { kind: 'playMusic', asset: 'music.pal.082' }],
  )
  assert.deepEqual(body.at(-3), {
    kind: 'setMultiEntityState',
    state: 2,
    targets: Array.from({ length: 8 }, (_, i) => ({ scene, entity: `e${1910 + i}` })),
  })
  for (const [i, [id, hp]] of toadRoster.entries()) {
    const row = raw.objects.find((t) => t.objectIndex === id)
    const def = raw.enemies.find((t) => t.id === row.enemyId)
    const rf = enemies.find((t) => t.id === `enemy-${id}`)
    const expected = i ? [3800, 0, 720] : [2000, 3400, 760]
    assert.deepEqual(
      [row.enemyId, row.scriptOnTurnStart, row.scriptOnReady, row.scriptOnBattleEnd],
      i ? [68, 0, 0, 42828] : [101, 0, 42642, 0],
    )
    assert.deepEqual([def.health, def.cash, def.exp], expected)
    assert.deepEqual([rf.stats.health, rf.stats.cash, rf.stats.exp], expected)
    assert.deepEqual(
      [hp, def.idleFrames, def.deathSound, rf.yPosOffset],
      [expected[0], 1, i ? 181 : 269, i ? 14 : 0],
    )
    if (!i) {
      assert.equal(rf.onDefeated, undefined)
      assert.deepEqual(Object.keys(rf.ai.hooks), ['ready'])
      for (const state of Object.values(rf.ai.hooks.ready.states))
        assert(state.body.every((a) => a.kind === 'setFallback'))
    } else {
      assert.equal(rf.ai.hooks, undefined)
      assert.deepEqual(
        rf.onDefeated.map((a) => a.kind),
        ['giveItem', 'dialog'],
      )
      assert.deepEqual(
        [rf.onDefeated[0].itemId, rf.onDefeated[1].cue.rows],
        ['152', [{ text: 'dlg.13349' }]],
      )
    }
  }
  for (const op of commands.slice(42642, 42676)) assert(op.op === 'end' || op.opcode === 103)
  assert.equal(commands[42675].resetTo, 42642)
  assert.deepEqual(
    commands.slice(42828, 42832).map((q) => q.op),
    ['giveItem', 'setDialogStyleNarration', 'showDialog', 'end'],
  )
  assert.deepEqual([commands[42828].itemId, commands[42830].messageIndex], [152, 13349])
  assert.equal(s.groups.length, 7)
}
export async function toadSource(spec) {
  const source = await passageSource(
    ['s103'],
    [{ scene: 's103', first: 21515, last: 21548, initialSlot: 'top' }],
  )
  admitToad(source)
  return { ...source, spec }
}

function installToad(game, party, roster) {
  const observation = globalThis.__defeat
  const current = () => (game ? globalThis.__tpgs.battleState : globalThis.__rfBattle?.state)
  const slots = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const hp = (e) => (game ? e.e.health : e.hp)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  let request
  function eligible(state) {
    if (
      !state ||
      state !== current() ||
      state.phase !== 'selectAction' ||
      state.turn !== (game ? 0 : 1) ||
      state.pendingActions.size
    )
      return false
    const events = observation.trace().events
    const one = (kind) => {
      const all = events.filter((e) => e.kind === kind)
      return all.length === 1 ? all[0] : null
    }
    const contact = one('trigger'),
      prepared = one('prepared')
    if (
      !contact ||
      !prepared ||
      one('command-menu-drawn')?.turn !== 1 ||
      prepared.boss !== true ||
      prepared.auto !== false
    )
      return false
    if (!same([contact.scene, contact.owner, contact.position], ['s103', 'e1908', [85, 28, 0]]))
      return false
    if (
      !same(
        prepared.players.map((p) => p.id ?? p.roleId),
        party,
      )
    )
      return false
    if (
      events.some((e) =>
        ['command', 'action', 'battle-finished', 'defeated-script-start'].includes(e.kind),
      )
    )
      return false
    const foes = slots(state)
    if (
      !same(
        foes.map((e) => [game ? e.objectId : Number(e.def.id.slice(6)), hp(e)]),
        roster,
      )
    )
      return false
    if (game) {
      const gs = globalThis.__tpgs,
        caller = one('battle-caller')
      return (
        contact.ip === 21515 &&
        caller?.enemyTeamId === 36 &&
        caller.battleFieldId === 36 &&
        caller.isBoss === true &&
        prepared.music === 45 &&
        gs.wNumScene === 104 &&
        gs.mode === 'battle' &&
        gs.postBattleResume?.wonIp === 21550 &&
        state.selectionStartedForTurn === 0 &&
        state.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !state.battleAnim &&
        !state.battleFade &&
        !state.battleDialogQueue?.length &&
        same(
          foes.map((e) => [e.scriptOnReady, e.scriptOnTurnStart, e.scriptOnBattleEnd]),
          [
            [42642, 0, 0],
            [0, 0, 42828],
          ],
        )
      )
    }
    const host = globalThis.__rfBattle
    return (
      one('field')?.fieldId === 36 &&
      prepared.team === 'team-36' &&
      prepared.music === 'music.pal.045' &&
      host.selectionStartedForTurn === 1 &&
      !host.opts.encounterChoreo?.length &&
      !state.lastAction &&
      !state.enemyFled &&
      foes.every((e) => !e.rewardCounted && e.def.id === e.scriptOwnerDef?.id) &&
      !foes[0].scriptOwnerDef.onDefeated?.length &&
      foes[1].scriptOwnerDef.onDefeated?.[0].itemId === '152'
    )
  }
  globalThis.__innVictory = Object.freeze({
    request() {
      const state = current()
      if (request || !eligible(state)) return false
      request = { state, requestedAtMs: performance.now() }
      observation.event('story-victory-requested', {
        team: 36,
        turn: 1,
        requestedAtMs: request.requestedAtMs,
      })
      return true
    },
    apply(state, resolve) {
      if (!request || request.state !== state || request.receipt || !eligible(state)) return false
      const actors = slots(state),
        beforeHp = actors.map(hp)
      for (const e of actors) {
        if (game) e.e.health = 0
        else e.hp = 0
      }
      if (game) {
        state.uiState = 'hidden'
        state.selectingPlayerIdx = undefined
      }
      resolve()
      request.receipt = {
        team: 36,
        turn: 1,
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        beforeHp,
        afterHp: actors.map(hp),
      }
      observation.event('story-victory-applied', request.receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}
export const toadObserver = (engine) =>
  `(${installToad})(${engine === 'game'},${JSON.stringify(toadRoles)},${JSON.stringify(toadRoster)})`

function progress(game) {
  const { ended, outcome, overflow } = globalThis.__defeat.read()
  const events = globalThis.__defeat.trace().events
  const host = game ? globalThis.__tpgs.battleState : globalThis.__rfBattle
  const s = game ? host : host?.state
  const settlement = game ? s?.settlement : host?.settlementPresentation
  const screen = game ? settlement?.screens[settlement.index] : settlement?.currentScreen
  const visible =
    screen &&
    (game ? settlement.shownMs >= 240 : settlement.pageDrawn && settlement.elapsedMs >= 240)
  return {
    ended,
    outcome,
    overflow,
    prepared: events.filter((e) => e.kind === 'prepared').length,
    menu: s?.phase === 'selectAction' && events.some((e) => e.kind === 'command-menu-drawn'),
    note: events.some((e) => e.kind === 'defeated-note-drawn'),
    released: events.some((e) => e.kind === 'defeated-script-end'),
    settlement: visible
      ? {
          index: game ? settlement.index : settlement.screenIndex,
          screen,
          kind: screen.kind,
          atMs: performance.now(),
        }
      : null,
  }
}
export async function winToad({ page, engine, press, until, health }) {
  const game = engine === 'game'
  const read = async () => {
    health()
    const sample = await page.evaluate(progress, game)
    assert.deepEqual([sample.overflow, sample.prepared], [false, 1])
    return sample
  }
  await until(read, (q) => q.menu, 'team-36 first command menu', 30000)
  const requests = await page.evaluate(() => [
    window.__innVictory.request(),
    window.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false])
  const settlement = []
  await until(
    async () => {
      const sample = await read()
      const displayed = sample.settlement
      if (displayed?.index === settlement.length) {
        settlement.push(displayed)
        await press(game ? 'Space' : 'Enter', 'confirm drawn boss settlement')
      }
      return sample
    },
    (v) => v.ended && v.outcome === (game ? 'won' : 'victory') && v.note && v.released,
    'team-36 native victory and L42828 death script',
    35000,
  )
  const receipt = await page.evaluate(() => window.__innVictory.receipt())
  assert.deepEqual(
    [receipt.beforeHp, receipt.afterHp],
    [
      [2000, 3800],
      [0, 0],
    ],
  )
  assert.equal(settlement[0]?.kind, 'exp-cash')
  return {
    team: 'team-36',
    field: 36,
    victory: { mode: 'quick-victory', requests, ...receipt },
    result: 'victory',
    settlement,
  }
}
