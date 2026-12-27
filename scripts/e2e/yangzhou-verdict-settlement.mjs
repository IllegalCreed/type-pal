import assert from 'node:assert/strict'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { verifyFighters } from './suzhou-cave-battle.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'
import { snapshot } from './suzhou-guardian-rewards.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { lastThieves as ji, wellFights } from './yangzhou-verdict-battle.mjs'

const balance = (s) => s.gs?.dwCash ?? s.world.money
const lin = 'lin-yueru'
const pair = [...wellFights.roles, lin]
const order = (...rows) =>
  rows.forEach((q, i) => {
    assert(q && (!i || q.order > rows[i - 1].order), `battle order ${i}`)
  })

// A single returning companion was absent throughout the five victories.
// Read her actual reserve instance, never the template's starting figures.
function linBefore(start) {
  if (start.gs) {
    assert.deepEqual(start.gs.partyMembers, [0])
    return heroes({ gs: { ...start.gs, partyMembers: [2] } }, [lin], [2])[0]
  }
  const { world } = start
  assert.deepEqual(
    world.party.map((p) => p.id),
    wellFights.roles,
  )
  const reserve = world.reserve.filter((p) => p.id === lin)
  assert.equal(reserve.length, 1)
  return heroes({ world: { ...world, party: reserve } }, [lin], [2])[0]
}

export function verdictGains(ctx, source, start) {
  const { r, recording, save, story, fresh } = ctx
  const game = r.engine === 'game',
    { roles, gameParty, encounters } = wellFights
  const [li] = heroes(start, roles, gameParty),
    companion = linBefore(start)
  const program = teach(source, li.id, 0, gameParty),
    learned = [],
    growth = []
  const inventory = stock(start)
  let money = balance(start)
  const sequence = recording.events.filter((q) =>
    [
      'prepared',
      'rng',
      'battle-finished',
      'drop-sample',
      'defeated-script-start',
      'defeated-script-end',
    ].includes(q.kind),
  )
  let cursor = 0
  function take(kind) {
    const q = sequence[cursor++]
    assert.equal(q?.kind, kind, `unexpected settlement event ${cursor}`)
    return q
  }
  assert.equal(recording.seed, 4)
  const rewards = [...encounters.map((q) => q.slice(5)), [ji.cash, ji.exp]]
  for (const [i, [cash, exp]] of rewards.entries()) {
    const isBoss = i === encounters.length
    const prep = take('prepared')
    assert.deepEqual(
      prep.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
      [[li.id, li.hp, li.mp]],
    )
    if (!isBoss) assert.equal(r.encounters[i].cash, money)
    money += cash
    const stream = createSeedableRng(recording.seed)
    function next() {
      const x = stream.next()
      assert.equal(take('rng').value, x)
      return x
    }
    const page = game
      ? { kind: 'exp-cash', cashGained: cash, expGained: exp, isBoss }
      : { kind: 'exp-cash', cash, exp }
    const expected = [
      page,
      ...applyExp(li, 0, program, exp, source, next, game, learned, gameParty),
    ]
    const actual = isBoss ? r.settlement : r.encounters[i].screens
    assert.deepEqual(
      actual.map((q) => q.screen),
      expected,
    )
    function recover() {
      li.hp += Math.floor((li.maxHP - li.hp) / 2)
      li.mp += Math.floor((li.maxMP - li.mp) / 2)
    }
    if (game) recover()
    const won = take('battle-finished')
    assert.deepEqual(
      [won.result, won.cash, won.inventory, won.party],
      [game ? 'won' : 'victory', money, inventory, [snapshot(li)]],
    )
    if (!game) recover()
    growth.push([li.level, li.exp, cash, exp, money])
  }
  assert.equal(cursor, sequence.length)
  assert.equal(money - balance(start), 4340)
  assert.deepEqual(
    [r.before.money, r.after.money, balance(save), story.final.money],
    [balance(start), money, money, money],
  )
  if (fresh) assert.equal(fresh.final.money, money)
  assert.deepEqual([r.before.party, r.after.party, stock(save)], [roles, pair, inventory])
  assert.deepEqual(heroes(save, pair, [0, 2]), [li, companion])
  if (game) assert.deepEqual(save.gs.partyMembers, [0, 2])
  else {
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      pair,
    )
    assert.deepEqual(
      save.world.reserve,
      start.world.reserve.filter((p) => p.id !== lin),
    )
  }
  return { party: pair, learned, growth, money, heroes: [li, companion] }
}

