import assert from 'node:assert/strict'
import { formation } from './jade-gate-party.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { executable } from './script-execution-contract.mjs'
import { cameraAt, foot } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, inspectPresence, pixel } from './suzhou-world-draws.mjs'

const scene = 's067'
const owner = 'e1342'
const troop = ['e1343', 'e1344', 'e1345']
const party = ['party', 'party-member-1', 'party-member-2']
const vectors = [
  [1264, 1016],
  [1216, 1024],
  [1248, 1024],
]
const landing = foot([104, 24])
const distance = ([x, y], [u, v]) => [u - x, v - y]
const kind = (e) => e.occurrence.command.command?.kind ?? e.occurrence.command.kind

// Bounded PAL speed-eight walk. Each 0x82 here is a complete diagonal.
// Reaching the destination resets the walk phase on that very beat.
function march(actor, commands) {
  let ip = Number(actor.autoLabel.slice(2)),
    position = [actor.x, actor.y],
    facing = 'down',
    frame = 0,
    idle = 0
  const snapshot = () => ({ ip, position, facing, frame, idle })
  const samples = [snapshot()]
  for (let i = 1; i <= 18; i++) {
    const op = commands[ip]
    if (op.opcode === 130) {
      const [dx, dy] = distance(position, destination(op.operands))
      assert(Math.abs(dx) === 2 * Math.abs(dy) && Math.abs(dy) >= 8 && dy % 8 === 0)
      facing = directions[quadrant(dx, dy)]
      position = [position[0] + 16 * Math.sign(dx), position[1] + 8 * Math.sign(dy)]
      frame = (frame + 1) % 4
      if (Math.abs(dy) === 8) {
        frame = 0
        ip++
      }
    } else if (op.opcode === 9) {
      assert.deepEqual(op.operands, [2, 0, 0])
      if (++idle === 2) {
        ip++
        idle = 0
      }
    } else if (op.opcode === 20) {
      assert.deepEqual(op.operands, [12, 0, 0])
      frame = 12
      facing = 'down'
      ip++
    } else assert.deepEqual(op, { op: 'end' })
    samples.push(snapshot())
  }
  assert.equal(commands[ip].op, 'end')
  return samples
}

// The sound arrives asynchronously and can lag the first open-door frame.
// Both panels vanish and all three actors materialize in a single script tick.
function gateCommits(story, before, game) {
  const ids = ['e1340', 'e1341', ...troop]
  const steps = before.filter((q) =>
    game ? q.ip >= 12661 && q.ip <= 12665 : kind(q) === 'setEntityState',
  )
  const writes = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.scene === scene &&
      ids.includes(e.id) &&
      e.before &&
      e.before.visible !== e.state.visible &&
      e.order < before.at(-1).order,
  )
  assert.equal(steps.length, ids.length)
  assert.equal(writes.length, ids.length, 'missing gate or ambush commit')
  for (const [i, change] of writes.entries()) {
    const q = steps[i],
      state = i < 2 ? 0 : 2
    const next = before[before.indexOf(q) + 1]
    assert(q.order < change.order && change.order < next.order)
    if (!game)
      assert.deepEqual(q.occurrence.command.command, {
        kind: 'setEntityState',
        target: { scene, entity: ids[i] },
        state,
      })
    assert.deepEqual(
      [change.id, change.source, change.state.visible, change.state.state, change.tick, q.tick],
      [
        ids[i],
        game ? 'commit:applyRawOpcode' : 'commit:refreshRuntimeProjection',
        state === 2,
        state,
        writes[0].tick,
        writes[0].tick,
      ],
    )
  }
  return writes
}

