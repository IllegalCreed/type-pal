import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { caveBeats, clocks, roomParty } from './suzhou-cave-party.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { runners } from './suzhou-fox-flights.mjs'
import { FOX_ROUTE } from './suzhou-fox-route.mjs'
import { GATE_ROUTE } from './suzhou-gate-route.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { interactionClock, streetTriggers } from './suzhou-street-receipts.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions, leader } from './suzhou-world-draws.mjs'

const scene = 's047'
const door = 'e757'
const speakers = ['e769', 'e768']
const leaf = (c) => c.occurrence?.command?.command

// Reloading the preceding save must not put any of the maids back
// on her initial tile. Reconstruct the final positions from the scripts
// so that both the native cast and Yueru's collision checks use them.
function carried(config, actor) {
  const { commands, game, story } = config
  const op = script(commands)
  const id = `e${actor.id}`
  if (id === 'e760') return { ...actor, sState: op(9549, 0x49)[1] }
  if (id === 'e761') {
    const [, dx, dy] = op(9418, 0x7d)
    return { ...actor, x: actor.x + dx, y: actor.y + dy, direction: op(9419, 0xf)[0] }
  }
  if (!runners.includes(id)) return actor
  const [, first] = op(Number(actor.triggerLabel.slice(2)) + 1, 0x24)
  let ip = first
  while (commands[ip].opcode === 0x10) ip++
  const [x, y] = destination(op(ip - 1, 0x10))
  const [direction, frame] = op(ip, 0xf)
  const end = ip + 2
  assert.deepEqual(commands[end], { op: 'end' })
  if (game) {
    const updates = story.causes.filter((c) => c.phase === 'auto-step' && c.actor === actor.id)
    const visits = story.causes.filter((c) => c.phase === 'auto-batch-start' && c.scene === scene)
    assert.deepEqual(
      updates.map((c) => c.tick),
      visits.map((c) => c.tick),
      id,
    )
    for (const c of updates) {
      const { position, frame: pose, facing } = c.before
      assert.deepEqual(
        [c.before.ip, c.occurrence.ip, position, pose, facing],
        [end, end, [x, y], frame, directions[direction]],
        id,
      )
      assert.deepEqual(c.before, c.after, `restarted ${id}`)
    }
  } else
    assert(
      !story.causes.some(
        (c) =>
          c.phase === 'command' &&
          c.occurrence?.timing === 'auto' &&
          c.occurrence.self.entity === id,
      ),
      `restarted ${id}`,
    )
  return { ...actor, x, y, direction, currentFrameNum: frame }
}

function conversation({ game, story }, views) {
  const starts = [...streetTriggers(story, game, scene)].filter(
    (c) => speakers.includes(c.id) || c.id === door,
  )
  assert.deepEqual(
    starts.map((c) => c.id),
    [...speakers, door, door],
  )
  const interval = interactionClock(story, game)
  return starts.map(({ id, trigger }) => {
    const { start, stop } = interval(trigger, id)
    const first = views.find((v) => v.pass.order > start.order)
    assert(first && first.pass.order < stop.order, `unpainted search ${id}`)
    return { id, trigger, start, first }
  })
}

function turnToParty(config, views, actor, contact) {
  const { story, game } = config
  const { id, start, first } = contact
  const [x, y] = leader(first.row).position
  const dir = directions.indexOf(leader(first.row).facing)
  assert.deepEqual([x - actor.x, y - actor.y, dir], [16, -8, 0], `search tile ${id}`)
  const face = (dir + 2) % 4
  const changed = story.events.filter(
    (e) => e.kind === 'actor' && e.id === id && e.before && e.before.facing !== e.state.facing,
  )
  assert.equal(changed.length, 1, `turn to party ${id}`)
  const [event] = changed
  if (game) assert.deepEqual([event.tick, event.source], [start.tick, 'commit:tickSceneInput'])
  else {
    const call = story.causes.find((c) => c.phase === 'command' && c.runId === start.runId)
    assert.deepEqual(leaf(call), { kind: 'faceEntityToParty', target: { scene, entity: id } }, id)
    assert(call.order < event.order && call.tick === event.tick, id)
  }
  assert(event.order < first.pass.order, `late turn ${id}`)
  const frames = []
  for (const v of views) {
    const d = v.pass.order < event.order ? actor.direction : face
    if (
      checkPose(v, game, id, [actor.x, actor.y], d, d * actor.nSpriteFrames) &&
      frames.at(-1)?.dir !== d
    )
      frames.push({ dir: d, frame: v.row.id })
  }
  assert.deepEqual(
    frames.map((f) => f.dir),
    [actor.direction, face],
    id,
  )
  assert.equal(frames[1].frame, first.row.id, id)
  return frames
}

