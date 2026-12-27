import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import { battleEvents, bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes, wornStats } from './suzhou-cave-gains.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { drawSpell } from './suzhou-guardian-effects.mjs'
import { confirmRewardPages, snapshot } from './suzhou-guardian-rewards.mjs'
import { thiefRewards, thiefRounds, thiefSource } from './yangzhou-thief-oracle.mjs'

const defend = 'select the planned action through the native menu'
const talk = 'confirm a fully presented battle page'
const settle = 'confirm an actually drawn settlement page'
const vitals = (team) => team.map(({ id, hp, mp }) => [id ?? null, hp, mp])
const ordered = (...events) => {
  for (const [i, q] of events.entries())
    assert(q && (!i || q.order > events[i - 1].order), `thief event order ${i}`)
}

function opening({ spec, index }, source, game, of, one, team) {
  const trigger = one('trigger'),
    menu = one('command-menu-drawn'),
    prep = one('prepared')
  const entry = verifyEntryBands(of, one, menu)
  const script = of('script-op').filter((q) => (game ? q.opcode === 7 : q.op === 'startBattle'))
  assert.equal(script.length, 1)
  const call = script[0]
  // Game snapshots the indexed world before the launch op is recorded.
  // Reforge captures the outgoing canvas inside the battle entry callback.
  ordered(trigger, ...(game ? [entry, call] : [call, entry]), prep, one('entry-complete'), menu)
  assert.deepEqual(
    [trigger.scene, trigger.owner, trigger.position],
    [spec.scene, spec.owner, spec.point],
  )
  assert.deepEqual(
    [prep.boss, prep.auto, asset(prep.music), menu.turn],
    [true, false, spec.music, 1],
  )
  assert.deepEqual(
    prep.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
    vitals(team),
  )
  const sprites = spec.party.map((id) => (id === 'lin-yueru' ? 6 : 0))
  assert.deepEqual(
    one('party-battle-sprites').sprites,
    game ? sprites : sprites.map((n) => `player-fighter-${n}`),
  )
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [trigger.ip, call.ip, call.operands],
      [spec.trigger, spec.call, [29, spec.loss, 0]],
    )
    assert.deepEqual(
      [caller.enemyTeamId, caller.isBoss, caller.battleFieldId, prep.field],
      [29, true, spec.field, spec.field],
    )
    assert.deepEqual(prep.resume, { lost: spec.loss, won: spec.call + 1 })
    assert.deepEqual(prep.slots, [{ id: 'enemy-478', hp: 1250 }])
  } else {
    assert.deepEqual(
      [call.path, prep.team, one('field').fieldId],
      [['initial', index], 'team-29', spec.field],
    )
    for (const [i, p] of team.entries()) {
      const stats = wornStats(p, source.items)
      assert.deepEqual(
        [prep.players[i].speed, prep.players[i].defense],
        [stats.speed, stats.defense],
      )
    }
  }
  return { entry, menu, prep, trigger, call }
}

