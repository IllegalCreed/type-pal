import assert from 'node:assert/strict'
import { readLinTiannanPresentation } from './boss-entrances/lin-tiannan-presentation.mjs'
import { scenarios } from './boss-entrances/scenario-catalog.mjs'
import { duelCommand } from './capital-duel.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { battleEvents, bindBattleSounds } from './suzhou-battle-contract.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { drawSpell, phase } from './suzhou-guardian-effects.mjs'
import { compact } from './suzhou-world-draws.mjs'

// L41496–41531. A real seven-round challenge with no reward screen.
// Two earlier level-up histories give Li different maxima. Damage, cost,
// input and the order of every loss and recovery are still exact.
const arts = [null, 337, 339, 388, 380, 379, 342]
const costs = [0, 20, 0, 84, 0, 185, 0, 107, 0, 312, 92, 311, 91, 248]
const swords = [
  [
    6,
    12,
    [218, 50],
    [
      [270, 146],
      [234, 170],
      [180, 180],
    ],
    0,
  ],
  [10, 10, [149, 102], [[228, 190]], 0],
  [47, 10, [197, 135], [[234, 197]], 1],
  [11, 14, [227, 148], [[240, 194]], 0],
  [47, 10, [197, 135], [[230, 194]], 1],
  [11, 14, [227, 148], [[240, 194]], 0],
]
function choreography(of, game, events) {
  const { requests, sounds } = bindBattleSounds(events)
  const audio = [
    265, 94, 9, 139, 265, 129, 9, 139, 265, 126, 9, 139, 265, 151, 9, 139, 265, 132, 19, 9, 139,
    265, 151, 19, 9, 139, 265, 132,
  ]
  assert.deepEqual(
    requests.map((t) => t.asset),
    audio,
  )
  assert.equal(sounds.length, audio.length)
  const shots = of('effect-drawn')
  for (const [sprite, frames, size, points, speed] of swords) {
    const link = shots[0]
    for (let i = 0; i < 10; i++) {
      const x = shots.shift()
      assert.deepEqual([x.action, x.frame, x.x, x.y], ['physical', i + 15, 230, 166])
      phase(x, link, i * 40)
    }
    drawSpell(shots, game, {
      sprite: 29,
      frames: 24,
      size: [79, 79],
      points: [[222, 170]],
      speed: -1,
    })
    drawSpell(shots, game, { sprite, frames, size, points, speed })
  }
  assert.equal(shots.length, 0)
  const stamps = swords
    .slice(1)
    .map(([sprite, n, size, [point]]) => [...point, n - 1, size, sprite])
  const ground = of('guardian-ground')
  assert.deepEqual(
    compact(ground, (q) => q.count),
    [1, 2, 3, 4, 5],
  )
  const blit = (q) => [q.x, q.y, q.frame, q.size]
  if (game) {
    for (let i = 0; i < ground.length; ) {
      const { count, atMs } = ground[i]
      const pass = ground.slice(i, i + count)
      assert(pass.every((q) => q.atMs >= atMs && q.atMs - atMs < 17 && q.count === count))
      assert.deepEqual(
        pass.map((q) => [...blit(q), q.source]),
        stamps.slice(0, count),
      )
      i += count
    }
    assert.equal(of('guardian-stamp').length, 0)
  } else {
    assert.deepEqual(
      of('guardian-stamp').map((q) => [q.count, ...blit(q)]),
      stamps.map((s, i) => [i + 1, ...s.slice(0, 4)]),
    )
    for (const q of ground) assert.deepEqual([q.working, q.tag], [true, `base+b${q.count}`])
  }
  const actors = of('fighter-drawn').map((q) => [
    q.side,
    q.slot,
    q.frame,
    q.x,
    q.y,
    q.size,
    q.fading,
  ])
  // Reforge's cast event identifies the caster, with no target field
  // for self-healing. Bind all six paints to the only party member,
  // together with the actual command, HP/MP and target blits below.
  const frames = of('boss-frame')
  assert.deepEqual(
    frames.filter((q) => q.active?.side === 'player').map((q) => q.active),
    arts.slice(1).map((_, i) => ({
      turn: i + 2,
      side: 'player',
      slot: 0,
      kind: game ? 'magic' : 'cast',
      target: game ? 0 : null,
    })),
  )
  const lin = frames.map((q) => [
    q.slot,
    q.frame,
    q.x,
    q.y,
    q.active?.turn ?? null,
    q.active?.side ?? null,
    q.active?.side === 'player' ? q.active.slot : (q.active?.target ?? null),
  ])
  assert.deepEqual([actors.length, lin.length], [136, 75])
  assert.deepEqual(actors[0], ['enemy', 0, 0, 100, 126, [190, 109], false])
  assert(actors.every(([, slot, , , , , f]) => !f && slot === 0))
  return { actors, lin, audio }
}
function turns(ctx, game, of, one, menu) {
  const { r, steps } = ctx
  const plan = arts.map((_, i) => duelCommand({ turn: i + 1, selectingPlayerId: 'li-xiaoyao' }))
  assert.deepEqual(r.battlePlan, plan)
  assert.equal(of('rng').length, 42)
  const native = [...steps.delivered.keys()].filter(
    (k) => k.reason === 'select the planned action through the native menu',
  )
  const confirm = game ? 'Space' : 'Enter'
  assert.deepEqual(
    native.map((q) => q.key),
    [
      'KeyD',
      ...arts
        .slice(1)
        .flatMap(() => ['ArrowLeft', confirm, ...Array(game ? 1 : 6).fill('ArrowRight'), confirm]),
    ],
  )
  const defend = game ? { type: 'defend', target: -1 } : { kind: 'defend' }
  const spell = game
    ? { type: 'magic', target: 0, targetSide: 'player', actionId: 298 }
    : { kind: 'cast', skillId: '298' }
  const commands = of('command')
  assert.deepEqual(
    commands.map((q) => [q.turn, q.slot, q.action]),
    arts.map((_, i) => [i + 1, 0, i ? spell : defend]),
  )
  const [hp, mp] = game ? [364, 254] : [363, 258]
  const table = of('action').map((q, i) => {
    const { action: a, turn, party, slots } = q
    const player = i % 2 === 0
    const expected = player ? (i ? 298 : null) : arts[turn - 1]
    const unit = game ? q.actor : a
    assert.equal(unit.idx, 0)
    assert.equal(game ? !unit.isEnemy : a.side === 'player', player)
    assert(commands[turn - 1].order < q.order && q.order < (commands[turn]?.order ?? Infinity))
    assert.equal(turn, 1 + Math.floor(i / 2))
    const kind = game ? a.type : a.kind
    assert.equal(kind, expected ? (game ? 'magic' : 'cast') : i ? 'attack' : 'defend')
    if (expected) assert.equal(Number(game ? a.actionId : a.skillId), expected)
    if (!player) assert.equal(game ? a.target : a.targetPlayerIdx, 0)
    assert.equal(party.length, 1)
    assert.deepEqual(slots.filter(Boolean), [{ id: 'enemy-525', hp: 10000 }])
    return [party[0].id, hp - party[0].hp, mp - party[0].mp]
  })
  assert.deepEqual(
    table,
    costs.map((loss, i) => ['li-xiaoyao', loss, 18 * Math.floor(i / 2)]),
  )
  const end = one('battle-finished')
  assert.deepEqual([end.result, r.outcome, r.settlement], ['terminated', 'terminated', []])
  assert.deepEqual(end.party, [
    {
      id: 'li-xiaoyao',
      hp: hp - 248,
      mp: mp - 108,
      maxHP: hp,
      maxMP: mp,
      level: 15,
      exp: 358,
      weapon: '168',
    },
  ])
  assert(menu.order < commands[0].order && end.order > of('action').at(-1).order)
  for (const t of ctx.recording.events)
    assert(
      !/debug|victory|settlement|defeated-script|drop-sample|reward-note|game-over/u.test(t.kind),
      t.kind,
    )
  assert(one('world-control').order > end.order)
  return table
}
export function linBattle(ctx, source, fight) {
  const { recording, r, steps, issue } = ctx
  const game = r.engine === 'game'
  const { of, one } = battleEvents(recording, r.engine)
  const facts = readLinTiannanPresentation(source.commands, scenarios['shangshu-lin-tiannan'])
  const groups = facts.groups.battle
  const call = of('script-op').filter((q) => (game ? q.opcode === 7 : q.op === 'startBattle'))
  assert.equal(call.length, 1)
  assert.equal(call[0].scene, 's117')
  const prep = one('prepared')
  assert.deepEqual([prep.auto, prep.boss, asset(prep.music)], [false, true, 86])
  assert.deepEqual(one('party-battle-sprites').sprites, game ? [0] : ['player-fighter-0'])
  assert.deepEqual(source.teams.find((e) => e.id === 'team-38').slots, ['enemy-525'])
  assert.deepEqual(source.commands[18515].operands, [38, 41075, 0])
  if (game) {
    assert.deepEqual(
      [call[0].ip, call[0].operands, prep.resume, prep.field],
      [18515, [38, 41075, 0], { lost: 41075, won: 18516 }, 11],
    )
    assert.equal(one('battle-caller').enemyTeamId, 38)
    assert.deepEqual(one('post-battle-party').party, one('battle-finished').party)
  } else {
    const path = call[0].path
    const body = source.definitions.s117.hooks.onEnter.variants['legacy-001'].flow.stages[0].body
    assert.deepEqual(path, ['initial', body.findIndex((t) => t.kind === 'startBattle')])
    assert.deepEqual(
      [one('script-result').path, one('script-result').arm, prep.team, one('field').fieldId],
      [path, 'none', 'team-38', 11],
    )
  }
  const menu = one('command-menu-drawn')
  verifyEntryBands(of, one, menu)
  const first = bindBattleMenu(menu, fight).frame
  assert(!hasInk(first) && !first.dialogueWait)
  const inputs = presses(r, steps.delivered, 'confirm a fully presented battle page')
  assert.deepEqual([inputs.length, r.battlePages.length, groups.length], [4, 4, 4])
  const pages = inspectStoryDialogue(
    fight,
    r.battlePages,
    groups,
    source.commands,
    inputs,
    r.engine,
    source.locale,
    issue,
  )
  for (const q of fight) {
    assert(!q.world && !q.black && !q.fading)
    assert.equal(dialogueCursorIssue(q, q.marks), null)
  }
  const intro = fight.filter((q) => q.atMs <= inputs.at(-1).atMs)
  assert.equal(checkTyping(intro, groups, inputs, source.commands, game, []).length, 4)
  let clear = false
  for (const q of fight.slice(intro.length)) {
    if (!hasInk(q)) clear = true
    assert(!q.dialogueWait)
    if (clear) assert(!hasInk(q))
    else {
      assert(q.atMs - inputs.at(-1).atMs < 50)
      assert.deepEqual(q.slots, intro.at(-1).slots)
      assert.deepEqual(
        q.marks,
        intro.at(-1).marks.filter((m) => m[0] !== 'cursor'),
      )
    }
  }
  assert(clear)
  const table = turns(ctx, game, of, one, menu)
  const painted = choreography(of, game, recording.events)
  return { shared: { table, painted, groups: pages.map((p) => p.ids) }, pages, menu: first.id }
}
