import assert from 'node:assert/strict'
import { compact, sprite } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { expectedWorldCadence } from './world-cadence.mjs'

const group = (q, id) => {
  const a = sprite(q, id)
  return [a.asset, ...a.position, a.facing, a.frame]
}

// The dispatch tick belongs to the observer's last projection. If Enter
// lands on a world step, the idle advance has already run in this frame
// even though the new tick is not projected until the next commit.
function idleBeforeSearch(story, last, trigger) {
  const frames = story.causes.filter(
    (q) => q.phase === 'cadence' && q.order > last.order && q.order < trigger.order,
  )
  let tick = last.tick
  for (const q of frames) {
    assert.equal(q.sceneVisit, trigger.sceneVisit)
    assert.equal(q.before.tick, tick)
    assert.equal(q.frozen, false)
    const { step, accumulator } = expectedWorldCadence(q)
    tick += Number(step)
    assert.deepEqual(q.after, { tick, accumulator })
  }
  const dispatch = frames.at(-1)
  assert.equal(dispatch.clock.frameId, trigger.clock.frameId)
  assert.equal(trigger.tick, dispatch.before.tick)
  return tick - last.tick + 1
}

// L23350/52/54 back away without turning. Start from the actual L2
// walk already bound to both key edges and to the native player draws.
// Game's search consumes the last stationary input tick. Reforge takes
// control and settles the party immediately after its last idle tick.
export function swordStride({ rows, story, r, steps }) {
  const game = r.engine === 'game'
  const [leg] = steps.walks
  assert.equal(leg.length, 2)
  const events = leg.map((s) => story.events.find((q) => q.order === s.order))
  const trigger = interactiveRuns(story, game)[0]
  const idle = game
    ? trigger.tick - events[1].tick - 1
    : idleBeforeSearch(story, events[1], trigger)
  assert(Number.isSafeInteger(idle) && idle > 0)
  const active = rows.filter((q) => q.lit && q.atMs >= events[0].atMs)
  const lead = sprite(active[0]).frame
  assert([4, 5].includes(lead))
  const recoil = idle % 2 === 1 ? lead : 9 - lead
  const stop = 9 - recoil
  const pair = (x, y, fx, fy, frame) => [
    [2, x, y, 'left', frame],
    [7, fx, fy, 'left', frame],
  ]
  const painted = (q) => [group(q, 'party'), group(q, 'party-member-1')]
  assert.deepEqual(
    compact(active.map(painted)),
    [
      [
        [2, 1504, 1152, 'left', lead],
        [7, 1504, 1152, 'right', lead + 6],
      ],
      [
        [2, 1488, 1144, 'left', 3],
        [7, 1536, 1168, 'right', 9],
      ],
      pair(1504, 1152, 1520, 1160, recoil),
      pair(1520, 1160, 1504, 1152, 3),
      pair(1536, 1168, 1520, 1160, stop),
      pair(1520, 1176, 1536, 1184, 3),
      pair(1516, 1174, 1536, 1184, 3),
      pair(1512, 1172, 1536, 1184, recoil),
      pair(1508, 1170, 1532, 1182, 3),
      pair(1504, 1168, 1528, 1180, 3),
    ],
    'sword approach, recoil, landing and stop',
  )
  const frames = r.pages.map(({ readyFrame }, i) => {
    const q = active.find((q) => q.id === readyFrame)
    const pose =
      i < 7
        ? pair(1536, 1168, 1520, 1160, stop)
        : i === 7
          ? pair(1520, 1176, 1536, 1184, 3)
          : pair(1504, 1168, 1528, 1180, 3)
    assert.deepEqual(painted(q), pose)
    return [q.id, ...pose.map((x) => x.at(-1))]
  })
  return { idle, lead, recoil, stop, frames }
}