function speech(ctx, source, oracle, of, one, menu, game) {
  const { r, steps, rows, issue } = ctx
  const { groups } = oracle
  const keys = presses(r, steps.delivered, talk)
  assert.deepEqual([keys.length, r.battlePages.length], [1, 1])
  const at = keys[0].atMs
  const fight = rows.filter((q) => q.effects.battle)
  assert.deepEqual(compact(rows.map((q) => q.effects.battle)), [false, true, false])
  const before = rows.findLast((q) => q.id < fight[0].id)
  const after = rows.find((q) => q.id > fight.at(-1).id)
  assert(before && after && !hasInk(after) && !hasInk(fight[0]))
  // L13781 and L13837 select the field without an OP5 redraw. The
  // reference takes the final confirmed world picture into band zero.
  // Reforge deliberately clears and paints before freezing the field.
  const call = of('script-op').find((q) => (game ? q.opcode === 7 : q.op === 'startBattle'))
  assert(one('entry-source').atMs <= fight[0].atMs)
  if (game) {
    const last = r.pages.findLast((q) => q.atMs < call.atMs)
    assert(last && before.id >= last.sampledFrame && hasInk(before))
    assert.deepEqual(before.slots, rows.find((q) => q.id === last.sampledFrame).slots)
    // Wait-for-key cycles the palette of the down-arrow. Check the
    // resolved position and every 5x5 sample outside that icon too.
    const arrows = before.marks.filter((m) => m[0] === 'cursor')
    assert.equal(arrows.length, 1)
    const [, icon, x, y] = arrows[0]
    assert.equal(icon, 0)
    for (const [i, luma] of before.image.luma.entries()) {
      const target = fight[0].image.luma[i]
      if (luma === target) continue
      const u = (i % 64) * 5 + 2,
        v = Math.floor(i / 64) * 5 + 2
      assert(
        [x + 7, x + 12].includes(u) && v === y + 11 && target === 168,
        'entry changed outside the returning cursor palette',
      )
    }
  } else {
    const clear = of('script-op').findLast((q) => q.op === 'clearDialog' && q.order < call.order)
    assert(clear && clear.atMs <= before.atMs && !hasInk(before) && before.painted)
    assert.equal(before.pixels, fight[0].pixels)
  }
  const first = bindBattleMenu(menu, fight).frame
  assert(!hasInk(first) && !first.black)
  const window = fight.filter((q) => q.atMs < at)
  const pages = inspectStoryDialogue(
    window,
    r.battlePages,
    groups,
    source.commands,
    keys,
    r.engine,
    source.locale,
    issue,
  )
  const [ink, ...extra] = checkTyping(window, groups, keys, source.commands, game, [])
  assert(!extra.length && ink)
  const sampled = r.battlePages[0].sampledFrame
  assert.equal(pages[0].frame, sampled)
  assert(ink.atMs > one('entry-complete').atMs && ink.atMs < at)
  const inn = oracle.spec.outcome === 'enemyFled'
  if (inn) assert(of('action').at(-1).atMs < ink.atMs)
  else assert(at <= first.atMs)
  let released
  for (const row of fight) {
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    if (row.atMs < at) continue
    if (!hasInk(row)) released ??= row
    else assert(!released && !row.dialogueWait && row.atMs - at < 50, 'unexpected held battle page')
  }
  assert(released)
  return {
    pages,
    ink,
    at,
    first,
    released,
    witnesses: [
      { id: 'thief-battle-page', frame: sampled },
      { id: 'thief-battle-menu', frame: first.id },
    ],
  }
}

function controls({ steps, r, rows }, spec, game, of, screenCount) {
  const count = spec.party.length
  const guards = spec.spells.flatMap((_, i) =>
    spec.party.map((actorId) => ({ turn: i + 1, actorId, kind: 'defend', targetId: null })),
  )
  const actions = [...steps.delivered].filter(([a]) => a.phase === 'story-battle')
  const confirm = game ? 'Space' : 'Enter'
  const keys = guards.map(() => ['KeyD', defend])
  if (spec.outcome === 'victory') keys.unshift([confirm, talk])
  else keys.push([confirm, talk])
  assert.deepEqual(
    actions.map(([a]) => [a.key, a.reason]),
    [...keys, ...Array(screenCount).fill([confirm, settle])],
  )
  assert.deepEqual(r.battlePlan, guards)
  const commands = of('command')
  const buttons = actions.filter(([a]) => a.reason === defend)
  assert.equal(commands.length, guards.length)
  const expected = guards.map(({ turn }, i) => [turn, i % count])
  if (spec.outcome === 'victory') expected.push([4, 0])
  const menus = of('thief-menu')
  assert.deepEqual(
    menus.map((q) => [q.turn, q.slot]),
    expected,
  )
  for (const [i, q] of commands.entries()) {
    const down = buttons[i][1]
    const menu = menus[i]
    const { frame } = bindBattleMenu(menu, rows)
    assert(frame.effects.battle && !hasInk(frame) && !frame.black && frame.atMs <= down.atMs)
    assert.deepEqual(
      [q.turn, q.slot, q.action],
      [guards[i].turn, i % count, game ? { type: 'defend', target: -1 } : { kind: 'defend' }],
    )
    assert(menu.atMs <= down.atMs && down.atMs <= q.atMs)
    if (i) ordered(commands[i - 1], menu, q)
  }
  return guards
}

