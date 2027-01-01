import assert from 'node:assert/strict'
import { checkHolds } from './miao-holds.mjs'
import { partyOrigins } from './miao-pans.mjs'
import { objectState, runOrder } from './mountain-dialogue.mjs'
import { expectedScriptCommands } from './script-execution-contract.mjs'
import { actorStage, checkProgram, extraCommands } from './shushan-pillar-script.mjs'
import { verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { compact } from './suzhou-world-draws.mjs'

const attack = ['s181', 2979, 27203]
const victory = ['s181', 2979, 27242]
const farewell = ['s183', null, 27553]
const meeting = ['s182', null, 27448, 'legacy-001']
const span = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
// The current Game patch redirects L27448 to set e2984 active at the
// true scene arrival. L27505 takes the pre-chief branch only.
const reunion = [27448, 43507, 43508, 43509, ...span(27449, 27505), ...span(27510, 27534)]
function timers(src, first, last) {
  const waits = []
  for (let ip = first; ip <= last; ip++) {
    const { opcode, operands } = src.commands[ip]
    if (opcode !== 5 && opcode !== 9) continue
    const redraw = opcode === 5
    waits.push({ ip, ms: (operands[redraw ? 1 : 0] || 1) * (redraw ? 60 : 100), redraw })
  }
  return waits
}
// Four sceneTimeline tracks consume wall time in parallel with their
// performers. The only extra waits after those tracks are the last
// 400 ms of L27252 and the last 600 ms of L27402.
function direct(t) {
  const remaining = new Map([
    [27252, 400],
    [27388, 200],
    [27402, 600],
    [27408, 200],
    [27410, 1000],
  ])
  return t.flatMap((w) =>
    w.redraw ? [w] : remaining.has(w.ip) ? [{ ...w, ms: remaining.get(w.ip) }] : [],
  )
}
function holds(body, expected) {
  assert.deepEqual(
    body.filter((c) => c.kind === 'wait').map((c) => c.ms),
    expected.map((t) => t.ms),
  )
}
export function woodPlan(src) {
  const { commands, definitions } = src
  assert.deepEqual(
    [commands[27448].to, commands[43507].operands, commands[43508].operands, commands[43509].to],
    ['L_43507', [2961, 25096, 0], [2985, 1, 0], 'L_27449'],
  )
  assert.deepEqual(
    [commands[27460].operands, commands[27505].operands, commands[27533].operands],
    [
      [4725, 0, 27506],
      [3457, 0, 27510],
      [5, 1, 0],
    ],
  )
  assert.deepEqual(
    [commands[27239].operands, commands[27240].operands, commands[27241].operands],
    [
      [14, 0, 0],
      [38, 0, 0],
      [221, 41075, 0],
    ],
  )
  const cliff = actorStage(src, attack)
  const valley = actorStage(src, farewell)
  const end = definitions.s182.hooks.onEnter.variants['legacy-001'].flow
  const branches = { '["initial",9]': 'then', '["initial",9,"branch",29]': 'then' }
  const trail = expectedScriptCommands({ name: 'before the chief', flow: end, branches })
  const conditions = trail.filter((c) => c.command.kind === 'branch').map((c) => c.command.cond)
  const state = (scene, entity) => ({ kind: 'entityState', target: { scene, entity }, is: 0 })
  assert.deepEqual(conditions, [
    { kind: 'not', cond: state('s273', 'e4724') },
    // L27505 checks the guard before the chief's audience. His initial
    // hidden state has no numeric override. Only the audience writes 2.
    {
      kind: 'not',
      cond: { kind: 'entityState', target: { scene: 's205', entity: 'e3456' }, is: 2 },
    },
  ])
  // L27294 leaves the second slot standing down through the solo scene.
  // The next occupant inherits that pose at L27507 / L27533, not the
  // left-facing entry trail used to place the group.
  assert.deepEqual(commands[27294].operands, [0, 0, 1])
  assert.deepEqual(trail.at(-1).command.command, {
    kind: 'setPartyFacing',
    member: 1,
    facing: 'down',
  })
  assert.deepEqual(trail.at(-2).command.command, {
    kind: 'setParty',
    members: ['anu', 'li-xiaoyao'],
  })
  assert.equal(end.stages.length, 1)
  assert.deepEqual(end.stages[0].next, { kind: 'complete' })
  const before = timers(src, 27203, 27241)
  const after = timers(src, 27242, 27413)
  const middle = timers(src, 27553, 27676)
  const last = timers(src, 27449, 27534)
  const fight = [...before, ...direct(after)]
  holds(cliff.body, fight)
  holds(valley.body, middle)
  holds(
    trail.map((c) => c.command.command ?? c.command),
    last,
  )
  const world = src.groups.filter((g) => !src.battleGroups.includes(g))
  const dialogue = [
    ...cliff.body,
    ...valley.body,
    ...trail.map((t) => t.command.command ?? t.command),
  ]
  assert.deepEqual(
    dialogue.filter((c) => c.kind === 'dialog').flatMap((c) => c.cue.rows.map((r) => r.text)),
    world.flatMap((g) => g.rows.map((t) => t.id)),
  )
  assert.deepEqual(
    cliff.body.filter((c) => c.kind === 'moveParty').map((c) => [c.to.col, c.to.row, c.speed]),
    [
      [129, 82, 'fast'],
      [128, 82, 'fast'],
    ],
  )
  assert.deepEqual(
    cliff.body
      .filter((c) => c.kind === 'sceneTimeline')
      .map((c) => c.tracks.map((t) => t.target.entity)),
    [['e2981'], ['e2982', 'e2981'], ['e2982', 'e2981'], ['e2982', 'e2981', 'e2980']],
  )
  return { cliff, trail, before, after, fight, middle, last }
}
function verifyTracks(story, run, stage) {
  const clocks = story.causes.filter((q) => q.phase === 'clock')
  const issued = story.causes.filter((q) => q.runId === run.runId && q.phase === 'command')
  let base
  for (const [i, t] of extraCommands(stage).entries()) {
    if (t.control?.kind === 'sceneTimeline') base = issued[i].clock
    if (t.due === undefined) continue
    const due = t.due ? clocks.find((q) => q.clock.now >= base.now + t.due)?.clock : base
    assert.deepEqual(issued[i].clock, due, `off-beat track ${t.path.join('/')}`)
  }
}
export function woodCommands(ctx, src) {
  const game = ctx.r.engine === 'game'
  const prior = JSON.parse(ctx.original)
  assert.deepEqual(
    [objectState(prior, 's273', 4724, 2), objectState(prior, 's205', 3456, 0)],
    [2, 0],
  )
  const plan = woodPlan(src)
  const expected = [attack, ...(game ? [victory] : []), farewell]
  const runs = runOrder(ctx, [...expected, meeting])
  checkProgram(ctx, src, runs.slice(0, -1), expected)
  const final = runs.at(-1)
  const chain = ctx.story.causes.filter((q) => q.runId === final.runId)
  const calls = chain.filter((q) => q.phase === 'command')
  if (game) {
    assert.deepEqual(
      compact(calls, (q) => q.ip),
      reunion,
    )
    for (const c of calls) assert.deepEqual(c.command, src.commands[c.ip])
    assert.equal(ctx.save.gs.allEventObjects[2960].triggerLabel, 'L_25096')
  } else {
    verifyStoryPartyMotion(partyOrigins(ctx.story))
    verifyTracks(ctx.story, runs[0], plan.cliff)
    assert.deepEqual(
      calls.map((c) => ({ path: c.occurrence.path, command: c.occurrence.command })),
      plan.trail,
    )
    assert.deepEqual(
      chain.filter((q) => q.phase === 'run-ended').map((q) => [q.resolved, q.aborted]),
      [[true, false]],
    )
    assert.deepEqual(ctx.save.world.script.behaviors.entities.s180.e2960.trigger.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
  }
  const waits = game
    ? [plan.before, plan.after, plan.middle, plan.last]
    : [plan.fight, plan.middle, plan.last]
  return runs.flatMap((run, i) => checkHolds(ctx, run, waits[i]))
}
