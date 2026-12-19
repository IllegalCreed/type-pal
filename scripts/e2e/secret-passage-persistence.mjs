import { isDeepStrictEqual as equal } from 'node:util'
import { renderedPoseEvidence } from './npc-rendered-poses.mjs'

const bedroom = 's001'
const cover = 'e8'
const trigger = 'e9'
const closed = [1376, 288]
const entrance = [1376, 272]
const opening = [closed, [1380, 290], [1384, 292], [1388, 294], [1392, 296]]
const worldPx = ([col, row, height = 0]) => [16 * (col - row), 8 * (col + row) - 16 * height]
const position = (point, engine) => (engine === 'game' ? point.slice(0, 2) : worldPx(point))
const leaf = (row) => row.occurrence?.command?.command
const compact = (samples) =>
  samples.filter((row, index) => index === 0 || !equal(row.position, samples[index - 1].position))

function savedPassage(payload, engine) {
  if (!payload) return null
  if (engine === 'game') {
    const lid = payload.gs?.allEventObjects?.find(({ id }) => id === 8)
    const event = payload.gs?.allEventObjects?.find(({ id }) => id === 9)
    if (!lid || !event) return null
    return {
      cover: [lid.x, lid.y],
      trigger: [event.x, event.y],
      rearmed:
        event.sState > 0 &&
        event.triggerMode === 2 &&
        event.triggerLabel === 'L_94' &&
        event.triggerResume?.ip === 94,
    }
  }
  const script = payload.world?.script
  const positions = script?.entityPos?.[bedroom]
  const behavior = script?.behaviors?.entities?.[bedroom]?.[trigger]
  if (!positions?.e8 || !positions.e9 || !behavior) return null
  const stored = ({ col, row, height }) => position([col, row, height], engine)
  return {
    cover: stored(positions.e8),
    trigger: stored(positions.e9),
    rearmed:
      script.entityState?.[bedroom]?.[trigger] !== 0 &&
      equal(behavior.triggerActivation, { kind: 'use', value: { on: 'interact', range: 2 } }) &&
      equal(behavior.trigger?.selection, { kind: 'use', value: 'legacy-002' }) &&
      equal(behavior.trigger?.cursor?.at, { kind: 'stage', stage: 'initial' }),
  }
}

function reentry(trace, visit) {
  const again = trace.worldRenders.find((row) => row.scene === bedroom && row.sceneVisit > visit)
  if (!again) return { status: 'room-not-reentered' }
  const started = trace.causes.find(
    (row) =>
      row.scene === bedroom &&
      row.sceneVisit === again.sceneVisit &&
      ((row.phase === 'command' && row.actor === 9 && row.command?.label === 'L_94') ||
        (row.phase === 'run-started' &&
          row.author?.entity === trigger &&
          row.author?.behavior === 'legacy-002')),
  )
  return started
    ? { status: 'native-trigger-observed', visit: again.sceneVisit, order: started.order }
    : { status: 'room-reentered-without-trigger', visit: again.sceneVisit, render: again.renderId }
}

function inspectCoverPaints(trace, presentation, reset, inVisit, issue) {
  const nativeDraws = renderedPoseEvidence(trace, cover, bedroom).filter(
    (row) => inVisit(row) && row.drawStatus === 'drawn',
  )
  const beforeDraws = compact(
    nativeDraws
      .filter(({ order }) => order < reset.order)
      .map((row) => ({
        order: row.order,
        renderId: row.renderId,
        position: worldPx(row.position),
      })),
  )
  if (
    !equal(
      beforeDraws.map((row) => row.position),
      opening,
    )
  )
    issue('wrong-secret-passage-cover-opening-draws', { actual: beforeDraws })
  const closedRect = nativeDraws[0]?.geometry?.worldRect
  let outside = 0
  let after
  let openingMismatch
  let missingDraw
  let worldIndex = 0
  const actualDraws = new Map(nativeDraws.map((draw) => [draw.renderId, draw]))
  const visible = []
  for (const frame of presentation.frames) {
    const world = presentation.worlds[frame.world]
    if (!frame.painted || frame.effects.held || frame.effects.blackHold || world?.scene !== bedroom)
      continue
    if (!Buffer.from(presentation.pixels[frame.pixels], 'base64').some((value) => value > 7))
      continue
    while (trace.worldRenders[worldIndex + 1]?.atMs <= frame.atMs) worldIndex++
    const native = trace.worldRenders[worldIndex]
    if (!native || native.atMs > frame.atMs || !inVisit(native)) continue
    const [cx, cy] = world.camera
    const camera = [native.view?.camera?.x, native.view?.camera?.y]
    const drawn = actualDraws.get(native.renderId)
    const pose = world.cast.find(({ id }) => id === cover)
    if (frame.atMs < reset.atMs) {
      // Several paints can show one native step. Check each before collapsing
      // repeated positions, or a single lost or misplaced cover disappears.
      const expected = drawn && worldPx(drawn.position)
      if (expected && equal(pose?.position, expected) && equal(world.camera, camera)) {
        visible.push({ frame: frame.id, position: pose.position })
      } else {
        openingMismatch ??= {
          frame: frame.id,
          renderId: native.renderId,
          expected,
          actual: pose?.position,
          expectedCamera: camera,
          camera: world.camera,
        }
      }
      continue
    }
    if (native.order <= reset.order || !closedRect || !equal(world.camera, camera)) continue
    const [x, y, width, height] = closedRect
    if (x + width <= cx || x >= cx + 320 || y + height <= cy || y >= cy + 200) {
      outside++
      continue
    }
    if (
      !drawn ||
      !pose ||
      !equal(pose.position, closed) ||
      !equal(worldPx(drawn.position), closed)
    ) {
      missingDraw ??= { frame: frame.id, renderId: native.renderId, actual: pose?.position }
    } else {
      after ??= { frame: frame.id, renderId: native.renderId, position: pose.position }
    }
  }
  const poses = compact(visible)
  if (
    openingMismatch ||
    !equal(
      poses.map((row) => row.position),
      opening,
    )
  )
    issue('wrong-secret-passage-cover-visible-opening', { actual: poses, openingMismatch })
  if (missingDraw) issue('wrong-secret-passage-cover-visible-reset', missingDraw)
  if (!after && !outside && !missingDraw) issue('missing-secret-passage-post-reset-viewport')
  return { opening: poses, after, outside }
}

