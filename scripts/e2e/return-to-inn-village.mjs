import { isDeepStrictEqual as equal } from 'node:util'

const village = 's004'
const xianglan = 'e83'
const sprite = (name) =>
  typeof name === 'number' ? name : Number(/\.(\d+)$/u.exec(name ?? '')?.[1])

export function insidePanel({ rect }, [x, y]) {
  const [left, top, width, height] = rect
  return left + width >= x + 3 && top + height >= y + 3 && left < x + 317 && top < y + 197
}

function sceneFrames(inspection) {
  return [...inspection.moves].filter(([, frames]) => frames[0]?.world.scene === village)
}

function orderedVillageFrames(inspection) {
  return sceneFrames(inspection)
    .flatMap(([, rows]) => rows)
    .sort((a, b) => a.id - b.id)
}

function actorPose({ id, position, facing, asset, frame }) {
  return { id, position, facing, asset: sprite(asset), frame }
}

function paintedActor({ world }, id) {
  const pose = world.cast.find((actor) => actor.id === id && insidePanel(actor, world.camera))
  return pose && actorPose(pose)
}

function partyFacing({ world }) {
  return world.cast.find(({ id }) => id === 'party')?.facing
}

function returnActorWindows(inspection) {
  const windows = new Map()
  const occurrences = new Map()
  let current
  for (const row of orderedVillageFrames(inspection)) {
    const party = row.world.cast.find(({ id }) => id === 'party')
    const anchor = { foot: party.position, camera: row.world.camera, facing: partyFacing(row) }
    const key = JSON.stringify(anchor)
    if (key !== current?.key) {
      const occurrence = occurrences.get(key) ?? 0
      occurrences.set(key, occurrence + 1)
      current = { key, anchor, occurrence, states: [] }
      windows.set(JSON.stringify([key, occurrence]), current)
    }
    const actor = paintedActor(row, xianglan) ?? null
    if (current.states.length === 0 || !equal(current.states.at(-1).actor, actor))
      current.states.push({ frame: row.id, actor })
  }
  return windows
}

function compareReturnActorPaint(game, reforge, findings) {
  const gameWindows = returnActorWindows(game)
  const reforgeWindows = returnActorWindows(reforge)
  let expectedFrames = 0
  const compared = []
  const keys = new Set([...gameWindows.keys(), ...reforgeWindows.keys()])
  for (const key of keys) {
    const reference = gameWindows.get(key)
    const candidate = reforgeWindows.get(key)
    const expected = reference?.states ?? []
    const observed = candidate?.states ?? []
    expectedFrames += expected.filter(({ actor }) => actor).length
    if (!expected.some(({ actor }) => actor) && !observed.some(({ actor }) => actor)) continue
    compared.push({
      ...(reference ?? candidate).anchor,
      occurrence: (reference ?? candidate).occurrence,
      expected,
      observed,
      matches: equal(
        expected.map(({ actor }) => actor),
        observed.map(({ actor }) => actor),
      ),
    })
  }
  if (!expectedFrames)
    findings.push({ issue: 'missing-village-return-actor-reference', id: xianglan })
  const mismatches = compared.filter(({ matches }) => !matches)
  if (mismatches.length)
    findings.push({
      issue: 'different-village-return-actor-paint',
      id: xianglan,
      expectedFrames,
      mismatches,
    })
  return compared
}

function paintedActors(cells, automatic) {
  const seenByActor = new Map()
  for (const [, frames] of cells) {
    for (const row of frames) {
      for (const actor of row.world.cast) {
        if (!automatic.has(actor.id) || !insidePanel(actor, row.world.camera)) continue
        const entry = seenByActor.get(actor.id) ?? new Map()
        if (!entry.has(row.id)) entry.set(row.id, actorPose(actor))
        seenByActor.set(actor.id, entry)
      }
    }
  }
  return seenByActor
}

