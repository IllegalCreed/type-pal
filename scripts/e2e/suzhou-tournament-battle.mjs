import assert from 'node:assert/strict'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { hasInk } from './story-world-frames.mjs'
import {
  battleEvents,
  bindBattleSounds,
  partyStats,
  stock,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import { tournamentRounds } from './suzhou-tournament-rounds.mjs'

function entry(ctx, of, one, stats, game) {
  for (const kind of ['scene-route-trigger', 'trigger']) {
    const t = one(kind)
    assert.deepEqual([t.scene, t.owner, t.position], ['s032', 'e550', [86, 11, 0]])
    if (game) assert.equal(t.ip, 7703)
  }
  const ops = of('script-op').filter((c) => (game ? c.ip === 8023 : c.op === 'startBattle'))
  assert.equal(ops.length, 1)
  const prepared = one('prepared'),
    menu = one('command-menu-drawn')
  const source = verifyEntryBands(of, one, menu)
  const last = ctx.rows.findLast((f) => f.atMs < source.atMs && !f.effects.battle)
  assert(
    last?.lit && !hasInk(last) && last.atMs > ctx.r.pages[34].atMs,
    'uncleared tournament field',
  )
  assert(ops[0].order < prepared.order && prepared.order < menu.order)
  assert.deepEqual(
    [prepared.auto, prepared.boss, prepared.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp])],
    [false, true, [['li-xiaoyao', stats[1], stats[2]]]],
  )
  if (game) {
    assert.deepEqual(
      [
        ops[0].operands,
        one('battle-caller').enemyTeamId,
        prepared.field,
        prepared.music,
        prepared.slots,
        prepared.resume,
      ],
      [[24, 41075, 0], 24, 52, 14, [{ id: 'enemy-483', hp: 450 }], { lost: 41075, won: 8024 }],
    )
  } else {
    assert.deepEqual(
      [ops[0].path, prepared.team, one('field').fieldId, prepared.music],
      [['initial', 248], 'team-24', 52, 'music.pal.014'],
    )
    assert.deepEqual(
      [prepared.players[0].defense, prepared.players[0].magicStrength],
      [stats[5] + 12, stats[4]],
    )
    verifyEntryClear(
      ctx.story.causes,
      source,
      ops[0].path,
      [['top', 'retained', ['dlg.2827'], 'portrait.pal.021']],
      ['initial', 246],
      { path: ['initial', 247], ms: 100 },
    )
  }
}

function reward(ctx, one, initial, before, game) {
  const summary = one('victory-summary-drawn'),
    won = one('battle-finished')
  const { save, r } = ctx
  assert(summary.order < won.order)
  assert.deepEqual(
    [summary.exp, summary.cash, won.cash, won.result],
    [200, 0, 2196, game ? 'won' : 'victory'],
  )
  assert.deepEqual(
    r.settlement.map((t) => [t.index, t.kind]),
    [
      [0, 'exp-cash'],
      [1, 'level-up'],
      [2, game ? 'hidden-exp-up' : 'hidden-up'],
      [3, game ? 'hidden-exp-up' : 'hidden-up'],
    ],
  )
  const after = partyStats(save, ['li-xiaoyao'])
  const gain = after[0].map((n, i) => n - before[0][i])
  assert.deepEqual(gain, [1, 17, 15, 5, 5, 2, 3, 2])
  const [level, maxHP, maxMP] = after[0]
  assert.deepEqual(won.party, [
    { id: 'li-xiaoyao', level, exp: 166, hp: maxHP, mp: maxMP, maxHP, maxMP, weapon: '168' },
  ])
  const prior = stock(initial)
  assert.deepEqual(
    prior.filter((p) => p.itemId === '101'),
    [{ itemId: '101', count: 2 }],
  )
  assert.deepEqual(
    won.inventory,
    prior.filter((p) => p.itemId !== '101'),
  )
  assert.deepEqual(won.inventory, stock(save))
  if (game) {
    const g = save.gs
    assert.deepEqual([won.gameOver, won.continuation, after[1]], [false, 8024, before[1]])
    assert.deepEqual(
      [g.mode, g.wNumScene, g.wNumMusic, g.partyMembers, g.party, g.camera],
      ['explore', 39, 51, [0], { x: 1536, y: 1072, facing: 'up' }, { x: 1376, y: 960 }],
    )
    assert.deepEqual([g.sceneOnEnterIp[35], g.sceneOnEnterIp[39]], [8452, 8483])
    assert.deepEqual(
      [548, 576, 623, 624].map((id) => g.allEventObjects[id].sState),
      [0, 0, 0, 0],
    )
  } else {
    const { script, reserve, audio, ambience } = save.world
    assert.deepEqual(reserve, [initial.world.party[1]])
    assert.deepEqual(save.position, {
      sceneId: 's038',
      pos: { col: 115, row: 19, height: 0 },
      facing: 'up',
    })
    assert.deepEqual([audio.currentMusic, ambience], ['music.pal.051', 'day'])
    for (const scene of ['s034', 's038'])
      assert.deepEqual(script.behaviors.scenes[scene].onEnter.cursor, {
        hook: 'default',
        at: { kind: 'stage', stage: 'legacy-002' },
      })
    const states = script.entityState
    assert.deepEqual(
      [states.s032.e548, states.s034.e576, states.s038.e623, states.s038.e624],
      [0, 0, 0, 0],
    )
  }
  return { gain, initial: before, after, won }
}

