import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { TEMPLE_END, TEMPLE_MAPS, TEMPLE_SCENES, TEMPLE_START } from './mountain-temple-route.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'

const maps = new Map(
  TEMPLE_SCENES.map((scene, i) => [scene, `map-${String(TEMPLE_MAPS[i]).padStart(3, '0')}`]),
)
const scenePoint = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const viewAt = (position) => position.map((axis, i) => axis - [160, 112][i])
const asset = (value) => (typeof value === 'string' ? Number(value.split('.').at(-1)) : value)
const ink = (slots) =>
  slots.some(({ speaker, portrait, lines }) => speaker || portrait || lines.some(Boolean))

function drawPose(actor, engine) {
  const { id, position, facing, frame, rect } = actor
  return {
    id,
    asset: asset(actor.asset),
    position,
    facing,
    frame,
    rect: rect.map((axis, i) =>
      i === 1 && id === 'party' && engine === 'reforge' ? axis - 3 : axis,
    ),
  }
}

// One actor-render can cover several world paints. Keep the original range;
// expanding it would let a bad throughRenderId allocate unbounded entries.
function nativeCast(trace) {
  const byActor = new Map()
  for (const event of trace.events) {
    if (event.kind !== 'actor-render') continue
    const rows = byActor.get(event.id) ?? []
    rows.push(event)
    byActor.set(event.id, rows)
  }
  let index = -1
  return (row, actor) => {
    while (trace.worldRenders[index + 1]?.atMs <= row.atMs) index++
    const render = trace.worldRenders[index]
    if (!render || render.scene !== row.world.scene) return false
    const draw = byActor
      .get(actor.id)
      ?.findLast(
        (tap) =>
          tap.sceneVisit === render.sceneVisit &&
          tap.scene === render.scene &&
          tap.renderId <= render.renderId &&
          render.renderId <= tap.throughRenderId,
      )
    const state = draw?.state
    return (
      state?.drawStatus === 'drawn' &&
      state.frameResourceId === actor.frameResourceId &&
      state.frame === actor.frame &&
      state.facing === actor.facing &&
      state.drawOrder === actor.drawOrder &&
      equal(state.geometry?.worldRect, actor.rect)
    )
  }
}

