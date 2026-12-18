import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'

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

  for (const record of trace.events) {
    if (record.id !== villager || record.scene !== village || record.kind !== 'actor') continue
    const { position, visible, state, sprite: asset } = record.state
    if (asset !== sprite || !visible || state !== 2)
      fail('village-patrol-actor-state', { order: record.order, actual: record.state })
    const next = continuousGrid(position, engine)
    if (equal(next, current)) continue
    const { destination, speed } = beats[completed % beats.length]
    const axis = destination[0] === current[0] ? 1 : 0
    const distance = destination[axis] - current[axis]
    // PAL's two-pixel-axis snap test can finish a partial last step earlier.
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

  const views = new Map(
    trace.worldRenders
      .filter(({ scene }) => scene === village)
      .map(({ renderId, view }) => [renderId, view]),
  )
  const inspectedDraws = new Set()
  let visibleDraws = 0
  const frames = new Map()
  for (const record of trace.events) {
    if (record.id !== villager || record.scene !== village || record.kind !== 'actor-render')
      continue
    const { position, facing, geometry, frame, drawStatus } = record.state
    for (let id = record.renderId; id <= record.throughRenderId; id++) {
      const camera = views.get(id)?.camera
      const rect = geometry?.worldRect
      if (!camera || !rect) {
        fail('village-patrol-missing-draw-geometry', { renderId: id })
        continue
      }
      if (inspectedDraws.has(id)) fail('village-patrol-duplicate-draw', { renderId: id })
      inspectedDraws.add(id)
      const [left, top, width, height] = rect
      const x = left - camera.x
      const y = top - camera.y + 4
      const inView = x < 320 && x >= -width && y < 200 && y >= -height
      if (inView !== (drawStatus === 'drawn'))
        fail('village-patrol-viewport-admission', { renderId: id, camera, rect, drawStatus })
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
  }
  if (inspectedDraws.size !== views.size)
    fail('village-patrol-missing-draws', { inspected: inspectedDraws.size, expected: views.size })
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

function coverCell([tileId, [left, top, width, height], depth], [cameraX, cameraY], map) {
  const x = left + cameraX + 16
  const y = top + cameraY + height - 7
  const row = y / 8
  const half = row % 2
  const col = (x - 16 * half) / 32
  const layer = (depth - y - 7) % 8
  const tileHeight = map.layers[layer]?.heights?.[row]?.[col]
  if (
    width !== 32 ||
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    tileHeight < 1 ||
    depth !== y + 7 + layer + 8 * tileHeight ||
    map.layers[layer]?.tiles?.[row]?.[col] !== tileId
  )
    return null
  return { col, y: Math.trunc(row / 2), half, topDepth: y + tileHeight * 16 }
}

export function canCover({ id, position: [x, y], rect: [, , width, height] }, cell, actors) {
  const party = id === 'party' || id.startsWith('party-member-')
  const layer = party ? 6 : 2 + 8 * (actors[Number(id.slice(1))]?.sLayer ?? 0)
  const sx = x - Math.floor(width / 2) - Math.floor(layer / 2)
  const sy = y + (party ? 4 : 7)
  if (cell.topDepth < sy) return false
  const half = Number(sx % 32 !== 0)
  const widthRadius = Math.floor(width / 2)
  const start = Math.trunc((sx - widthRadius) / 32)
  const end = Math.trunc((sx + widthRadius) / 32)
  const row = cell.y - (cell.half !== half ? half : 0)
  if (row < Math.trunc((sy - height - 15) / 16) || row > Math.trunc(sy / 16)) return false
  if (cell.half === half) return cell.col >= start - 1 && cell.col <= end + 1
  const edge = cell.col + (half ? 0 : 1)
  return edge >= start && edge <= end + 1
}

export function comparePatrolCover(
  tile,
  observed,
  other,
  map,
  actors,
  patrolIds = new Set([villager]),
) {
  const cell = coverCell(tile, observed.camera, map)
  if (!cell) return false
  const sources = observed.cast.filter((pose) => canCover(pose, cell, actors))
  return (
    sources.length === 1 &&
    patrolIds.has(sources[0].id) &&
    !other.cast.some((pose) => canCover(pose, cell, actors))
  )
}