function mainPath(ctx, source, game) {
  const { story, recording } = ctx
  const contact = recording.events.find((q) => q.kind === 'scene-route-trigger')
  assert.deepEqual([contact.scene, contact.owner, contact.position], [scene, owner, [104, 24, 0]])
  const run = interactiveRuns(story, game)[0]
  const actions = story.causes.filter(
    (q) =>
      q.phase === 'command' &&
      q.runId === run.runId &&
      (game ? q.channel === 'trigger' : q.occurrence.timing === 'interactive'),
  )
  const n = actions.findIndex((q) => (game ? q.ip === 12676 : kind(q) === 'startBattle'))
  assert(n > 0, 'missing ambush battle')
  const before = actions.slice(0, n + 1)
  const battle = before.at(-1)
  const turn = story.events.find(
    (q) =>
      q.kind === 'actor' &&
      q.scene === scene &&
      q.id === owner &&
      q.state.facing === 'left' &&
      q.before?.facing === 'down',
  )
  assert(turn && turn.order < battle.order, 'missing warning turn')
  const speech = before.find((q) => (game ? q.ip === 12658 : kind(q) === 'dialog'))
  const commits = gateCommits(story, before, game)
  const open = commits[0]
  assert(turn.order < speech.order && speech.order < open.order)
  assert.deepEqual(
    source.commands.slice(12660, 12677).map((q) => [q.opcode, ...q.operands]),
    [
      [71, 113, 0, 0],
      [73, 1341, 0, 0],
      [73, 1342, 0, 0],
      [73, 1344, 2, 0],
      [73, 1345, 2, 0],
      [73, 1346, 2, 0],
      [21, 1, 0, 1],
      [21, 1, 0, 2],
      [9, 2, 0, 0],
      [21, 1, 0, 0],
      [9, 6, 0, 0],
      [123, 40, 63, 1],
      [123, 38, 61, 1],
      [9, 7, 0, 0],
      [74, 57, 0, 0],
      [69, 40, 0, 0],
      [7, 34, 0, 0],
    ],
  )
  return { run, before, battle, turn, speech, open, commits }
}

function originalBeats(story, commands, paths, { before, open, battle }) {
  const expected = []
  for (let i = 12655; i <= 12676; i++) {
    expected.push(i)
    if (i === 12660) expected.push(i)
    if (i === 12672) expected.push(i, i, i)
  }
  assert.deepEqual(
    before.map((q) => q.ip),
    expected,
  )
  for (const q of before) assert.deepEqual([q.actor, q.command], [1342, commands[q.ip]])
  assert.deepEqual(
    before.filter((q) => q.ip >= 12668).map((q) => q.tick - open.tick),
    [0, 2, 2, 8, 8, 9, 10, 11, 11, 18, 18, 18],
  )
  const auto = story.causes.filter(
    (q) => q.phase === 'auto-step' && q.order < battle.order && troop.includes(`e${q.actor}`),
  )
  assert.equal(auto.length, 54)
  const state = ({ ip, position, facing, frame, idle }) => ({ ip, position, facing, frame, idle })
  for (const [i, event] of auto.entries()) {
    const at = 1 + Math.floor(i / 3),
      id = troop[i % 3]
    const [prior, next] = paths.get(id).slice(at - 1, at + 1)
    assert.deepEqual(
      [
        event.tick,
        event.actor,
        event.occurrence.ip,
        event.occurrence.command,
        state(event.before),
        state(event.after),
      ],
      [open.tick + at, Number(id.slice(1)), prior.ip, commands[prior.ip], prior, next],
      `${id} PAL script beat ${at}`,
    )
  }
  return (pass) => pass.tick - open.tick
}

// The three one-shot PAL programs are owned by the foreground timeline.
// Check dispatched paths, timestamps and completion, not just the final poses.
function timelineBeats(causes, event, authored, timers) {
  const cues = authored.tracks
    .flatMap((track) =>
      track.cues.flatMap((cue, i) =>
        Array.from({ length: cue.repeat?.count ?? 1 }, (_, k) => ({
          atMs: cue.atMs + k * (cue.repeat?.intervalMs ?? 0),
          track: track.id,
          cue: i,
          fade: false,
          body: cue.body.map((cmd) => executable({ ...cmd, target: track.target })),
        })),
      ),
    )
    .sort((a, b) => a.atMs - b.atMs)
  assert.deepEqual(event.occurrence.command, { kind: 'sceneTimeline', cues })
  const planned = cues.flatMap((c) =>
    c.body.map((leaf, i) => [
      [...event.occurrence.path, 'tracks', c.track, 'cues', c.cue, 'body', i],
      leaf,
      c.atMs,
    ]),
  )
  const dispatched = causes.filter(
    (c) => c.occurrence?.path[2] === 'tracks' && c.phase === 'command',
  )
  assert.equal(dispatched.length, planned.length)
  const first = new Map()
  for (const [i, step] of dispatched.entries()) {
    const [path, command, at] = planned[i],
      o = step.occurrence
    assert.deepEqual([o.path, o.command], [path, command])
    const clock = causes.find((q) => q.phase === 'clock' && q.clock.now >= event.clock.now + at)
    assert.deepEqual(step.clock, clock.clock, `timeline deadline ${at}`)
    const completed = causes.filter((c) => c.phase === 'leaf-completed' && c.occurrence.id === o.id)
    assert.equal(completed.length, 1)
    assert.deepEqual(completed[0].occurrence, o)
    assert(
      step.order < completed[0].order &&
        completed[0].order < (dispatched[i + 1]?.order ?? Infinity),
    )
    if (!first.has(at)) {
      first.set(at, step.order)
      // A cue group is armed by the last leaf of the preceding group.
      timers.push({ owner: i === 0 ? event : dispatched[i - 1], target: event.clock.now + at })
    }
  }
  assert.deepEqual([...first.keys()], [100, 200, 300, 400, 500, 600, 700])
  return [...first.values()]
}