// The open page declares a non-looping still. Its fixed frame remains
// authoritative while the base action is installed, including in fade-out.
function openPage(story, after) {
  const actions = story.causes.filter((c) => c.phase === 'action-installed' && c.installed.length)
  assert.equal(actions.length, 1, 'gate action install')
  const [event] = actions
  const [entry] = event.installed
  assert(
    event.order > after.order &&
      event.installed.length === 1 &&
      entry.entity === door &&
      !entry.override,
    'gate action base',
  )
  assert.deepEqual(entry.base.state.binding, { sprite: 'sprite-255', action: 'open', loop: false })
  const log = story.causes.filter((c) => c.phase === 'action-gate' && c.entity === door)
  const frames = story.causes.filter((c) => c.phase === 'action-frame-start' && c.installed.length)
  assert(log.length && log.length === frames.length, 'gate frame coverage')
  for (const [i, c] of log.entries()) {
    const { inputs } = c
    assert.deepEqual(frames[i].installed, event.installed, 'advanced open page')
    assert(
      c.paused &&
        c.trackId === entry.base.trackId &&
        c.order === frames[i].order + 1 &&
        inputs.fixed &&
        inputs.explicit &&
        inputs.visible &&
        inputs.present,
      'lost fixed gate pose',
    )
  }
  return log.length
}

function opening(config, views, actor, inspect, unlock) {
  const { game, commands, story } = config
  const calls = story.causes.filter(
    (c) => c.phase === 'command' && c.runId === unlock.trigger.runId,
  )
  const raw = script(commands)
  const changes = story.events.filter(
    (e) => e.kind === 'actor' && e.id === door && e.before?.state === 2 && e.state.state === 1,
  )
  assert.equal(changes.length, 1, 'stone gate becomes passable')
  const change = changes[0]
  const swaps = calls.filter((c) =>
    game ? c.command.opcode === 0x14 : leaf(c)?.kind === 'setEntityFrame',
  )
  const frames = [9665, 9667, 9669].map((ip) => raw(ip, 0x14)[0])
  assert.deepEqual(frames, [1, 2, 3])
  assert.deepEqual(
    swaps.map((c) => (game ? c.command.operands[0] : leaf(c).frame)),
    frames,
    'opening sequence',
  )
  assert(change.order < swaps[0].order && change.tick === swaps[0].tick, 'gate collision switch')
  const paused = game ? 0 : openPage(story, swaps[2])
  const poses = []
  for (const v of views) {
    const frame = swaps.filter((c) => c.order < v.pass.order).length
    if (
      checkPose(v, game, door, [actor.x, actor.y], actor.direction, frame) &&
      poses.at(-1)?.value !== frame
    )
      poses.push({ value: frame, frame: v.row.id, tick: v.pass.tick })
  }
  assert.deepEqual(
    poses.map((p) => p.value),
    [0, ...frames],
    'gate poses',
  )
  assert(
    poses[0].frame <= inspect.first.row.id && inspect.first.row.id < poses[1].frame,
    'gate opened before inspection',
  )
  for (const [i, c] of swaps.entries())
    assert.equal(poses[i + 1].tick, c.tick, `late gate pose ${i + 1}`)
  return { poses, paused }
}

export function gateDen(config, views) {
  const { game, story, scenes } = config
  const objects = scenes[scene].eventObjects.map((a) => carried(config, a))
  const cast = new Map(objects.map((a) => [`e${a.id}`, a]))
  const talks = conversation(config, views)
  const greetings = {}
  for (const [id, a] of cast) {
    if (!a.spriteNum || a.sState <= 0 || id === door) continue
    if (speakers.includes(id)) {
      greetings[id] = turnToParty(
        config,
        views,
        a,
        talks.find((t) => t.id === id),
      )
      continue
    }
    const frame = a.nSpriteFrames * a.direction + a.currentFrameNum
    for (const v of views) checkPose(v, game, id, [a.x, a.y], a.direction, frame)
  }
  const gate = opening(config, views, cast.get(door), talks[2], talks[3])
  const clock = clocks(story, game, caveBeats(story, game, []))
  // Game consumes the search as a stationary field tick. Reforge may
  // receive it between field ticks. The item menu has its own owner.
  if (!game) {
    const free = clock.actions
    clock.actions = (pass) => [
      ...free(pass),
      ...talks.slice(0, 3).map((c) => ({ order: c.start.order })),
    ]
  }
  const trail = fixedRoutePlan('game', FOX_ROUTE.at(-1))
    .steps.slice(-6)
    .map(({ to: pos }) => ({ pos, dir: 3 }))
  const room = { ...scenes[scene], eventObjects: objects }
  const motion = roomParty({ ...config, scenes: { [scene]: room } }, clock, views, trail)
  const route = GATE_ROUTE.flatMap((leg) => fixedRoutePlan('game', leg).steps)
  const exit = cast.get('e758')
  assert.equal(clock.gait.length, route.length, 'estate step count')
  assert.deepEqual(trail.at(-1), { pos: [exit.x, exit.y], dir: 1 }, 'gate transfer')
  const witnesses = gate.poses
    .slice(1)
    .map(({ frame, value }) => ({ id: `open-gate-${value}`, frame }))
  return { gate, greetings, motion, gait: clock.gait, witnesses }
}
