import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { readWorldSpritePose } from '../world-dialogue-review.mjs'

const village = 's004'
const patrols = { e76: [872, 883], e84: [1350, 1386] }
const directions = ['down', 'left', 'up', 'right']
export const revisitAmbientActors = new Set(['e76', 'e82', 'e84'])

function patrolLegs(id, original, authored) {
  const [first, last] = patrols[id]
  const moves = original.slice(first, last + 1).flatMap(({ opcode, operands }, offset) => {
    if (opcode !== 16 && opcode !== 17) return []
    const [x, y, half] = operands
    return [{ ip: first + offset, to: [x + y + half, y - x], slow: opcode === 17 }]
  })
  const loop = authored.behaviors.auto.default.flow.stages[0].body[0]
  assert.equal(loop.mode, 'forever')
  const modern = loop.body.flatMap(({ kind, to, speed }, index) =>
    kind === 'moveEntity' ? [{ index, to: [to.col, to.row], slow: speed === 'slow' }] : [],
  )
  assert.deepEqual(
    modern.map(({ to, slow }) => ({ to, slow })),
    moves.map(({ to, slow }) => ({ to, slow })),
    `${id}: authored patrol must follow the original waypoints`,
  )
  return moves.map((move, i) => ({
    ...move,
    index: modern[i].index,
    from: moves[(i + moves.length - 1) % moves.length].to,
  }))
}

function inLeg(leg, position) {
  return leg.from.every(
    (value, axis) =>
      position[axis] >= Math.min(value, leg.to[axis]) &&
      position[axis] <= Math.max(value, leg.to[axis]),
  )
}

function inspectWalk(engine, rows, legs, phases, fail) {
  const game = engine === 'game'
  const source = game ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'
  const steps = rows.filter(
    ({ kind, source: cause, before, state }) =>
      kind === 'actor' && cause === source && before && !equal(before.position, state.position),
  )
  let last
  for (const step of steps) {
    const before = continuousGrid(step.before.position, engine)
    const after = continuousGrid(step.state.position, engine)
    const sourceIndex = game
      ? step.state.autoIp
      : step.state.behavior?.auto?.cursor?.resume?.frames?.at(-1)?.index
    const leg = legs.find((entry) => (game ? entry.ip : entry.index) === sourceIndex)
    if (!leg || !inLeg(leg, before)) {
      fail('motion-outside-authored-leg', { order: step.order, sourceIndex, before, after })
      continue
    }
    const axis = leg.from[0] === leg.to[0] ? 1 : 0
    const distance = leg.to[axis] - before[axis]
    const speed = leg.slow ? 0.25 : 0.375
    const limit = game ? speed * 2 : speed
    const expected = [...before]
    expected[axis] += Math.sign(distance) * Math.min(Math.abs(distance), speed)
    if (Math.abs(distance) < limit) expected[axis] = leg.to[axis]
    if (!equal(after, expected) || (last && !equal(before, last.after)))
      fail('unexpected-patrol-step', { order: step.order, before, after, expected })
    if (last && last.leg !== leg) {
      const next = legs[(legs.indexOf(last.leg) + 1) % legs.length]
      if (!equal(last.after, last.leg.to) || leg !== next)
        fail('skipped-patrol-waypoint', { order: step.order, previous: last.leg, leg })
    }
    if (last?.leg === leg) {
      const ticks = step.tick - last.step.tick
      const beat = leg.slow ? 2 : 1
      const duringOriginalDialogue =
        game &&
        phases.some(({ startedAt, endedAt }) => startedAt <= step.atMs && endedAt >= last.step.atMs)
      if (ticks < beat || (ticks > beat && !duringOriginalDialogue))
        fail('patrol-beat', { order: step.order, ticks, beat })
    }
    last = { step, leg, after }
  }
  if (steps.length < 2) fail('missing-patrol-movement', { steps: steps.length })
  return { steps: steps.length, firstOrder: steps[0]?.order, lastOrder: steps.at(-1)?.order }
}