function actions(moves, of, game, spec) {
  const actual = of('action')
  assert.equal(actual.length, moves.length)
  const cast = []
  const size = spec.party.length
  const enemies = [{ id: 'enemy-478', hp: 1250 }]
  const commands = of('command')
  for (const [i, move] of moves.entries()) {
    const q = actual[i],
      a = q.action
    const side = game ? (q.actor.isEnemy ? 'enemy' : 'player') : a.side
    const slot = game ? q.actor.idx : a.idx
    const kind = game ? (a.type === 'magic' ? 'cast' : a.type) : a.kind
    const spell = kind === 'cast' ? String(game ? a.actionId : a.skillId) : null
    const target = kind === 'cast' ? (game ? a.target : a.targetPlayerIdx) : null
    assert.deepEqual(
      [q.turn, side, slot, kind, spell, target],
      [move.turn, move.side, move.slot, move.kind, move.spell, move.target],
    )
    assert.deepEqual(vitals(q.party), move.after)
    assert.deepEqual(q.slots, game ? enemies : [...enemies, null, null, null, null])
    if (game) {
      assert.equal(q.actor.dex, move.dex)
      assert.deepEqual(vitals(q.before), move.before)
    } else if (kind === 'cast') assert.deepEqual(a.autoDefend ?? [], move.automatic ? [target] : [])
    assert(commands[size * q.turn - 1].order < q.order)
    const next = of('thief-menu').find((m) => m.turn > q.turn)
    if (next) ordered(q, next)
    if (kind === 'cast')
      cast.push({
        move,
        start: game ? actual[i - 1].order : q.order,
        end: game ? q.order : (next?.order ?? of('battle-finished')[0].order),
      })
  }
  return cast
}

