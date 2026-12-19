import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { villageDraws } from './village-actor-draws.mjs'

const villager = 'e76'
const village = 's004'
const sprite = 32

function originalPatrol(commands) {
  const entry = commands.findIndex(({ label }) => label === 'L_872')
  const exit = commands.findIndex(({ to }, index) => index > entry && to === 'L_872')
  assert(entry >= 0 && exit > entry, 'missing original Wang Xiaohu patrol loop')
  return commands.slice(entry, exit).map(({ opcode, operands: [x, y, half] }) => {
    assert([16, 17].includes(opcode), 'unexpected command in the original village patrol')
    return {
      destination: [y + x + half, y - x],
      speed: opcode === 17 ? 0.25 : 0.375,
    }
  })
}

export function inspectVillagePatrol(engine, trace, commands, event) {
  const beats = originalPatrol(commands)
  const home = continuousGrid([event.x, event.y], 'game')
  let current = home
  let completed = 0
  let steps = 0
  const directions = new Map()
  const recordDirection = (position, direction) => {
    const key = JSON.stringify(position)
    if (!directions.has(key)) directions.set(key, new Set())
    directions.get(key).add(direction)
  }
  recordDirection(home, 'down')
  const findings = []
  const fail = (issue, detail) => {
    if (findings.some((finding) => finding.issue === issue)) return
    findings.push({ engine, issue, ...detail })
  }

  const rows = trace.events.filter((e) => e.id === villager && e.scene === village)
  for (const record of rows) {
    if (record.kind !== 'actor') continue
    const { position, visible, state, sprite: asset } = record.state
    if (asset !== sprite || !visible || state !== 2)
      fail('village-patrol-actor-state', { order: record.order, actual: record.state })
    const next = continuousGrid(position, engine)
    if (equal(next, current)) continue
    const { destination, speed } = beats[completed % beats.length]
    const axis = destination[0] === current[0] ? 1 : 0
    const distance = destination[axis] - current[axis]
    // PAL_NPCWalkTo snaps on either short pixel axis. On these
    // diagonals the vertical threshold corresponds to two grid steps.
    const limit = engine === 'game' ? speed * 2 : speed
    const magnitude = Math.abs(distance) < limit ? Math.abs(distance) : speed
    const expected = [...current]
    expected[axis] += Math.sign(distance) * magnitude
    if (!equal(next, expected)) {
      fail('village-patrol-movement', { order: record.order, current, next, expected, destination })
      break
    }
    const direction = axis === 0 ? (distance > 0 ? 'right' : 'left') : distance > 0 ? 'down' : 'up'
    recordDirection(current, direction)
    recordDirection(next, direction)
    current = next
    steps++
    if (equal(current, destination)) completed++
  }
  if (completed < beats.length) fail('village-patrol-loop-incomplete', { completed })

  const expectedDraws = trace.worldRenders.filter((v) => v.scene === village).length
  const inspectedDraws = new Set()
  let visibleDraws = 0
  const frames = new Map()
  for (const { renderId: id, state } of villageDraws(
    { trace, rows, engine, original: event },
    fail,
  )) {
    if (inspectedDraws.has(id)) fail('village-patrol-duplicate-draw', { renderId: id })
    inspectedDraws.add(id)
    const { position, facing, frame, drawStatus } = state
    if (drawStatus !== 'drawn') continue
    visibleDraws++
    const base = 3 * ['down', 'left', 'up', 'right'].indexOf(facing)
    const expected = directions.get(JSON.stringify(continuousGrid(position, engine)))
    if (
      !expected?.has(facing) ||
      !Number.isInteger(frame) ||
      base < 0 ||
      frame < base ||
      frame > base + 2
    )
      fail('village-patrol-direction-frames', { renderId: id, facing, frame })
    if (!frames.has(facing)) frames.set(facing, new Map())
    frames.get(facing).set(JSON.stringify(position), frame)
  }
  if (inspectedDraws.size !== expectedDraws)
    fail('village-patrol-missing-draws', {
      inspected: inspectedDraws.size,
      expected: expectedDraws,
    })
  for (const [facing, poses] of frames) {
    if (poses.size >= 6 && new Set(poses.values()).size < 2)
      fail('village-patrol-frozen-gait', { facing, poses: poses.size })
  }
  if (!visibleDraws) fail('village-patrol-never-drawn', {})
  return {
    engine,
    steps,
    completedWaypoints: completed,
    nativeDraws: inspectedDraws.size,
    visibleDraws,
    findings,
  }
}
