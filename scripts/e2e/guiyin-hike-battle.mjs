import assert from 'node:assert/strict'
import { admitHike, hikeRetirements } from './guiyin-hike-admission.mjs'
import { mountainAudio } from './mountain-audio.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveGains, heroes } from './suzhou-cave-gains.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'

const trio = [
  [0, 180, 180, 57, 66],
  [1, 234, 170, 56, 63],
  [6, 270, 146, 61, 61],
]
const pair = [
  [0, 200, 176, 57, 66],
  [6, 256, 152, 61, 61],
]
function lineup(start, save, { roles, gameParty, mountain }, fragment) {
  const reverse = fragment === '118'
  const duo = reverse || mountain || ['063', '064', '065'].includes(fragment)
  assert.deepEqual(gameParty, reverse ? [2, 0] : duo ? [0, 2] : [0, 1, 2])
  assert.deepEqual(
    roles,
    reverse
      ? ['lin-yueru', 'li-xiaoyao']
      : duo
        ? ['li-xiaoyao', 'lin-yueru']
        : ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  )
  for (const { gs, world } of [start, save]) {
    if (gs) assert.deepEqual(gs.partyMembers, gameParty)
    else
      assert.deepEqual(
        world.party.map((p) => p.id),
        roles,
      )
  }
  if (reverse)
    return [
      [6, 200, 176, 61, 61],
      [0, 256, 152, 57, 66],
    ]
  return duo ? pair : trio
}
const travel = new Set([
  'scene-route-trigger',
  'move',
  'cave-contact',
  'cave-audio-gesture',
  'music-start',
  'music-stop',
  'scene-hook',
])

function noBattle(ctx, start, { roles, gameParty }, ambient) {
  const { recording, save, story, fresh } = ctx
  assert.deepEqual(
    recording.events
      .filter(
        (e) =>
          !travel.has(e.kind) &&
          !(['sfx-request', 'sfx-start', 'sfx-duplicate'].includes(e.kind) && ambient.has(e.cue)),
      )
      .map((e) => e.kind),
    [],
  )
  const team = heroes(start, roles, gameParty)
  assert.deepEqual(heroes(save, roles, gameParty), team)
  assert.deepEqual(stock(save), stock(start))
  const cash = start.gs ? start.gs.dwCash : start.world.money
  assert.deepEqual([story.final.money, save.gs ? save.gs.dwCash : save.world.money], [cash, cash])
  if (fresh) assert.equal(fresh.final.money, cash)
  return {
    party: roles,
    cash,
    experience: team.map(({ id, level, exp }) => [id, level, exp]),
    learned: [],
    notes: [],
  }
}

function continuation(source, events, encounter, finished, restore) {
  const [, , ip] = source.plan.fights.encounters.find(([, id]) => `e${id}` === encounter.id)
  const ops = events.filter((e) => e.kind === 'script-op' && e.order > finished.order).slice(0, 4)
  assert.deepEqual(
    ops.map((e) => [e.scene, e.ip, e.op, e.opcode, e.operands]),
    [ip + 1, 41127, 41128, 41129].map((n) => {
      const { op, opcode, operands } = source.commands[n]
      return [encounter.scene, n, op, opcode, operands]
    }),
  )
  assert(ops[2].order < restore.order && restore.order < ops[3].order)
  const prepared = events.find((e) => e.kind === 'prepared')
  assert.deepEqual(
    [prepared.resume, finished.continuation, finished.gameOver],
    [{ lost: 41075, won: ip + 1 }, ip + 1, false],
  )
}

function score(ctx, source, fights) {
  const { tracks, contacts, gates } = source.plan
  const { r, recording } = ctx,
    game = r.engine === 'game'
  const of = (kind) => recording.events.filter((e) => e.kind === kind)
  assert.deepEqual(
    of('cave-audio-gesture').map((x) => x.trusted),
    game || r.mode === 'continuous' ? [] : [true],
  )
  const songs = recording.events.filter((e) => e.kind.startsWith('music-'))
  const prefix = restoreMusicEvents(r, tracks[0])
  const expected = [],
    windows = []
  const index = () => prefix.length + expected.length
  const calls = of('scene-route-trigger')
  for (const [i, leg] of contacts.entries()) {
    for (const [n] of leg) {
      const id = `e${n}`,
        at = index()
      expected.push(-tracks[i], fights.fightTrack, 3, tracks[i])
      const first = songs[at],
        _last = songs[at + 3]
      const contact = calls.find((e) => e.owner === id)
      assert(contact.order < first.order && contact.atMs <= first.atMs)
      windows.push(songs.slice(at, at + 4))
    }
    const next = tracks[i + 1]
    if (next !== undefined && next !== tracks[i]) {
      const [gate] = gates[i]
      const touch = calls.find((e) => e.owner === `e${gate}`)
      const change = songs[index()]
      assert(touch.order < change.order && touch.atMs <= change.atMs)
      const following = calls.find((e) => e.order > touch.order)
      if (following) assert(change.order < following.order)
      expected.push(next)
    }
  }
  assert.deepEqual(
    songs.map((e) => [e.kind, e.track, e.context]),
    [...prefix, ...expected.map((x) => [x < 0 ? 'music-stop' : 'music-start', Math.abs(x)])].map(
      (c) => [...c, 'running'],
    ),
  )
  return { music: [tracks[0], ...expected], windows }
}