function samples(of, actual, game) {
  const effects = of('effect-drawn').map((e) => {
    if (e.x === 230) assert.equal(e.action, 'physical')
    else {
      const sword = e.x === 100
      assert.equal(e.action, null)
      if (game) assert.equal(e.source, sword ? 5 : 6)
      else assert.deepEqual(e.size, sword ? [149, 123] : [218, 50])
    }
    return [e.frame, e.x, e.y]
  })
  // The ten frames beside Li precede his sword spell. They are the
  // caster wind-up, not a strike from Lin.
  const sequence = (x, y, start, count) =>
    Array.from({ length: count }, (_, i) => [start + i, x, y])
  const expected = actual.flatMap(([, kind]) => {
    if (kind === 'lash') return sequence(240, 170, 0, 12)
    if (kind === 'sword') return [...sequence(230, 166, 15, 10), ...sequence(100, 110, 0, 26)]
    return []
  })
  assert.deepEqual(effects, expected, 'skill or casting sprite')
  // Keep the exact rest positions and recoil even during Lin's independent
  // idle animation. The approved six-step item approach belongs to Reforge
  // alone (buildUseItem); both engines must raise the item at the same point.
  const players = [],
    opponents = [],
    heroPath = [],
    linPath = [],
    items = []
  const submitted = of('fighter-drawn')
  const hero = submitted.filter((t) => t.side === 'player')
  for (const [i, t] of hero.entries()) {
    if (t.frame !== 5 || t.x !== 225) continue
    assert.equal(t.y, 163)
    const count = game ? 0 : 6
    const walk = hero.slice(i - count, i)
    assert.deepEqual(
      walk.map((f) => [f.frame, f.x, f.y]),
      Array.from({ length: count }, (_, j) => [
        0,
        240 - Math.ceil((15 * (j + 1)) / 6),
        170 - Math.ceil((7 * (j + 1)) / 6),
      ]),
      'wrong approach to item use',
    )
    assert.deepEqual([hero[i + 1].frame, hero[i + 1].x, hero[i + 1].y], [0, 240, 170])
    const sound = of('sfx-start').filter((e) => e.asset === 28)[items.length]
    assert(Math.abs(sound.atMs - t.atMs) < 60, 'item and sound did not start together')
    items.push(walk)
  }
  assert.equal(items.length, 2, 'two item uses')
  const approaches = new Set(items.flat())

  for (const t of submitted) {
    const player = t.side === 'player'
    assert((player || t.side === 'enemy') && t.slot === 0)
    if (approaches.has(t)) continue
    const path = player ? heroPath : linPath
    const resting = t.frame < (player ? 1 : 4)
    const sample = resting ? `${t.x},${t.y}` : 'action'
    if (path.at(-1) !== sample) path.push(sample)
    if (resting) {
      assert(Number.isInteger(t.frame) && t.frame >= 0)
      assert.deepEqual(t.size, player ? [57, 66] : [76, 63])
      continue
    }
    const list = player ? players : opponents
    list.push([t.frame, t.x, t.y, ...t.size])
  }
  assert.deepEqual([players.length, opponents.length], [66, 122])
  return { effects, players, opponents, heroPath, linPath }
}

function audio(of, events, game, continuous) {
  const music = of('music-start').map((t) => {
    assert.equal(t.context, 'running')
    return t.track
  })
  // The Game load first starts the menu music. The match restarts track 14.
  const tracks = [14, 14, 38, 2, 74, 51]
  // In the continuous run 028 has already started the first track 14.
  assert.deepEqual(music, continuous ? tracks.slice(1) : game ? [4, ...tracks] : tracks)
  const { requests, sounds } = bindBattleSounds(events)
  const start = requests.findIndex((t) => t.asset === 189)
  assert(start > 0)
  const warm = requests.slice(0, start)
  assert(warm.every((t) => [17, 15, 7, 91].includes(t.asset)))
  const cues = requests.slice(start).map((t) => t.asset)
  assert.deepEqual(cues.slice(0, 4), [189, 92, 90, 213])
  assert.deepEqual(cues.slice(-2), [25, 214])
  assert.equal(cues.length, 52)
  assert.deepEqual(
    sounds.filter((t) => t.cue > start).map((t) => t.cue),
    requests.slice(start).map((t) => t.cue),
  )
  return { music, tracks, cues, warm: warm.map((t) => t.asset) }
}

export function tournamentBattle(ctx) {
  const { r, recording, original } = ctx,
    game = r.engine === 'game'
  const { of, one } = battleEvents(recording, r.engine)
  const initial = JSON.parse(original),
    before = partyStats(initial)
  entry(ctx, of, one, before[0], game)
  const { plan, actual } = tournamentRounds(ctx, of, before[0])
  const { gain, ...stats } = reward(ctx, one, initial, before, game)
  const { music, tracks, cues, warm } = audio(of, recording.events, game, r.mode === 'continuous')
  const visuals = samples(of, actual, game)
  return {
    shared: { plan, gain, cues, tracks, ...visuals },
    side: {
      ...stats,
      gain,
      music,
      cues,
      warm,
      actual,
      draws: of('rng').length,
      effects: visuals.effects.length,
    },
  }
}