export function checkSecretPassagePersistence({ engine, trace, terminal, fresh, presentation }) {
  const findings = []
  const issue = (name, details = {}) => findings.push({ engine, issue: name, ...details })
  const resets = trace.causes.filter((row) => {
    if (row.scene !== bedroom || row.phase !== 'command') return false
    if (engine === 'game') return row.actor === 9 && row.command?.opcode === 0x13
    const command = leaf(row)
    return (
      row.occurrence?.self?.entity === trigger &&
      command?.kind === 'setEntityPos' &&
      command.target?.scene === bedroom &&
      (command.target.entity === cover || command.target.entity === trigger)
    )
  })
  const expected = { cover: closed, trigger: entrance, rearmed: true }
  const saved = savedPassage(terminal, engine)
  const restored =
    fresh &&
    savedPassage(
      (engine === 'game' ? fresh.gameRestores : fresh.restoreCommits)?.[0]?.payload,
      engine,
    )
  if (!equal(saved, expected))
    issue('wrong-secret-passage-persisted-state', { expected, actual: saved })
  if (fresh && !equal(restored, expected))
    issue('wrong-secret-passage-readback-state', { expected, actual: restored })
  if (resets.length !== 1) {
    issue('missing-unique-secret-passage-reset-command', {
      orders: resets.map(({ order }) => order),
    })
    return { saved, restored, findings }
  }
  const [reset] = resets
  // L_105 addresses object 9 (e8) in pixels. The authored descend stage
  // names e8 directly and uses a grid position with explicit elevation.
  const target =
    engine === 'game' ? `e${reset.command.operands?.[0] - 1}` : leaf(reset).target.entity
  if (target !== cover) issue('wrong-secret-passage-reset-target', { order: reset.order, target })
  const destination = engine === 'game' ? reset.command.operands?.slice(1) : leaf(reset).pos
  const expectedPosition = engine === 'game' ? closed : { col: 61, row: -25, height: 0 }
  if (!equal(destination, expectedPosition))
    issue('wrong-secret-passage-reset-position', {
      order: reset.order,
      expected: expectedPosition,
      actual: destination,
    })
  const inVisit = (row) => row.scene === bedroom && row.sceneVisit === reset.sceneVisit
  const actor = (id) =>
    trace.events.filter((row) => inVisit(row) && row.kind === 'actor' && row.id === id)
  const coverStates = actor(cover)
  const triggerStates = actor(trigger)
  const before = compact(
    coverStates
      .filter(({ order }) => order < reset.order)
      .map((row) => ({
        order: row.order,
        position: position(row.state.position, engine),
      })),
  )
  if (
    !equal(
      before.map((row) => row.position),
      opening,
    )
  )
    issue('wrong-secret-passage-cover-motion', { actual: before })
  const nextWorld = trace.worldRenders.find((row) => inVisit(row) && row.order > reset.order)
  const commitSource = engine === 'game' ? 'commit:applyRawOpcode' : 'commit:entity.pos'
  const firstClosed = coverStates.find(
    ({ order, source, state }) =>
      reset.order < order &&
      order < nextWorld?.order &&
      source === commitSource &&
      equal(position(state.position, engine), closed),
  )
  if (!firstClosed)
    issue('missing-actual-secret-passage-cover-reset', {
      order: reset.order,
      nextWorld: nextWorld?.order,
    })
  const movedTrigger = triggerStates.find(
    ({ state }) => !equal(position(state.position, engine), entrance),
  )
  if (!triggerStates.length || movedTrigger)
    issue('wrong-secret-passage-trigger-position', {
      order: movedTrigger?.order,
      actual: movedTrigger && position(movedTrigger.state.position, engine),
    })
  const visible = inspectCoverPaints(trace, presentation, reset, inVisit, issue)
  return {
    reset: { command: reset.order, target, commit: firstClosed?.order },
    saved,
    restored,
    visible,
    reentry: reentry(trace, reset.sceneVisit),
    findings,
  }
}