// Cover implicit touch landing, explicit holds and the seven cue groups.
// A cancelled timer cannot be certified by a later matching actor pose.
function verifyEntryTimers(story, causes, timers) {
  const plans = partyPoseTimers(story.causes)
  const waits = causes.filter((c) => c.phase === 'wait-start' || c.phase === 'wait-end')
  assert.equal(waits.length, 2 * timers.length)
  for (const [i, { owner, target }] of timers.entries()) {
    const [begin, end] = waits.slice(2 * i, 2 * i + 2)
    assert.deepEqual([begin.phase, end.phase, end.waitId], ['wait-start', 'wait-end', begin.waitId])
    assert.deepEqual(begin.occurrence, owner.occurrence)
    assert.deepEqual(end.occurrence, begin.occurrence)
    assert(owner.order < begin.order)
    verifyReforgeTimerRegistration(begin, causes[0])
    if (target !== undefined) assert.equal(begin.ms, Math.max(1, target - begin.clock.now))
    else if (kind(owner) === 'faceEntityToParty') assert.equal(begin.ms, 100)
    else verifyPartyPoseTimer(begin, plans)
    const due = causes.find(
      (c) => c.phase === 'clock' && c.order > begin.order && c.clock.now >= begin.deadline,
    )
    assert(end.reason === 'deadline' && end.order > due.order)
    assert.deepEqual(end.clock, due.clock)
  }
}

function foregroundBeats(story, source, { run, before, open, battle }) {
  const actors = source.definitions.s067.entities
  for (const id of troop) assert.equal(actors.find((a) => a.id === id).behaviors?.auto, undefined)
  const part = actors.find((a) => a.id === owner).behaviors.trigger.default.flow.stages[0]
  const body = part.body.slice(0, part.body.findIndex((q) => q.kind === 'startBattle') + 1)
  const linear = before.filter((e) => e.occurrence.path.length === 2)
  assert.deepEqual(
    linear.map((e) => e.occurrence.path),
    body.map((_, i) => ['initial', i]),
  )
  const causes = story.causes.filter(
    (c) =>
      c.order >= run.order &&
      c.order < battle.order &&
      (c.runId === run.runId || c.phase === 'clock'),
  )
  let beats
  const timers = []
  for (const [i, cmd] of body.entries()) {
    const event = linear[i]
    assert.deepEqual(event.occurrence.self, { scene, entity: owner })
    if (cmd.kind === 'wait' || cmd.kind === 'faceEntityToParty') timers.push({ owner: event })
    if (cmd.kind === 'sceneTimeline') {
      assert(!beats)
      beats = timelineBeats(causes, event, cmd, timers)
    } else if (cmd.kind === 'startBattle') {
      const request = { boss: true, fieldId: 57, music: 'music.pal.040', enemyTeamId: 'team-34' }
      assert.deepEqual(event.occurrence.command, { kind: 'startBattle', request })
      assert.deepEqual(cmd, { kind: 'startBattle', ...request })
    } else assert.deepEqual(event.occurrence.command, executable(cmd))
  }
  verifyEntryTimers(story, causes, timers)
  const steps = linear.filter((e) => kind(e) === 'nudgeParty')
  assert.equal(steps.length, 5)
  assert.deepEqual(steps[0].clock, steps[1].clock)
  const schedule = [open.order, ...beats, ...steps.slice(1).map((e) => e.order)]
  assert.equal(schedule.length, 12)
  const opened = linear.find((q) => kind(q) === 'setEntityState')
  assert(Math.abs(battle.clock.now - opened.clock.now - 1800) < 100)
  return (pass) => schedule.findLastIndex((order) => order < pass.order)
}