function effects({ recording, rows }, oracle, game, of, one, spans, speech, ambient) {
  const { spec, skills } = oracle
  const inn = spec.outcome === 'enemyFled'
  const { requests, sounds } = bindBattleSounds(recording.events)
  // Only independently proved roof ambience can be consumed by native
  // de-duplication. Every other request needs its own playback.
  const played = new Set(sounds.map((q) => q.cue))
  for (const q of requests)
    if (!ambient.has(q.cue)) assert(played.has(q.cue), `unplayed cue ${q.cue}`)
  for (const q of of('sfx-duplicate'))
    assert(ambient.has(q.cue), 'unexpected duplicate in thief battle')
  const finish = one('battle-finished')
  const entry = one('entry-source')
  const prior = requests.filter((q) => q.order > entry.order && q.order < finish.order)
  const expected = inn ? [477, 158, 193, 45] : [477, 117, 193, 477, 158, 264]
  assert.deepEqual(
    prior.map((q) => q.asset),
    expected,
  )
  const script = prior[2]
  if (inn) assert(script.atMs < speech.ink.atMs && speech.at < prior.at(-1).atMs)
  else ordered(of('action')[2], script, of('thief-menu')[2])
  const anchors = inn
    ? [[240, 170]]
    : [
        [200, 176],
        [256, 152],
      ]
  const fighters = of('fighter-drawn')
  const foe = fighters.filter((q) => q.side === 'enemy')
  assert.deepEqual([foe[0].slot, foe[0].x, foe[0].y, foe[0].size], [0, 100, 110, [93, 80]])
  assert(
    fighters.every((q) =>
      q.side === 'player' ? q.slot < spec.party.length : q.side === 'enemy' && q.slot === 0,
    ),
  )
  for (const [slot, id] of spec.party.entries()) {
    const player = fighters.filter((q) => q.side === 'player' && q.slot === slot)
    const lin = id === 'lin-yueru'
    assert.deepEqual(
      [player[0].x, player[0].y, ...player[0].size],
      [...anchors[slot], ...(lin ? [61, 61] : [57, 66])],
    )
    assert(player.every((q) => !q.fading && asset(q.asset) === (lin ? 6 : 0)))
    assert(player.some((q) => q.frame === 3))
  }
  const shots = of('effect-drawn')
  const witnesses = []
  for (const { move, start, end } of spans) {
    const { sprite, x, y, speed, sound, size, frames } = skills[move.spell]
    const [tx, ty] = anchors[move.target]
    const at = shots[0]
    const cue = prior.find((q) => q.asset === sound)
    assert(
      cue.order > start && cue.order < end && at.order > start && shots[frames - 1].order < end,
    )
    const attack = foe.filter((q) => q.order > start && q.order < end)
    assert(attack.some((q) => q.x === 112 && q.y === 116))
    assert(attack.some((q) => q.x === 116 && q.y === 118 && q.frame === 8))
    drawSpell(shots, game, { sprite, frames, size, speed, points: [[tx + x, ty + y]] })
    const { frame } = bindBattleMenu(at, rows)
    assert(frame.effects.battle && !frame.black)
    witnesses.push({ id: `thief-cast-${move.spell}`, frame: frame.id })
  }
  assert(!shots.length)
  if (inn) {
    const flight = foe.filter((q) => q.atMs > speech.at && q.x < 100)
    const xs = compact(flight.map((q) => q.x))
    assert(xs.length >= 3 && xs.at(-1) === -95)
    assert(flight.every((q) => q.y === 110 && q.x % 5 === 0 && !q.fading))
    assert(xs.every((x, i) => !i || x < xs[i - 1]))
    // The 500 ms delay starts with the first fully off-screen frame.
    // Some backends keep submitting that same invisible fighter.
    const gone = flight.find((q) => q.x === -95)
    const gap = finish.atMs - gone.atMs
    assert(gap >= 450 && gap < 650, `enemy escape dwell ${gap}`)
    assert(Math.abs(gone.atMs - flight[0].atMs - 380) < 65, 'escape velocity')
    assert(!foe.some((q) => q.fading))
  } else {
    assert.deepEqual(compact(foe.map((q) => q.fading)), [false, true])
    ordered(
      one('story-victory-applied'),
      foe.find((q) => q.fading),
      one('victory-summary-drawn'),
    )
  }
  return { witnesses, sounds: expected }
}

function outcome(ctx, source, oracle, game, of, one, team, initial, roll) {
  const { r } = ctx
  const { spec, enemy, index } = oracle
  const inn = spec.outcome === 'enemyFled'
  const finished = one('battle-finished'),
    control = one('world-control')
  assert.equal(finished.result, game ? spec.native : spec.outcome)
  assert.equal(r.outcome, finished.result)
  assert.deepEqual(
    [control.position, control.music, control.party.map((q) => q.id)],
    [spec.returnTo, spec.theme, inn ? ['lin-yueru', 'li-xiaoyao'] : ['li-xiaoyao', 'lin-yueru']],
  )
  const after = of('script-op').find((q) => q.order > finished.order)
  ordered(finished, after, control)
  if (game)
    assert.deepEqual(
      [finished.continuation, finished.gameOver, after.ip],
      [spec.call + 1, false, spec.call + 1],
    )
  else {
    const returned = of('script-result').filter(
      (q) => q.path[0] === 'initial' && q.path[1] === index,
    )
    assert.equal(returned.length, 1)
    assert.deepEqual([returned[0].arm, after.path], ['none', ['initial', index + 1]])
    ordered(finished, returned[0], after)
  }
  for (const kind of [
    'load-last-save',
    'ordinary-game-over-drawn',
    'drop-sample',
    'defeated-script-start',
  ])
    assert.equal(of(kind).length, 0, kind)
  const incoming = initial.gs?.dwCash ?? initial.world.money
  const money = incoming + (inn ? 0 : enemy.cash)
  assert.deepEqual(
    [finished.cash, control.cash, finished.inventory, control.inventory],
    [money, money, stock(initial), stock(initial)],
  )
  let witnesses = [],
    rewards
  if (inn) {
    for (const kind of [
      'story-victory-requested',
      'story-victory-applied',
      'victory-summary-drawn',
      'settlement',
    ])
      assert.equal(of(kind).length, 0, kind)
    assert.deepEqual([r.thiefVictory, r.settlement, r.settlementScreens ?? []], [undefined, [], []])
    rewards = { pages: [], learned: [], hidden: [], party: team.map(snapshot) }
  } else {
    const request = one('story-victory-requested'),
      applied = one('story-victory-applied')
    ordered(
      of('action').at(-1),
      of('thief-menu').at(-1),
      request,
      applied,
      one('victory-summary-drawn'),
      finished,
    )
    assert.deepEqual(
      [request.turn, applied.turn, applied.beforeHp, applied.afterHp],
      [4, 4, [1250], [0]],
    )
    assert.equal(request.requestedAtMs, applied.requestedAtMs)
    assert(applied.requestedAtMs <= applied.appliedAtMs)
    const { turn, requestedAtMs, appliedAtMs, beforeHp, afterHp } = applied
    assert.deepEqual(r.thiefVictory, { turn, requestedAtMs, appliedAtMs, beforeHp, afterHp })
    rewards = thiefRewards(source, team, initial, enemy, roll)
    witnesses = confirmRewardPages(ctx, one, rewards.pages, finished, {
      exp: enemy.exp,
      cash: enemy.cash,
      prefix: 'thief',
    })
  }
  assert.deepEqual(finished.party, rewards.party)
  for (const member of rewards.party)
    assert.deepEqual(
      control.party.find((q) => q.id === member.id),
      member,
    )
  return { finished, control, after, rewards, witnesses, money }
}

