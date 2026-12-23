import assert from 'node:assert/strict'
import { waitRefresh } from './suzhou-city-exits.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// PAL snaps when either remaining component is below twice the speed,
// then resets the gait on that same beat. For instance the short first
// leg of L_9082 takes two updates and ends on a ten-pixel stride.
export function steps([x, y], op, phase = 0) {
  const [a, b] = destination(op.operands)
  const speed = op.opcode === 0x10 ? 3 : 2
  assert(op.opcode === 0x10 || op.opcode === 0x11)
  const steps = []
  do {
    const dx = a - x,
      dy = b - y,
      dir = quadrant(dx, dy)
    if (Math.min(Math.abs(dx), Math.abs(dy)) < speed * 2) {
      x = a
      y = b
    } else {
      assert.equal(Math.abs(dx), 2 * Math.abs(dy), 'non-diagonal serpent walk')
      x += Math.sign(dx) * speed * 2
      y += Math.sign(dy) * speed
    }
    phase = x === a && y === b ? 0 : (phase + 1) % 4
    steps.push([[x, y], dir, dir * 3 + cycle[phase]])
  } while (x !== a || y !== b)
  return steps
}

// After a final snap Reforge runs a real 100ms hold. Its deadline
// may fall just after the next sampled world tick. Require the last
// step until that precise refresh and the hide on that same refresh.
function departure(story, views, id, last) {
  const commands = story.causes.filter(
    (c) => c.phase === 'command' && c.occurrence?.self?.entity === id,
  )
  const hide = commands.findIndex((c) => c.occurrence.command.command?.kind === 'setEntityState')
  const wait = commands[hide - 1],
    remove = commands[hide]
  assert(
    wait && remove && wait.tick === last.tick + 1 && wait.order > last.order,
    `missing final hold ${id}`,
  )
  const first = views.findIndex((v) => v.pass.order > wait.order)
  const after = views.findIndex((v) => v.pass.order > remove.order)
  assert(first >= 0 && after > first, `missing final refresh ${id}`)
  const due = waitRefresh(story, views.slice(first, after + 1), id)(wait, last.clock)
  assert.deepEqual(
    [
      wait.occurrence.command.command,
      remove.occurrence.command.command,
      remove.clock,
      views[after].pass.causalFrame,
    ],
    [
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityState', state: 0, target: { scene: 's035', entity: id } },
      due,
      due,
    ],
    `wrong exit refresh ${id}`,
  )
  return remove.order
}

// Start from the 030 handoff while the steward is still in motion.
// In 030 the steward leaves the viewport on stride ten. His automatic
// walk continues until the save commits. Derive the initial phase from
// the authenticated checkpoint, independently of the first 031 draw.
function stewardStride(game, story) {
  const entry = suzhouEntry(story, game)
  if (game) {
    if (entry.order !== 0) return 10
    const e = entry.payload.gs.allEventObjects[575]
    const phase = (1008 - e.x) / 6
    assert(Number.isInteger(phase) && phase >= 10 && phase < 39)
    assert.deepEqual(
      [e.y, e.facing, e.scriptedFrame, e.autoCursor.ip],
      [1304 - 3 * phase, 'left', phase % 4, 9028],
    )
    return phase
  }
  const { sceneRuntime, world } = entry.inputPayload
  const { motion, facing } = sceneRuntime.s034.entities.e575
  const { phase } = motion.gait
  assert(Number.isInteger(phase) && phase >= 10 && phase < 39)
  assert.deepEqual([facing, motion.gait.source, motion.gait.owner], ['left', 'auto', 'e575'])
  assert.deepEqual(motion.move.to, { col: 93, row: 50, height: 0 })
  assert.deepEqual(world.script.entityPos.s034.e575, {
    col: 113 - (3 * phase) / 8,
    row: 50,
    height: 0,
  })
  return phase
}

// The three fleeing maids begin together on the first active garden
// update. They must vanish one update after the final arrival.
export function runner({ commands, game, story }, views, id, actor) {
  const hall = id === 'e575'
  const scene = views[0].pass.scene
  const phase = hall ? stewardStride(game, story) : 0
  const route = hall
    ? [[[1008 - 6 * phase, 1304 - 3 * phase], 1, 3 + cycle[phase % 4]]]
    : [[[actor.x, actor.y], actor.direction, actor.direction * 3]]
  let ip = hall ? 9028 : Number(actor.autoLabel.slice(2))
  while (commands[ip].opcode === 0x10) {
    route.push(...steps(route.at(-1)[0], commands[ip++], phase))
  }
  assert.deepEqual(commands[ip].operands, [65535, 0, 0])
  assert.equal(commands[ip].opcode, 0x49)
  const lock = story.events.findLast((e) => e.kind === 'control' && e.scene === scene && !e.state)
  const clock = story.causes.filter(
    (c) =>
      c.scene === scene &&
      (!hall || game || c.after?.tick <= lock.tick) &&
      (game
        ? c.phase === 'auto-batch-start'
        : c.phase === 'cadence' &&
          c.before.tick < c.after.tick &&
          c.lifecycle.activations.some((a) => a.entity === id && !a.aborted)),
  )
  if (!game && !hall) {
    const order = departure(story, views, id, clock[route.length - 2])
    clock.splice(route.length - 1, Infinity, { order })
  }
  let cursor = 0,
    painted = 0,
    previous
  const seen = new Set()
  for (const view of views) {
    const { row, pass } = view,
      key = `${id} run at ${row.id}`
    while (clock[cursor]?.order < pass.order) cursor++
    const expected = route[cursor]
    if (expected) {
      if (checkPose(view, game, id, ...expected)) painted++
      if (previous != null) assert(cursor === previous || cursor === previous + 1, `missing ${key}`)
      seen.add(cursor)
    } else assert.equal(pass.actors.get(id)?.visible, false, `late exit ${key}`)
    previous = cursor
  }
  assert(painted || id === 'e597', `no visible ${id} run`)
  if (!hall) {
    assert.equal(seen.size, route.length, `incomplete ${id} run`)
    assert(cursor >= route.length, `no ${id} exit`)
  }
  return { steps: seen.size, painted }
}