// The two walks meet on the same script tick. Insert both leader commits
// into the trail, including the turn which never receives a separate paint.
function approach(ctx, source, views, game, path) {
  const { story } = ctx
  const clock = clocks(story, game, caveBeats(story, game, []))
  const turns = clock.actions(views[0].pass).filter((c) => c.order < path.turn.order)
  const move = turns.at(-1)?.move
  assert(move && turns.filter((q) => q.move).length === 1)
  assert.deepEqual(
    [pixel(move.before.position, game), pixel(move.state.position, game)],
    [vectors[0], landing],
  )
  let phase = clock.phase
  for (const step of turns) phase = step.move ? (phase + 1) % 4 : settle(phase)
  const lift = cycle[phase]
  assert(lift === 1 || lift === 2)
  const history = [
    { pos: [1248, 1008], dir: 2 },
    { pos: vectors[0], dir: 3 },
    { pos: landing, dir: 3 },
  ]
  const events = Map.groupBy(
    story.events.filter((e) => e.kind === 'actor'),
    (e) => e.id,
  )
  const formationAt = (pass) => formation(history, source.terrain[73], pass, game, events)
  const [first, rear] = formationAt(views[0].pass)
  const byStep = [
    { points: vectors, dir: 3, rear: 2, foot: 0 },
    { points: first, dir: 3, rear, foot: lift },
    { points: first, dir: 3, rear, foot: 0 },
    { points: first, dir: 1, rear: 1, foot: 0 },
  ]
  const changes = events
    .get('party')
    .filter(
      (e) =>
        e.order > path.open.order &&
        e.order < path.battle.order &&
        e.before &&
        (e.before.position[0] !== e.state.position[0] ||
          e.before.position[1] !== e.state.position[1]),
    )
  assert.equal(changes.length, 5)
  let from = landing,
    dir = 1
  phase = settle(phase)
  for (const [i, change] of changes.entries()) {
    const goal = destination(source.commands[i ? 12672 : 12671].operands)
    const [dx, dy] = distance(from, goal)
    const facing = quadrant(dx, dy)
    const pos = [from[0] + 16 * Math.sign(dx), from[1] + 8 * Math.sign(dy)]
    assert.deepEqual(
      [pixel(change.state.position, game), change.state.facing],
      [pos, directions[facing]],
    )
    history.push({ pos, dir })
    if (!game && facing !== dir) phase = settle(phase)
    phase = (phase + 1) % 4
    const arrived = Math.abs(dx) === 16 && Math.abs(dy) === 8
    if (game && arrived) phase = settle(phase)
    dir = facing
    from = pos
    if (i) {
      const view = views.find((v) => v.pass.order > change.order)
      const [points, rear] = formationAt(view.pass)
      byStep.push({ points, dir, rear, foot: arrived ? 0 : cycle[phase] })
    }
  }
  return { byStep, move, phase: clock.phase }
}

function inspectCrew({ row, pass }, game, stage, entry) {
  const i = stage < 0 ? Math.min(stage + 4, 2) : 3 + Math.max(stage - 7, 0)
  const { points, dir, rear, foot: lift } = entry.byStep[i]
  assert.deepEqual(row.world.camera, cameraAt(points[0]))
  checkPose({ row, pass }, game, 'party', points[0], dir, dir * 3 + lift)
  for (const [k, id] of party.entries()) {
    const p = row.cast.find((q) => q.id === id),
      heading = k ? rear : dir
    assert(p, `missing ${id}`)
    assert.deepEqual(
      [p.asset, p.position, p.facing, p.frame],
      [[2, 3, 7][k], points[k], directions[heading], 3 * heading + lift],
      `${id} at ${row.id}`,
    )
  }
}

function verifySquad(view, game, stage, paths, actors) {
  const { row, pass } = view
  const ready = stage >= 0
  inspectPresence(row, pass, actors, game, (id) => id === owner || ready)
  const visible = []
  for (const [id, actor] of actors) {
    const key = `${id} frame ${row.id}`
    if (!ready && id !== owner) {
      const event = pass.actors.get(id)
      assert.deepEqual(
        [event.drawStatus, pixel(event.position, game), event.facing],
        ['not-drawn', [actor.x, actor.y], 'down'],
        key,
      )
      continue
    }
    const pose =
      id === owner
        ? { position: [actor.x, actor.y], facing: stage >= -2 ? 'left' : 'down', frame: 0 }
        : paths.get(id)[stage]
    const dir = directions.indexOf(pose.facing)
    const frame = pose.frame === 12 ? 12 : 3 * dir + cycle[pose.frame]
    if (checkPose(view, game, id, pose.position, dir, frame)) {
      assert.equal(row.cast.find((a) => a.id === id).asset, actor.spriteNum, key)
      visible.push(id)
    }
  }
  assert(visible.includes(owner))
  return visible
}

