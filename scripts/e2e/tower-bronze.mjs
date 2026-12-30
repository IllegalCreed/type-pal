import assert from 'node:assert/strict'
import { executable } from './script-execution-contract.mjs'
import { hasInk, sprite } from './story-world-frames.mjs'

// L23302/06/08 share their clock with the one-shot L23288–93 arrival.
// Check the actual execution path including every nested cue, in authored
// order for ties. Neither actor can be driven by a concurrent idle loop.
export function bronzeCommands(chain, source, story) {
  const entity = (id) => source.definitions.s148.entities.find((q) => q.id === id)
  assert(!entity('e2434').behaviors?.auto)
  const [stage] = entity('e2429').behaviors.trigger['legacy-001'].flow.stages
  const commands = chain.filter((q) => q.phase === 'command')
  const first = chain.find((q) => q.phase === 'run-started'),
    last = chain.find((q) => q.phase === 'run-ended')
  assert.deepEqual(
    [
      first.author.channel,
      first.author.entity,
      first.author.behavior,
      first.stage,
      last.resolved,
      last.aborted,
    ],
    ['trigger', 'e2429', 'legacy-001', 'initial', true, false],
  )
  const leaves = []
  const clocks = story.causes.filter((q) => q.phase === 'clock')
  let index = 0
  function take(path, cmd) {
    const item = commands[index++]
    assert.deepEqual([item.occurrence.path, item.occurrence.command], [path, cmd])
    if (cmd.kind === 'leaf') leaves.push(item.occurrence.id)
    return item
  }
  for (const [i, step] of stage.body.entries()) {
    const path = [stage.id, i]
    if (step.kind !== 'sceneTimeline') {
      take(path, executable(step))
      continue
    }
    const cues = step.tracks
      .flatMap((track) =>
        track.cues.flatMap((cue, j) =>
          Array.from({ length: cue.repeat?.count ?? 1 }, (_, n) => ({
            atMs: cue.atMs + n * (cue.repeat?.intervalMs ?? 0),
            track: track.id,
            cue: j,
            fade: false,
            body: cue.body.map((action) => ({
              kind: 'leaf',
              command: track.target ? { ...action, target: track.target } : action,
            })),
          })),
        ),
      )
      .sort((a, b) => a.atMs - b.atMs)
    const start = take(path, { kind: 'sceneTimeline', cues })
    for (const cue of cues) {
      const due = clocks.find((q) => q.clock.now >= start.clock.now + cue.atMs)
      for (const [j, q] of cue.body.entries()) {
        const op = take([...path, 'tracks', cue.track, 'cues', cue.cue, 'body', j], q)
        assert.deepEqual(op.clock, due.clock)
      }
    }
    if (i === 4)
      assert.deepEqual(
        start.clock,
        commands.find((q) => q.occurrence.command.command?.kind === 'clearDialog').clock,
      )
  }
  assert.equal(index, commands.length)
  assert.deepEqual(
    chain.filter((q) => q.phase === 'leaf-completed').map((q) => q.occurrence.id),
    leaves,
  )
}

export function bronzeTimers(plan) {
  assert.deepEqual(
    plan.slice(0, 3).map((q) => [q.ip, q.beats]),
    [
      [23302, 6],
      [23306, 2],
      [23308, 16],
    ],
  )
  // The two foreground timelines span 14 and 9 ticks. Yueru's turn is
  // at tick 15. The remaining seven ticks take the door to its first pose.
  return [{ ip: 23306, beats: 1 }, { ip: 23308, beats: 7 }, ...plan.slice(3)]
}

// Disk 0x7c dispatches on (object ID + 1) XOR world frame. The
// preceding dialogue freezes the cursor. Use the resumed wait's tick,
// never the observed first movement, to predict the entire lane.
function stagger(story, engine, clear) {
  if (engine !== 'game') return 0
  const resumes = story.causes.filter((q) => q.phase === 'command' && q.ip === 23302)
  const wait = resumes.at(-1)
  assert(wait && wait.atMs <= clear.atMs && clear.atMs - wait.atMs < 100)
  const auto = story.causes.filter((q) => q.phase === 'auto-step' && q.actor === 2434)
  const early = wait.tick % 2
  const expected = [
    ...Array(16 - early).fill(23288),
    23289,
    23290,
    23291,
    23291,
    23291,
    23292,
    23292,
    23292,
  ]
  assert(auto.length > expected.length)
  for (const [i, q] of auto.entries()) {
    assert.equal(q.occurrence.ip, expected[i] ?? 23293)
    if (i >= expected.length) continue
    assert.equal(q.tick, wait.tick + 1 + i)
    assert(q.clock.autoEligible)
    const walking = [23288, 23292].includes(q.occurrence.ip) && q.tick % 2 === 0
    assert.equal(String(q.before.position) !== String(q.after.position), walking)
  }
  return early
}