export function verifyThiefBattle(ctx, source, lane, ambient = new Set()) {
  const { r, recording } = ctx,
    game = r.engine === 'game'
  const { of, one } = battleEvents(recording, r.engine)
  for (const [i, event] of recording.events.entries()) {
    assert.equal(event.order, i)
    assert(Number.isFinite(event.atMs) && event.atMs >= (recording.events[i - 1]?.atMs ?? 0))
  }
  const oracle = thiefSource(source, lane, r),
    { spec } = oracle
  const initial = JSON.parse(ctx.original)
  const team = heroes(initial, spec.party, lane === 'inn' ? [0] : [2, 0])
  const start = opening(oracle, source, game, of, one, team)
  const page = speech(ctx, source, oracle, of, one, start.menu, game)
  const random = of('rng')
  let consumed = 0
  const roll = () => random[consumed++].value
  const moves = thiefRounds(source, oracle, team, roll)
  const spans = actions(moves, of, game, spec)
  assert(random[consumed - 1].order < of('action').at(-1).order)
  const art = effects(ctx, oracle, game, of, one, spans, page, ambient)
  const end = outcome(ctx, source, oracle, game, of, one, team, initial, roll)
  assert.equal(random.length, consumed)
  const plan = controls(ctx, spec, game, of, end.rewards.pages.length)
  const witnesses = [...page.witnesses, ...art.witnesses, ...end.witnesses].toSorted(
    (a, b) => a.frame - b.frame,
  )
  const shared = {
    party: spec.party,
    owner: spec.owner,
    point: spec.point,
    team: 29,
    field: spec.field,
    music: spec.music,
    plan,
    actions: moves.map(({ turn, side, slot, kind, spell, target, damage }) => [
      turn,
      side,
      slot,
      kind,
      spell,
      target,
      damage,
    ]),
    sounds: art.sounds,
    spoken: oracle.groups[0].rows.map((q) => q.id),
    outcome: spec.outcome,
    learned: end.rewards.learned,
    hidden: end.rewards.hidden,
    money: end.money,
    returnTo: spec.returnTo,
  }
  return {
    ...start,
    finished: end.finished,
    control: end.control,
    resume: end.after,
    shared,
    witnesses,
    receipts: {
      pages: page.pages,
      moves,
      randomCount: consumed,
      screens: end.rewards.pages,
      party: end.rewards.party,
    },
  }
}