export function inspectTemplePresentation(presentation, inputs) {
  const { nightTint, cuts, originalActors, route, trace } = inputs
  const drawn = nativeCast(trace)
  const { engine, frames, worlds, dialogues, pixels, errors, overflow } = presentation
  const game = engine === 'game'
  assert.deepEqual(errors, [])
  assert.equal(overflow, false)
  assert.deepEqual([presentation.width, presentation.height], [64, 40])
  const blackPixels = pixels.map((sample) => {
    const luma = Buffer.from(sample, 'base64')
    assert.equal(luma.length, 2560)
    return luma.every((axis) => axis <= 7)
  })
  const rows = frames.map((frame, i) => {
    assert.equal(frame.id, i)
    assert(!i || frame.atMs > frames[i - 1].atMs)
    const world = worlds[frame.world]
    const slots = frame.dialogue == null ? [] : dialogues[frame.dialogue]
    assert(Array.isArray(slots), 'missing native dialogue table entry')
    if (frame.ink != null)
      assert(Array.isArray(presentation.ink?.[frame.ink]), 'missing native ink table entry')
    const black = blackPixels[frame.pixels]
    assert.equal(typeof black, 'boolean')
    return {
      ...frame,
      world,
      slots,
      black,
      changing:
        frame.effects.held ||
        frame.effects.blackHold ||
        (game ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0),
      party: world?.cast.find(({ id }) => id === 'party'),
    }
  })
  assert(rows.length > 0)
  const findings = new Map()
  const issue = (reason, row, detail = {}) => {
    const key = JSON.stringify([reason, row?.world?.scene, detail.actor, detail.id])
    if (!findings.has(key))
      findings.set(key, { issue: reason, frame: row?.id, atMs: row?.atMs, ...detail })
  }
  const coverage = requireSceneTransferCoverage(rows, TEMPLE_SCENES)
  if (coverage) issue(coverage.issue, rows[0], coverage)
  for (const row of rows) {
    const { world, party, effects, painted, slots, black, changing } = row
    if (
      row.cinematic ||
      effects.battle ||
      ink(slots) ||
      (presentation.ink?.[row.ink]?.length ?? 0) > 0
    )
      issue('unrequested-cinematic-battle-or-dialogue', row)
    if (asset(effects.music) !== 36) issue('wrong-night-music', row, { music: effects.music })
    if (black) continue
    if (
      !world ||
      !party ||
      world.map !== maps.get(world.scene) ||
      !equal(world.camera, viewAt(party.position)) ||
      world.ambience !== 'night'
    ) {
      issue('wrong-visible-map-camera-or-ambience', row, {
        map: world?.map,
        camera: world?.camera,
        party,
      })
      continue
    }
    if (painted && row.dialogue == null) issue('missing-actual-dialogue-draw', row)
    if (painted && !changing) {
      if (game) {
        if (effects.paletteNumber !== 0 || effects.nightPalette !== true)
          issue('wrong-night-palette', row, { effects })
      } else {
        const audit = row.tintAudit
        if (
          !equal(effects.tint, nightTint) ||
          !audit?.before.some((axis) => axis > 7) ||
          !audit.before.every(
            (value, channel) =>
              Math.abs(audit.after[channel] - (value * nightTint[channel]) / 255) <= 2,
          )
        )
          issue('wrong-rendered-night-filter', row, { audit, tint: effects.tint })
      }
    }
    for (const actor of world.cast) {
      const expected = actor.id === 'party' ? 2 : originalActors[world.scene]?.[actor.id]?.sprite
      if (
        !Number.isInteger(expected) ||
        asset(actor.asset) !== expected ||
        !actor.facing ||
        !Number.isInteger(actor.frame) ||
        actor.frameResourceId == null ||
        (painted && !drawn(row, actor)) ||
        !actor.rect.every(Number.isFinite)
      )
        issue('unbound-actual-sprite-draw', row, { actor: actor.id, expected, actual: actor })
    }
  }

  const blackoutWindows = []
  const handoffs = cuts.map(({ id, atMs, from, to, trigger, arrival }) => {
    const start = rows.findIndex((row) => row.atMs >= atMs)
    const firstBlack = rows.findIndex((row, i) => i >= start && row.black)
    const firstVisible = rows.findIndex((row, i) => i >= firstBlack && !row.black)
    if (start < 0 || firstBlack < start || firstVisible <= firstBlack) {
      issue('missing-scene-handoff-frames', rows[start], { id })
      return { id }
    }
    const first = rows[firstVisible]
    const ready = rows.slice(firstVisible).find((row) => row.painted && !row.changing)
    blackoutWindows.push([firstBlack, firstVisible])
    const wrongSource = rows
      .slice(start, firstBlack)
      .find((row) => row.world?.scene !== from || !equal(row.party?.position, scenePoint(trigger)))
    const wrongTarget = rows
      .slice(firstVisible, (ready?.id ?? firstVisible) + 1)
      .find((row) => row.world?.scene !== to || !equal(row.party?.position, scenePoint(arrival)))
    if (wrongSource || wrongTarget || !ready)
      issue('wrong-visible-scene-handoff', wrongSource ?? wrongTarget ?? first, {
        id,
        from,
        to,
        arrival,
      })
    return {
      id,
      source: { atMs: rows[Math.max(0, start - 1)].atMs },
      firstTargetDialogue: { atMs: ready?.atMs },
      firstVisible: {
        frame: first.id,
        atMs: first.atMs,
        camera: first.world?.camera,
        cast: first.world?.cast.map((actor) => drawPose(actor, engine)),
      },
    }
  })
  for (const row of rows)
    if (row.black && !blackoutWindows.some(([start, end]) => row.id >= start && row.id < end))
      issue('unexpected-black-world-frame', row)

  const painted = rows.filter(
    ({ world, painted, changing, black }) => world && painted && !changing && !black,
  )
  const first = painted[0]
  const last = painted.at(-1)
  assert(first && last, 'no native lit gameplay frames')
  for (const [row, at] of [
    [first, TEMPLE_START],
    [last, TEMPLE_END],
  ]) {
    if (
      row.world.scene !== at.scene ||
      !equal(row.party.position, scenePoint(at.position)) ||
      row.party.facing !== at.facing
    )
      issue('wrong-first-or-terminal-image', row, { id: at.scene, actual: row.party })
  }
  const npcs = new Map()
  const temple = new Map()
  for (const row of painted) {
    const { scene, cast } = row.world
    const tile = JSON.stringify(row.party.position)
    if (scene !== 's006') {
      const key = `${scene}/${tile}`
      const actors = cast.filter(({ id }) => id !== 'party').map((actor) => drawPose(actor, engine))
      const poses = temple.get(key) ?? []
      if (!poses.some((entry) => equal(entry, actors))) poses.push(actors)
      temple.set(key, poses)
    }
    for (const actor of cast) {
      if (actor.id === 'party' || scene !== 's006') continue
      const pose = drawPose(actor, engine)
      const info = npcs.get(actor.id) ?? {
        firstFrame: row.id,
        firstPose: pose,
        frames: 0,
        poses: new Map(),
        gameCullMin: Infinity,
      }
      info.frames++
      info.lastPose = pose
      info.poses.set(JSON.stringify(pose), pose)
      info.gameCullMin = Math.min(
        info.gameCullMin,
        pose.position[1] - row.world.camera[1] + 11 - pose.rect[3],
      )
      npcs.set(actor.id, info)
    }
  }
  const paintedPositions = new Set(
    painted.map((row) => `${row.world.scene}/${JSON.stringify(row.party.position)}`),
  )
  // A trigger may consume its own final input before a world paint. The cuts verify those inputs.
  const missed = route.flatMap(({ scene, steps }) =>
    steps
      .slice(0, cuts.some((cut) => cut.from === scene) ? -1 : undefined)
      .filter(({ position }) => !paintedPositions.has(`${scene}/${JSON.stringify(position)}`)),
  )
  if (missed.length)
    issue('walk-step-with-no-visible-world-frame', null, { missing: missed.slice(0, 10) })
  const terminalCast = last.world.cast.map((actor) => drawPose(actor, engine))
  if (!terminalCast.some(({ id }) => id === 'e195'))
    issue('missing-jiu-jianxian-before-trigger', last)
  return {
    findings: [...findings.values()],
    handoffs,
    paintedFrames: painted.length,
    first: { atMs: first.atMs, cast: first.world.cast.map((actor) => drawPose(actor, engine)) },
    terminal: { atMs: last.atMs, cast: terminalCast },
    temple: Object.fromEntries(
      [...temple].filter(([, poses]) => poses.some((pose) => pose.length)),
    ),
    hillsideCast: Object.fromEntries(
      [...npcs].map(([id, info]) => [id, { ...info, poses: [...info.poses.values()] }]),
    ),
  }
}