// Game runs L23503..06 on a two-tick stride. Its last half step is
// interrupted by L23408. Preserve this incomplete walk during dialogue.
export function wanerDraws({ rows, story, r }) {
  const game = r.engine === 'game'
  const shows = rows.filter((q) => sprite(q, 'e2409'))
  const start = shows[0],
    end = shows.at(-1)
  assert(end && start && r.pages[7].readyFrame < start.id && end.id >= r.pages[25].readyFrame)
  assert.equal(shows.length, end.id - start.id + 1)
  const effect = shows.filter((q) => q.effects.dither != null)
  assert(effect.length > 0)
  const [open] = story.causes.filter(
    (q) =>
      q.phase === 'command' &&
      (game ? q.ip === 23405 : q.occurrence.command.kind === 'sceneTimeline'),
  )
  assert(open && start.atMs < open.atMs && effect.at(-1).atMs <= open.atMs)
  const poses = [
    [25, 1424, 1160, 'right', 9],
    [25, 1424, 1160, 'up', 6],
    ...[7, 6, 8, 6, 7, 6, 8].map((frame, i) => [25, 1428 + 4 * i, 1158 - 2 * i, 'up', frame]),
    ...[
      ['right', 9],
      ['up', 6],
      ['right', 9],
      ['down', 0],
    ].map(([f, a]) => [25, 1452, 1146, f, a]),
  ]
  for (const q of effect) assert.deepEqual(group(q, 'e2409'), poses[0])
  const heads = shows.filter(
    (q, i) => !i || sprite(q, 'e2409').frame !== sprite(shows[i - 1], 'e2409').frame,
  )
  assert.deepEqual(compact(shows.map((q) => group(q, 'e2409'))), poses)
  const ticks = game
    ? story.causes.filter(
        (q) =>
          q.phase === 'command' && q.ip === 23506 && q.tick > open.tick && q.tick <= open.tick + 19,
      )
    : []
  const first = game ? ticks.find((q) => q.tick % 2 === 1).tick - open.tick : 7
  assert(first === 6 || first === 7)
  if (game)
    assert.deepEqual(
      ticks.map((q) => q.tick - open.tick),
      Array.from({ length: 14 }, (_, j) => 6 + j),
    )
  for (const [i, n] of [3, ...Array.from({ length: 7 }, (_, k) => first + 2 * k)].entries()) {
    const delta = heads[i + 1].atMs - open.atMs
    assert(Math.abs(delta - 100 * n) < 90, `Waner draw ${i + 1} took ${delta}ms`)
  }
  for (const [i, page] of r.pages.slice(8).entries()) {
    const q = shows.find((q) => q.id === page.readyFrame)
    assert.deepEqual(
      group(q, 'e2409'),
      poses[i < 3 ? 8 : i < 5 ? 9 : i < 7 ? 10 : i < 16 ? 11 : 12],
    )
  }
  return heads.map((q) => q.id)
}

// L23405 waits ten field beats before the first quarter-step, L23406
// occupies beats 10 through 13, then L23407 holds the landing for six.
// The secondary actor moves concurrently, never in an autonomous loop.
export function wanerTimeline(causes, plan) {
  assert.deepEqual(
    plan.slice(-2).map((q) => [q.ip, q.beats]),
    [
      [23405, 10],
      [23407, 6],
    ],
  )
  const commands = causes.filter((q) => q.phase === 'command')
  const timelines = commands.filter((q) => q.occurrence.command.kind === 'sceneTimeline')
  assert.equal(timelines.length, 1)
  const [begin] = timelines
  const offset = commands.indexOf(begin)
  assert.deepEqual(commands[offset - 1].occurrence.command.command, {
    kind: 'ditherScreen',
    ms: 720,
  })
  const target = { scene: 's147', entity: 'e2409' }
  const actor = [
    [
      300,
      'waner',
      0,
      [
        { kind: 'setEntityFacing', facing: 'up', target },
        { kind: 'setEntityFrame', frame: 0, target },
      ],
    ],
    ...Array.from({ length: 7 }, (_, i) => [
      700 + i * 200,
      'waner',
      1,
      [
        { kind: 'nudgeEntity', dx: 4, dy: -2, target },
        { kind: 'animEntity', target },
      ],
    ]),
  ]
  const approach = { kind: 'nudgeParty', dx: -4, dy: -2, facing: 'left' }
  const party = [
    ...[1000, 1100, 1200].map((at) => [at, 'approach', 0, [approach]]),
    [1300, 'approach', 1, [approach, { kind: 'setPartyFacing', facing: 'left' }]],
  ]
  const cues = [...actor, ...party].sort((a, b) => a[0] - b[0])
  assert.deepEqual(
    begin.occurrence.command.cues,
    cues.map(([atMs, track, cue, actions]) => ({
      atMs,
      track,
      cue,
      fade: false,
      body: actions.map((command) => ({ kind: 'leaf', command })),
    })),
  )
  let index = offset + 1
  for (const [when, track, cue, actions] of cues) {
    const due = causes.find((q) => q.phase === 'clock' && q.clock.now >= begin.clock.now + when)
    assert(due)
    for (const [i, action] of actions.entries()) {
      const q = commands[index++]
      assert.deepEqual(q.clock, due.clock)
      assert.deepEqual(q.occurrence.path, [
        ...begin.occurrence.path,
        'tracks',
        track,
        'cues',
        cue,
        'body',
        i,
      ])
      assert.deepEqual(q.occurrence.command.command, action)
    }
  }
  const next = commands[index]
  assert.equal(next.occurrence.command.command.cue.rows[0].text, 'dlg.8631')
  assert.deepEqual(next.clock, commands[index - 1].clock)
  return plan.slice(0, -2)
}