export function verdictBoss(ctx, source, last) {
  const { r, steps, recording, rows } = ctx,
    game = r.engine === 'game'
  const events = recording.events.filter((e) => e.order >= last.order)
  const of = (k) => events.filter((e) => e.kind === k)
  function one(kind) {
    const list = of(kind)
    assert.equal(list.length, 1, `team-30 ${kind}`)
    return list[0]
  }
  const trigger = one('trigger'),
    menu = one('command-menu-drawn'),
    prepared = one('prepared')
  const request = one('story-victory-requested'),
    applied = one('story-victory-applied')
  const summary = one('victory-summary-drawn'),
    finished = one('battle-finished')
  const freeze = verifyEntryBands(of, one, menu)
  const call = of('script-op').filter((q) => (game ? q.opcode === 7 : q.op === 'startBattle'))
  assert.equal(call.length, 1)
  const after = of('script-op').find((e) => e.order > finished.order)
  order(
    trigger,
    ...(game ? [freeze, call[0]] : [call[0], freeze]),
    prepared,
    one('entry-complete'),
    menu,
    request,
    applied,
    summary,
    finished,
    after,
  )
  assert.deepEqual(
    [trigger.scene, trigger.owner, trigger.position],
    [ji.scene, ji.owner, ji.position],
  )
  assert.deepEqual(
    [prepared.boss, prepared.auto, asset(prepared.music), menu.turn],
    [true, false, 40, 1],
  )
  assert.deepEqual(one('party-battle-sprites').sprites, [game ? 0 : 'player-fighter-0'])
  const ids = ji.roster.map(([id]) => `enemy-${id}`),
    hp = ji.roster.map((q) => q[1])
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [
        call[0].ip,
        caller.enemyTeamId,
        caller.isBoss,
        caller.battleFieldId,
        prepared.field,
        prepared.resume,
      ],
      [14691, 30, true, 57, 57, { lost: 41075, won: 14692 }],
    )
    assert.deepEqual(
      prepared.slots,
      ids.map((id, i) => ({ id, hp: hp[i] })),
    )
    assert.deepEqual([finished.continuation, finished.gameOver, after.ip], [14692, false, 14692])
  } else {
    const result = of('script-result').filter(
      (q) => q.path[0] === 'initial' && q.path[1] === source.bossIndex,
    )
    assert.equal(result.length, 1)
    order(finished, result[0], after)
    assert.deepEqual(
      [
        call[0].path,
        prepared.team,
        one('field').fieldId,
        finished.slots,
        result[0].arm,
        after.path,
      ],
      [
        ['initial', source.bossIndex],
        'team-30',
        57,
        ids,
        'none',
        ['initial', source.bossIndex + 1],
      ],
    )
  }
  for (const kind of [
    'command',
    'action',
    'effect-drawn',
    'ordinary-game-over-drawn',
    'load-last-save',
    'defeated-script-start',
    'cave-victory-request',
    'reward-note-drawn',
    'defeated-note-drawn',
  ])
    assert.equal(of(kind).length, 0, kind)
  const { requestedAtMs, appliedAtMs } = applied
  assert.deepEqual(
    [
      request.team,
      request.turn,
      request.requestedAtMs,
      applied.turn,
      applied.beforeHp,
      applied.afterHp,
    ],
    [30, 1, requestedAtMs, 1, hp, [0, 0, 0]],
  )
  assert(menu.atMs <= requestedAtMs && requestedAtMs <= appliedAtMs && appliedAtMs <= applied.atMs)
  assert.deepEqual(
    [r.battle.team, r.battle.field, r.battle.result, r.battle.victory],
    [
      'team-30',
      57,
      'victory',
      {
        mode: 'quick-victory',
        requests: [true, false],
        requestedAtMs,
        appliedAtMs,
        turn: 1,
        beforeHp: hp,
        afterHp: [0, 0, 0],
      },
    ],
  )
  assert.deepEqual([summary.exp, summary.cash], [ji.exp, ji.cash])
  const defs = ids.map((id) => source.enemies.find((q) => q.id === id))
  const fighters = verifyFighters(
    of('fighter-drawn'),
    game,
    { ...ji, id: ji.owner },
    defs,
    source.positions.layouts,
    menu,
    applied,
    summary,
    { allies: [[0, 240, 170, 57, 66]] },
  )
  const confirmations = presses(r, steps.delivered, 'confirm drawn team-30 settlement')
  assert.deepEqual(r.settlement, r.battle.settlement)
  assert.equal(confirmations.length, r.settlement.length)
  const witnesses = confirmations.map((button, index) => {
    const q = r.settlement[index]
    assert.deepEqual([q.index, q.kind], [index, q.screen.kind])
    assert(
      summary.atMs <= q.atMs &&
        q.atMs < button.atMs &&
        button.atMs < (r.settlement[index + 1] ?? finished).atMs,
    )
    const paint = rows.findLast((p) => p.atMs <= button.atMs && p.effects.battle)
    assert(paint && !paint.black && paint.atMs >= q.atMs)
    return { id: `ji-reward-${index}`, frame: paint.id }
  })
  return {
    witnesses,
    fighters,
    menu: menu.atMs,
    finish: finished.atMs,
    resume: after.atMs,
    summary: {
      team: 30,
      field: 57,
      roster: ji.roster,
      reward: [ji.cash, ji.exp],
      screens: r.settlement.map((q) => q.kind),
    },
  }
}