// At the door Game resets the standing phase on each free world beat
// through Search. L23303 lands in place and flips it once more.
function doorFoot(story, step, a) {
  const cmd = (ip) => story.causes.find((q) => q.phase === 'command' && q.ip === ip)
  const entry = cmd(23297)
  const image = story.events.findLast(
    (q) =>
      q.order < entry.order && q.kind === 'actor-render' && q.id === 'party' && q.state.frame % 3,
  )
  assert.deepEqual(
    [image.scene, image.state.position, image.state.facing, image.state.frame],
    ['s148', a.position, a.facing, a.frame],
  )
  assert(image.atMs <= step.atMs && step.atMs - image.atMs < 100)
  const clocks = story.causes.filter(
    (q) => q.phase === 'clock' && q.order > image.order && q.order < entry.order,
  )
  assert.equal(clocks.length, entry.tick - image.tick - 1)
  let phase = a.frame === 4 ? 1 : 3
  for (const [i, c] of clocks.entries()) {
    assert.deepEqual(
      [c.tick, c.poses.party.state.position, c.poses.party.state.facing],
      [image.tick + i + 1, a.position, a.facing],
    )
    phase = (phase & 2) ^ 2
  }
  const stop = cmd(23303)
  assert.deepEqual(stop.occurrence.command, { op: 'raw', opcode: 123, operands: [11, 37, 1] })
  assert.deepEqual(
    [stop.poses.party.state.position, stop.poses.party.state.walking, stop.tick],
    [a.position, false, cmd(23304).tick],
  )
  phase = (phase & 2) ^ 2
  return phase === 0 ? 1 : 2
}

// Reforge settles on idle world updates, on interaction and on a
// direction change during the [8, 4] nudge. The last two flips cancel.
function reforgeDoorFoot(story, a) {
  const trigger = story.causes.find(
    (q) => q.phase === 'command' && q.occurrence.self?.entity === 'e2429',
  )
  const start = story.causes.find((q) => q.phase === 'run-started' && q.runId === trigger.runId)
  const image = story.events.findLast(
    (q) =>
      q.order < start.order && q.kind === 'actor-render' && q.id === 'party' && q.state.frame % 3,
  )
  const landed = story.events.findLast(
    (q) => q.order < start.order && q.source === 'commit:player.input' && q.id === 'party',
  )
  assert.deepEqual(
    [image.tick, image.scene, image.state.position, image.state.facing, image.state.frame],
    [landed.tick, 's148', [49, 26, 0], a.facing, a.frame],
  )
  assert(landed.order < image.order && landed.state.walking)
  const updates = story.causes.filter(
    (q) =>
      q.order > landed.order &&
      q.order < start.order &&
      q.phase === 'cadence' &&
      q.before.tick !== q.after.tick,
  )
  assert.equal(updates.length, start.tick - landed.tick)
  let phase = a.frame === 4 ? 1 : 3
  for (const [i, c] of updates.entries()) {
    assert.deepEqual(
      [c.before.tick, c.after.tick, c.frozen],
      [landed.tick + i, landed.tick + i + 1, false],
    )
    phase = (phase & 2) ^ 2
  }
  // Interaction can land on the movement tick itself. The two settles
  // discard its walking bit even when there were no free updates.
  return (phase & 2) === 0 ? 1 : 2
}