function timedBattles(ctx, source, windows, roles, ambient) {
  const { recording, rows, reloaded, steps, r } = ctx
  const entries = rows.flatMap((q, i) =>
    q.effects.battle && !rows[i - 1]?.effects.battle ? [i] : [],
  )
  const game = r.engine === 'game'
  assert.equal(entries.length, steps.battles.length)
  assert.equal(windows.length, entries.length)
  assert(!reloaded?.some((q) => q.effects.battle))
  const of = (kind) => recording.events.filter((e) => e.kind === kind)
  for (const kind of [
    'prepared',
    'entry-source',
    'entry-complete',
    'cave-command-menu',
    'command-menu-drawn',
    'cave-victory-request',
    'cave-victory-applied',
    'victory-summary-drawn',
    'battle-finished',
    'party-battle-sprites',
    game ? 'battle-caller' : 'field',
  ])
    assert.equal(of(kind).length, entries.length, kind)
  assert.equal(of('cave-settlement').length, steps.presses.length)
  const starts = of('trigger')
  if (starts.length)
    assert(
      !recording.events.some(
        (e) =>
          e.order < starts[0].order &&
          !(e.kind.startsWith('sfx-') && ambient.has(e.cue)) &&
          ['fighter-drawn', 'boss-frame', 'entry-band', 'sfx-start', 'sfx-request'].includes(
            e.kind,
          ),
      ),
    )
  let team = roles
  return entries.map((i, k) => {
    const fight = steps.battles[k]
    const events = recording.events.filter(
      (e) => e.order >= starts[k].order && e.order < (starts[k + 1]?.order ?? Infinity),
    )
    const one = (kind) => events.find((e) => e.kind === kind)
    const menu = one('cave-command-menu'),
      applied = one('cave-victory-applied'),
      finished = one('battle-finished')
    const [off, battle, win, back] = windows[k]
    const firstOut = rows.findIndex((q, j) => j > i && !q.effects.battle)
    assert(firstOut > i)
    const firstLight = rows
      .slice(firstOut, entries[k + 1])
      .find((q) => q.lit && !q.black && q.world?.scene === fight.scene)
    assert(firstLight, `${fight.id} missing field`)
    assert(
      rows[i - 2].atMs < off.atMs &&
        off.atMs <= rows[i].atMs &&
        off.atMs < battle.atMs &&
        battle.atMs <= menu.atMs,
      `${fight.id} entry music`,
    )
    assert(applied.order < win.order && win.order < finished.order && finished.order < back.order)
    assert(
      applied.atMs <= win.atMs &&
        win.atMs <= finished.atMs &&
        finished.atMs <= back.atMs &&
        back.atMs <= firstLight.atMs,
      `${fight.id} victory music`,
    )
    assert(rows[i].atMs <= menu.atMs && one('cave-victory-request').atMs < rows[firstOut].atMs)
    for (const e of events.filter((e) => ['sfx-start', 'sfx-request'].includes(e.kind))) {
      // This window runs to the next trigger, including the intervening
      // field walk. Only independently bound world cues may sound there.
      if (ambient.has(e.cue)) assert(e.order > finished.order, 'field sound during battle')
      else
        assert(
          applied.order < e.order && e.order < finished.order,
          'battle sound outside settlement',
        )
    }
    if (game) continuation(source, events, fight, finished, back)
    assert.deepEqual(
      one('prepared').players.map((q) => [q.id ?? q.roleId, q.hp, q.mp]),
      team.map((q) => [q.id, q.hp, q.mp]),
    )
    team = finished.party.map((p) =>
      game
        ? p
        : {
            ...p,
            hp: p.hp + Math.floor((p.maxHP - p.hp) / 2),
            mp: p.mp + Math.floor((p.maxMP - p.mp) / 2),
          },
    )
    return {
      id: fight.id,
      entry: rows[i].id,
      field: firstLight.id,
      music: windows[k].map((e) => e.atMs),
    }
  })
}

export function verifyHikeBattles(ctx, source, { fights }) {
  const { recording, r } = ctx
  const start = JSON.parse(ctx.original)
  assert.equal(recording.seed, 4)
  assert.deepEqual([r.battlePlan, r.battlePages, r.pages, r.settlement], [[], [], [], []])
  admitHike(source, start, ctx.save, fights)
  const allies = lineup(start, ctx.save, fights, source.spec.fragment)
  const { ambient, emitted } = mountainAudio(ctx, source)
  const result = verifyCaveBattles(ctx, source, {
    ...fights,
    music: fights.fightTrack,
    allies,
    ambient,
  })
  const gains = r.encounters.length
    ? caveGains(start, ctx, source, fights)
    : noBattle(ctx, start, fights, ambient)
  assert.deepEqual(
    result.encounters.flatMap((e) => e.notes.map((body) => [e.scene, body])),
    gains.notes.map((e) => [e.scene, e.body]),
  )
  const { music, windows } = score(ctx, source, fights)
  const clocks = timedBattles(
    ctx,
    source,
    windows,
    heroes(start, fights.roles, fights.gameParty),
    ambient,
  )
  const retirements = hikeRetirements(ctx, start, fights)
  return { ...result, gains, music, clocks, retirements, emitted }
}