export function verdictScore(ctx, boss) {
  const { r, recording, fresh } = ctx
  const { events } = recording
  const of = (kind) => events.filter((q) => q.kind === kind)
  const { requests, sounds } = bindBattleSounds(events)
  const tail = [201, 26, 264, 26, 213]
  assert.deepEqual(
    requests.map((q) => q.asset),
    [...Array(8).fill(26), ...tail],
  )
  assert.deepEqual(
    sounds.map((q) => q.asset),
    [...Array(4).fill(26), ...tail],
  )
  assert.deepEqual(
    of('cave-audio-gesture').map((q) => q.trusted),
    r.engine === 'game' || !fresh ? [] : [true],
  )
  const tracks = events.filter((q) => q.kind.startsWith('music-'))
  const restore = restoreMusicEvents(r, 81)
  const score = [...Array(4).fill([-81, wellFights.fightTrack, 3, 81]).flat(), -81, 40, 2, 81, 31]
  assert.deepEqual(
    tracks.map((q) => [q.kind, q.track, q.context]),
    [...restore, ...score.map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n)])].map(
      (parts) => [...parts, 'running'],
    ),
  )
  for (let i = 0; i < 5; i++) {
    const [off, on, win, back] = tracks.slice(restore.length + 4 * i)
    const receipt = i < 4 ? of('cave-victory-applied')[i] : of('story-victory-applied')[0]
    order(
      of('trigger')[i],
      off,
      on,
      of('command-menu-drawn')[i],
      receipt,
      win,
      of('battle-finished')[i],
      back,
    )
  }
  assert(sounds.at(-5).atMs < boss.menu && sounds.at(-1).atMs >= boss.finish)
  return { score, cues: sounds.map((q) => [q.cue, q.asset, q.frames]) }
}