// Compare each actual pose change, not just the two dialogue anchors.
// The last walking foot before the search fixes the local four-frame cycle.
export function bronzeDraws({ r, rows, recording, story }, [shout]) {
  const [start, end] = r.pages.map((q) => q.readyFrame)
  const enter = rows.find((q) => sprite(q, 'e2434'))
  const leave = rows.find((q) => q.id > end && !sprite(q, 'e2434'))
  const clear = rows.find((q) => q.id > start && !q.dialogueWait)
  assert(enter.id < start && clear.id < shout.from && shout.clear < end && end < leave.id)
  const step = rows.findLast((q) => q.id < enter.id && sprite(q)?.frame % 3)
  const a = sprite(step)
  assert.deepEqual([a.position, a.facing], [[368, 600], 'left'])
  assert([4, 5].includes(a.frame))
  const frames = rows.slice(rows.indexOf(enter), rows.indexOf(leave))
  assert.equal(frames.length, leave.id - enter.id)
  for (const q of frames) {
    assert(q.lit && !q.effects.battle && !q.black)
    if (q.id >= clear.id && q.id < shout.from) assert(!hasInk(q), `uncleared challenge at ${q.id}`)
  }
  const kickoff = clear.atMs
  const quiet = rows.find((q) => q.id === shout.clear).atMs
  const near = (q, t) =>
    assert(Math.abs(q.atMs - t) < 100, `wrong bronze-door beat at ${q.id} by ${q.atMs - t}ms`)
  near(
    rows.find((q) => q.id === shout.from),
    kickoff + 4300,
  )
  const paths = {}
  function track(id, asset, expected) {
    const changes = []
    let prev
    for (const frame of frames) {
      const actor = sprite(frame, id)
      if (actor) assert.equal(actor.asset, asset)
      const value = actor ? [...actor.position, actor.facing, actor.frame] : []
      if (String(prev) !== String(value)) changes.push([frame, value])
      prev = value
    }
    assert.equal(changes.length, expected.length, `${id} pose count`)
    for (const [k, [frame, value]] of changes.entries()) {
      const [at, ...want] = expected[k]
      assert.deepEqual(value, want, `${id} at ${frame.id}`)
      if (at !== null) near(frame, at < 0 ? quiet - at : kickoff + at)
    }
    paths[id] = changes.map(([q]) => q.id)
    return changes.map(([q]) => q)
  }
  const firstFoot = r.engine === 'game' ? doorFoot(story, step, a) : reforgeDoorFoot(story, a)
  const gait = [0, firstFoot, 0, 3 - firstFoot]
  const front = track('party', 2, [
    [null, 368, 600, 'left', 3],
    ...Array.from({ length: 7 }, (_, k) => [
      600 + k * 100,
      376 + k * 8,
      604 + k * 4,
      'right',
      9 + gait[(k + 1) % 4],
    ]),
    [1300, 432, 632, 'left', 3],
  ])
  const back = track('party-member-1', 7, [
    [null, 416, 624, 'left', 3],
    ...[400, 384, 360, 368, 376, 384, 392, 400].map((x, k) => [
      600 + k * 100,
      x,
      416 + x / 2,
      k < 3 ? 'left' : 'right',
      (k < 3 ? 3 : 9) + gait[(k + 1) % 4],
    ]),
    [1500, 400, 616, 'left', 3],
  ])
  assert.deepEqual(
    front.map((q) => q.id),
    back.slice(0, -1).map((q) => q.id),
  )
  const early = stagger(story, r.engine, clear)
  const shift = early * 100
  const monster = track('e2434', 12, [
    [null, 448, 576, 'down', 0],
    ...Array.from({ length: 8 }, (_, k) => [
      200 + k * 200 - shift,
      440 - 8 * k,
      580 + 4 * k,
      'down',
      [1, 0, 2, 0][k % 4],
    ]),
    [1800 - shift, 384, 608, 'left', 3],
    [2200 - shift, 376, 604, 'left', 4],
    [2400 - shift, 368, 600, 'left', 3],
    [3100],
    [-1900, 368, 600, 'left', 3],
    [-2300, 368, 600, 'down', 0],
    [-2600, 368, 600, 'right', 9],
  ])
  const gate = track(
    'e2428',
    491,
    [null, 3100, 3700, -200, -700, -1100, -1900].map((at, i) => [at, 368, 600, 'down', i]),
  )
  assert.equal(monster[12], gate[1])
  assert.equal(monster[13], gate[6])
  for (let i = 0; i < 4; i++) assert.equal(front[1 + 2 * i].id, monster[3 + i].id + early)
  const goodbye = frames.find((q) => q.id >= shout.clear && hasInk(q))
  near(goodbye, quiet + 2900)
  assert(monster.at(-1).id < goodbye.id && !hasInk(leave))
  const sounds = recording.events.filter(
    (q) => q.asset === 132 && q.kind === 'sfx-start' && q.atMs >= kickoff,
  )
  assert.equal(sounds.length, 1)
  near(sounds[0], gate[3].atMs)
  return { firstMoveMs: 200 - shift, approach: step.id, clear: clear.id, leave: leave.id, paths }
}