export function elderEntry(ctx, source, views) {
  const { r, story, rows } = ctx
  const game = r.engine === 'game'
  const firstBattle = rows.findIndex((q) => q.effects.battle)
  assert(firstBattle > 0 && views.length === firstBattle, 'incomplete entry')
  const actors = new Map(
    source.scenes.s067.eventObjects
      .filter((a) => a.id >= 1342 && a.id <= 1345)
      .map((a) => [`e${a.id}`, a]),
  )
  assert.deepEqual(
    [...actors.values()].map((q) => [
      q.x,
      q.y,
      q.spriteNum,
      q.sState,
      q.triggerLabel ?? q.autoLabel,
    ]),
    [
      [1344, 1040, 138, 1, 'L_12655'],
      [1184, 896, 351, 0, 'L_12812'],
      [1184, 880, 30, 0, 'L_12806'],
      [1200, 872, 30, 0, 'L_12809'],
    ],
  )
  const paths = new Map(troop.map((id) => [id, march(actors.get(id), source.commands)]))
  const path = mainPath(ctx, source, game)
  const { move, phase, byStep } = approach(ctx, source, views, game, path)
  const beat = game
    ? originalBeats(story, source.commands, paths, path)
    : foregroundBeats(story, source, path)
  const [style, title, line] = source.commands.slice(12657, 12660)
  assert.deepEqual(
    [style.op, style.arg0, title.text, line.messageIndex],
    ['setDialogStyleBottom', 51, '韩梦慈∶', 4402],
  )
  const warning = {
    slot: 'bottom',
    speaker: title.text.slice(0, -1),
    portrait: style.arg0,
    portraitLayout: true,
    rows: [{ id: `dlg.${line.messageIndex}`, text: line.text }],
  }
  const page = r.pages[0]
  assert.deepEqual([page.id, page.scene, page.text], ['ambush', scene, line.text])
  const ready = views.find((v) => v.row.id === page.readyFrame)?.row
  assert.deepEqual([ready.dialogueWait, ready.slots[0].lines], ['bottom', [line.text]])
  const samples = new Map()
  let previous = -4
  const { turn, speech, open } = path
  for (const [i, v] of views.entries()) {
    const { pass, row } = v
    assert(
      row.id === rows[i].id && row.lit && !row.fading && !row.backdropBlack && pass.scene === scene,
      'ambush backdrop',
    )
    const stage =
      pass.order < move.order
        ? -4
        : pass.order < turn.order
          ? -3
          : pass.order < speech.order
            ? -2
            : pass.order < open.order
              ? -1
              : Math.min(11, beat(pass))
    assert(stage >= previous, 'regressing ambush beat')
    previous = stage
    assert(pass.order < open.order || pass.order > path.commits.at(-1).order, 'partial ambush')
    for (const id of ['e1340', 'e1341']) {
      const panel = pass.actors.get(id)
      assert.equal(panel.visible, stage < 0)
      if (stage >= 0)
        assert(
          panel.drawStatus === 'not-drawn' && !row.cast.some((a) => a.id === id),
          'gate still painted',
        )
    }
    if (stage === -1) checkSlotInk(row, [warning], game)
    else
      assert.deepEqual(
        [row.slots, row.marks, row.dialogueWait],
        [[], [], null],
        `warning ink ${row.id}`,
      )
    inspectCrew(v, game, stage, { byStep })
    const visible = verifySquad(v, game, stage, paths, actors)
    const earlier = samples.get(stage)
    if (!earlier) samples.set(stage, { id: row.id, at: row.atMs, visible })
    else assert.deepEqual(visible, earlier.visible)
  }
  assert(samples.has(-2), 'Han must turn for one visible beat before speaking')
  if (game) assert.equal(speech.tick, turn.tick + 1)
  else {
    const first = path.before.findIndex((e) => kind(e) === 'faceEntityToParty')
    assert(first >= 0)
    assert.deepEqual(path.before[first + 1].occurrence.command.command, { kind: 'wait', ms: 100 })
  }
  assert.deepEqual(
    [...samples.keys()],
    Array.from({ length: 16 }, (_, i) => i - 4),
    'missing ambush beat',
  )
  const hold = samples.get(-1).at - samples.get(-2).at
  assert(hold > 0 && hold < 200)
  const witnesses = [
    ['warning-turn', -2],
    ['ambush-release', 0],
    ['elder-enters', 2],
    ['west-guard', 4],
    ['east-guard', 5],
    ['elder-pose', 10],
    ['party-halt', 11],
  ].map(([id, i]) => ({ id, frame: samples.get(i).id }))
  return {
    shared: [...samples].map(([stage, q]) => [stage, q.visible]),
    witnesses,
    receipts: {
      phase,
      turnMs: hold,
      gateOrders: path.commits.map((c) => c.order),
      frames: views.length,
      byStep,
      beats: [...samples.values()].map((q) => q.id),
    },
  }
}