export async function inspectRevisitAmbient(record, trace, source) {
  const { engine, report } = record
  const game = engine === 'game'
  const views = new Map(
    trace.worldRenders
      .filter(({ scene, atMs }) => scene === village && atMs <= report.storyEnd)
      .map((view) => [view.renderId, view]),
  )
  const findings = new Map()
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const evidence = {}
  for (const id of revisitAmbientActors) {
    const original = source.actors[Number(id.slice(1))]
    const rows = trace.events.filter(
      (row) => row.scene === village && row.id === id && row.atMs <= report.storyEnd,
    )
    const byRender = new Set()
    const poses = new Map()
    const matchedResources = new Map()
    const frames = new Set()
    let visible = 0
    let previousIdle
    const fail = (issue, detail) => {
      const key = `${id}/${issue}`
      if (!findings.has(key)) findings.set(key, { engine, id, issue, ...detail })
    }
    const legs = patrols[id] && patrolLegs(id, source.commands, source.authored[id])
    const motion = legs
      ? inspectWalk(engine, rows, legs, report.phases, fail)
      : { fixedAt: [original.x, original.y] }
    const commits = rows.filter(
      ({ kind, source: cause }) =>
        kind === 'actor' &&
        (game
          ? ['commit:scene-materialized', 'commit:npcWalkTo']
          : ['commit:scene-ready', 'commit:meta.entity.pos']
        ).includes(cause),
    )
    let cursor = -1
    for (const row of rows) {
      if (row.kind !== 'actor-render') continue
      const { state, renderId, throughRenderId } = row
      for (let paint = renderId; paint <= throughRenderId; paint++) {
        const view = views.get(paint)
        if (!view) continue
        const { camera } = view.view
        const [left, top, width, height] = state.geometry.worldRect
        const x = left - camera.x
        const y = top - camera.y + 4
        const drawn = state.drawStatus === 'drawn'
        const inView = x < 320 && x >= -width && y < 200 && y >= -height
        if (byRender.has(paint) || !state.visible || inView !== drawn)
          fail('patrol-render-admission', {
            renderId: paint,
            drawn,
            inView,
            visible: state.visible,
          })
        byRender.add(paint)
        while (commits[cursor + 1]?.order < view.order) cursor++
        const position = continuousGrid(state.position, engine)
        if (legs && cursor >= 0 && !equal(state.position, commits[cursor].state.position))
          fail('patrol-draw-at-uncommitted-position', {
            renderId: paint,
            position,
            commit: commits[cursor].order,
          })
        if (!legs && !equal(position, continuousGrid(motion.fixedAt, 'game')))
          fail('idle-actor-displaced', { renderId: paint, position })
        if (!drawn) continue
        visible++
        frames.add(state.frame)
        if (!legs) {
          if (
            previousIdle?.paint === paint - 1 &&
            previousIdle.frame !== state.frame &&
            state.frame !== 4 &&
            state.frame !== (previousIdle.frame === 4 ? 0 : (previousIdle.frame + 1) % 4)
          )
            fail('idle-animation-order', {
              renderId: paint,
              previous: previousIdle.frame,
              frame: state.frame,
            })
          previousIdle = { paint, frame: state.frame }
        }
        const direction = directions.indexOf(state.facing)
        if (
          state.assetId !== (game ? original.spriteNum : `sprite-${original.spriteNum}`) ||
          (legs && (direction < 0 || Math.floor(state.frame / 3) !== direction)) ||
          (!legs && (state.facing !== 'down' || state.frame < 0 || state.frame > 4))
        ) {
          fail('patrol-draw-pose', {
            renderId: paint,
            asset: state.assetId,
            frame: state.frame,
            facing: state.facing,
          })
          continue
        }
        if (!poses.has(state.frame))
          poses.set(state.frame, await readWorldSpritePose(original.spriteNum, state.frame))
        const shape = poses.get(state.frame)
        const resourceKey = `${state.frameResourceId}/${state.frame}`
        if (!matchedResources.has(resourceKey)) {
          const resource = resources.get(state.frameResourceId)
          matchedResources.set(
            resourceKey,
            resource &&
              equal([resource.width, resource.height], [shape.width, shape.height]) &&
              equal(resource.pixels, [...shape.pixels]) &&
              equal(resource.opaque, [...shape.opaque]),
          )
        }
        if (!matchedResources.get(resourceKey))
          fail('patrol-draw-resource', {
            renderId: paint,
            resource: state.frameResourceId,
            frame: state.frame,
          })
        const [col, row] = position
        const expected = [
          16 * (col - row) - Math.floor(shape.width / 2),
          8 * (col + row) + 7 - shape.height,
          shape.width,
          shape.height,
        ]
        if (!equal(state.geometry.worldRect, expected))
          fail('patrol-draw-origin', {
            renderId: paint,
            actual: state.geometry.worldRect,
            expected,
          })
      }
    }
    const missingCycle = !legs && [0, 1, 2, 3].some((frame) => !frames.has(frame))
    if (byRender.size !== views.size || visible < 1 || frames.size < 2 || missingCycle)
      fail('missing-ambient-draw-or-animation', {
        processed: byRender.size,
        expected: views.size,
        visible,
        frames: [...frames],
      })
    evidence[id] = { ...motion, worldDraws: byRender.size, visible, frames: [...frames] }
  }
  return { evidence, findings: [...findings.values()] }
}