function verifyLocalDraws({ report, story }, inspection, automatic, findings) {
  const engine = report.engine
  const worldDraws = story.worldRenders.filter(({ scene }) => scene === village)
  const actors = new Map()
  for (const event of story.events) {
    if (event.kind !== 'actor-render' || event.scene !== village || !automatic.has(event.id))
      continue
    const timeline = actors.get(event.id) ?? []
    timeline.push(event)
    actors.set(event.id, timeline)
  }
  const checked = new Map()
  const reported = new Set()
  const fail = (issue, row, id, details) => {
    const key = JSON.stringify([issue, id])
    if (reported.has(key)) return
    reported.add(key)
    findings.push({ issue, engine, frame: row.id, ...(id ? { id } : {}), ...details })
  }
  const frames = orderedVillageFrames(inspection)
  let index = 0
  for (const row of frames) {
    while (worldDraws[index + 1]?.atMs <= row.atMs) index++
    const draw = worldDraws[index]
    const camera = draw && [draw.view.camera.x, draw.view.camera.y]
    if (!draw || draw.atMs > row.atMs || !equal(camera, row.world.camera)) {
      fail('unbound-village-automatic-world', row, null, {
        observed: camera,
        expected: row.world.camera,
      })
      continue
    }
    for (const id of automatic) {
      const witness = actors
        .get(id)
        ?.findLast(
          ({ sceneVisit, renderId, throughRenderId }) =>
            sceneVisit === draw.sceneVisit &&
            renderId <= draw.renderId &&
            draw.renderId <= throughRenderId,
        )
      const state = witness?.state
      const rect = state?.geometry?.worldRect
      const pose = row.world.cast.find(
        (candidate) => candidate.id === id && insidePanel(candidate, camera),
      )
      const drawn = state?.drawStatus === 'drawn' && rect && insidePanel({ rect }, camera)
      if (!pose && !drawn) continue
      const stamp = draw.renderId
      if (!pose || !drawn) {
        fail('unbound-village-automatic-cast', row, id, {
          renderId: stamp,
          inPresentation: !!pose,
          drawn: !!drawn,
        })
        continue
      }
      const [x, y, height] = state.position
      const position =
        engine === 'game' ? state.position : [16 * (x - y), 8 * (x + y) - 16 * height]
      const native = {
        id,
        position,
        facing: state.facing,
        asset: sprite(state.resourceAssetId ?? state.assetId),
        frame: state.frame,
      }
      if (
        !Number.isInteger(native.asset) ||
        !Number.isInteger(native.frame) ||
        pose.frameResourceId == null ||
        !equal(actorPose(pose), native) ||
        pose.frameResourceId !== state.frameResourceId ||
        !equal(pose.rect, rect)
      ) {
        fail('unbound-village-automatic-pose', row, id, {
          renderId: stamp,
          expected: native,
          observed: actorPose(pose),
        })
        continue
      }
      checked.set(id, (checked.get(id) ?? 0) + 1)
    }
  }
  return checked
}

/** Xianglan's finite return inherits a specific previous outing. Local ambient loops only
 * require independently recorded render participation across the common village route. */
export function compareVillageAutomaticPaint(game, reforge, sides, automatic) {
  const findings = []
  const common = sceneFrames(game).filter(([key]) => reforge.moves.has(key))
  const localProof = []
  for (const [index, inspection] of [game, reforge].entries()) {
    const side = sides[index]
    const checked = verifyLocalDraws(side, inspection, automatic, findings)
    const seen = paintedActors(sceneFrames(inspection), automatic)
    const sharedSeen = paintedActors(
      common.map(([key]) => [key, inspection.moves.get(key)]),
      automatic,
    )
    localProof.push({ engine: side.report.engine, drawn: seen, common: sharedSeen, checked })
  }

  for (const [index, local] of localProof.entries()) {
    const other = localProof[1 - index]
    for (const [id, frames] of local.common) {
      if (id !== xianglan && !other.drawn.has(id))
        findings.push({
          issue: 'missing-village-ambient-actor',
          id,
          engine: other.engine,
          referenceFrame: frames.keys().next().value,
        })
    }
  }

  const compared = compareReturnActorPaint(game, reforge, findings)
  const proof = localProof.map(({ engine, drawn, common, checked }) => ({
    engine,
    actors: [...drawn].map(([id, frames]) => ({
      id,
      frames: frames.size,
      sharedFrames: common.get(id)?.size ?? 0,
      verifiedDraws: checked.get(id) ?? 0,
    })),
  }))
  return { findings, proof, compared }
}
