import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { RECOVERY_SCENES } from './inn-recovery-route.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { compareSceneHandoff, requireSceneTransferCoverage } from './scene-handoff.mjs'

const lightLimit = 7
const strip = (text) => text.replace(/\s/gu, '')
const asset = (name) => (typeof name === 'string' ? Number(name.split('.').at(-1)) : name)
const mean = (bytes) => bytes.reduce((sum, value) => sum + value, 0) / bytes.length
const distinct = (rows) => rows.filter((row, i) => !i || !equal(row, rows[i - 1]))
const hasDialogue = (slots) =>
  slots.some(({ speaker, portrait, lines }) => speaker || portrait || lines.some(Boolean))

const treatmentPositions = [
  [1452, 726],
  [1444, 722],
  [1436, 718],
  [1428, 714],
  [1420, 710],
  [1408, 704],
]
const bedroomPoses = [
  [[1328, 248], 193, 11],
  [[1328, 248], 193, 10],
  [[1312, 256], 193, 1],
  [[1312, 272], 193, 1],
  [[1312, 272], 193, 2],
  [[1312, 272], 2, 0],
]
const castSheet = {
  e34: { position: [1488, 728], sprite: 58, frame: 0, facing: 'down' },
  e39: { position: [1424, 728], sprite: 215, frame: 2, facing: 'down' },
  e8: { position: [1376, 288], sprite: 55, frame: 0, facing: 'down' },
}
const aim = (scene, camera, position, sprite, frame) => ({
  scene,
  map: 'map-012',
  camera,
  leader: { position, sprite, frame, facing: 'down' },
})

export function recoveryDialogueGroups(commands) {
  return sourceDialogueGroups(commands, [
    { scene: 's002', first: 1690, last: 1771 },
    { scene: 's001', first: 1785, last: 1808 },
  ])
}

function dialogueLayout(ink) {
  return (
    ink
      // Cursor ownership and position were already checked on every submission.
      .filter(([kind]) => kind !== 'cursor')
      .map(([kind, value, x, y, ...shape]) => [
        kind,
        kind === 'portrait' ? asset(value) : value.replace(/[∶：:]/gu, '：'),
        Math.round(x),
        Math.round(y),
        ...shape,
      ])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  )
}

function castPose(cast, game) {
  return cast.map(({ id, position, facing, asset: sprite, frame, rect }) => {
    const [x, y, width, height] = rect
    return {
      id,
      position,
      facing,
      sprite: asset(sprite),
      frame,
      // The live Reforge party blit uses the world layer's +7 anchor; Game uses +4.
      rect: [x, y - (!game && id === 'party' ? 3 : 0), width, height],
    }
  })
}

export function inspectRecoveryPresentation(presentation, groups, locale, bounds) {
  const { frames, worlds, dialogues, pixels, ink, errors, overflow, engine } = presentation
  assertDialogueCursors(presentation)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length && worlds.length && dialogues.length)
  assert.equal(presentation.width, 64)
  assert.equal(presentation.height, 40)
  const game = engine === 'game'
  const resources = new Map(bounds.resources.map((frame) => [frame.order, frame]))
  const samples = pixels.map((base64) => {
    const bytes = Buffer.from(base64, 'base64')
    assert.equal(bytes.length, 64 * 40)
    return { mean: mean(bytes), dark: bytes.every((value) => value <= lightLimit) }
  })
  const rows = frames.map((row, index) => {
    assert(row.id === index && (!index || row.atMs > frames[index - 1].atMs))
    assert(Number.isFinite(samples[row.pixels]?.mean))
    const world = worlds[row.world]
    const slots = dialogues[row.dialogue] ?? []
    const lit = samples[row.pixels].mean > lightLimit
    const party = world?.cast.find(({ id }) => id === 'party')
    return {
      ...row,
      world,
      slots,
      party,
      lit,
      effect:
        row.effects.blackHold ||
        (game ? row.effects.paletteFade !== null : row.effects.paletteFade > 0),
    }
  })
  const issues = new Map()
  const issue = (kind, row, detail = {}) => {
    const id = JSON.stringify([kind, row?.world?.scene, detail.cue, detail.actor])
    if (!issues.has(id)) issues.set(id, { issue: kind, frame: row?.id, atMs: row?.atMs, ...detail })
  }
  const coverage = requireSceneTransferCoverage(rows, RECOVERY_SCENES)
  if (coverage) issue(coverage.issue, rows[0], coverage)
  for (const row of rows) {
    const { world, party, slots, lit, effect, painted } = row
    if (row.dialogue !== null && !dialogues[row.dialogue]) issue('unbound-dialogue-frame', row)
    if (row.backdrop !== null && !samples[row.backdrop]) issue('unbound-dialogue-backdrop', row)
    if (lit && !world) issue('visible-frame-without-world', row)
    if (!world || !lit) {
      if (hasDialogue(slots) && !effect && (painted || !samples[row.pixels].dark))
        issue('visible-dialogue-on-black-field', row)
      continue
    }
    if (
      world.map !== 'map-012' ||
      !party ||
      !equal(world.camera, [party.position[0] - 160, party.position[1] - 112])
    )
      issue('incorrect-world-footpoint-or-camera', row, { camera: world.camera, party })
    if (!painted) continue
    if (row.dialogue == null || row.ink == null || row.backdrop == null)
      issue('missing-real-overlay-or-backdrop', row)
    const ids = world.cast.map(({ id }) => id)
    for (const pose of world.cast) {
      const { id, position, facing, asset: sprite, frame, rect, frameResourceId } = pose
      const resource = resources.get(frameResourceId)
      if (
        !Array.isArray(rect) ||
        rect.length !== 4 ||
        !rect.every(Number.isFinite) ||
        !resource ||
        resource.width !== rect[2] ||
        resource.height !== rect[3] ||
        !Number.isFinite(asset(sprite)) ||
        !Number.isInteger(frame) ||
        !facing
      )
        issue('missing-drawn-pose', row, { actor: id, pose })
      if (id === 'party') continue
      const expected = castSheet[id]
      const role = world.scene === 's001' ? 'e8' : world.ambience === 'night' ? 'e39' : 'e34'
      if (id !== role || !equal({ position, facing, sprite: asset(sprite), frame }, expected))
        issue('wrong-visible-cast', row, { actor: id, pose, expected })
    }
    if (world.scene === 's001' || world.ambience === 'night') {
      const role = world.scene === 's001' ? 'e8' : 'e39'
      if (world.ambience !== 'night' || !ids.includes(role))
        issue('missing-night-actor-or-palette', row, { actor: role, ambience: world.ambience })
    } else {
      // e34's resting sprite enters view as the party approaches the bed.
      const [x, y] = world.camera
      if (1456 < x + 320 && 1520 > x && 693 < y + 200 && 735 > y && !ids.includes('e34'))
        issue('missing-aunt-at-bed', row, { actor: 'e34' })
    }
  }

  const dialogue = compareRenderedDialogue(
    rows.map(({ world, slots, atMs, id }) => ({ scene: world?.scene, slots, atMs, id })),
    groups,
    game ? {} : locale,
  )
  const cues = groups.map(({ scene, slot, rows: expected }) => {
    const id = expected[0].id
    const text = strip(expected.map((row) => row.text).join(''))
    const complete = rows.filter(
      (row) =>
        row.painted &&
        !row.effect &&
        row.world?.scene === scene &&
        row.slots.some((s) => s.slot === slot && strip(s.lines.join('')) === text),
    )
    const first = complete[0]
    if (!first) {
      issue('missing-full-lit-dialogue', null, { cue: id })
      return { id, complete: 0 }
    }
    const layout = dialogueLayout(ink[first.ink] ?? [])
    const drawn = layout.filter(([kind]) => kind === 'text').map((entry) => strip(entry[1]))
    if (expected.some(({ text }) => !drawn.includes(strip(text))))
      issue('missing-actual-dialogue-ink', first, { cue: id, layout })
    for (const row of complete) {
      if (!row.lit || row.backdrop == null || !(samples[row.backdrop]?.mean > lightLimit))
        issue('full-dialogue-on-black-background', row, { cue: id })
    }
    return {
      id,
      scene,
      complete: complete.length,
      firstAtMs: first.atMs,
      lastAtMs: complete.at(-1).atMs,
      frame: first.id,
      layout,
      camera: first.world.camera,
      cast: castPose(first.world.cast, game),
      luma: samples[first.pixels].mean,
    }
  })
  const submitted = rows.map(
    ({ id, atMs, world, party, effects, effect, slots, pixels: image }) => ({
      id,
      captureFrame: id,
      atMs,
      world: world && {
        scene: world.scene,
        map: world.map,
        camera: world.camera,
        leader: party && {
          position: party.position,
          sprite: asset(party.asset),
          frame: party.frame,
          facing: party.facing,
        },
      },
      held: effects.held,
      effect,
      dialogue: slots.flatMap((slot) => (game ? slot.lines : (slot.ids ?? []))),
      luma: pixels[image],
    }),
  )
  const transitions = [
    {
      id: 'inn-night',
      source: 's002',
      sourceCue: game ? '发作，昏倒在地．．' : 'dlg.614',
      targetCue: game ? '夜晚．．' : 'dlg.615',
      target: aim('s002', [1216, 592], [1376, 704], 193, 0),
      fadeBands: { background: [18, 37], dialogue: [7, 16] },
    },
    {
      id: 'bedroom',
      source: 's002',
      sourceCue: game ? '回房间睡觉去！' : 'dlg.633',
      targetCue: game ? '奇怪．．好像有件很重要的事' : 'dlg.634',
      target: aim('s001', [1168, 136], [1328, 248], 193, 11),
    },
  ].map(({ id, ...contract }) => {
    const proof = compareSceneHandoff(submitted, contract)
    // A black source frame may be retained. Only the target composition may reappear.
    return { id, ...proof }
  })

  const body = rows.filter(
    ({ world, party, painted, lit, effect }) => world && party && painted && lit && !effect,
  )
  const fromDay = body.filter(
    ({ world, atMs }) =>
      world.scene === 's002' && world.ambience === 'day' && atMs >= bounds.dispatchAtMs,
  )
  const stagger = distinct(
    fromDay
      .filter(({ party }) => party.position[0] > 1408 && party.position[0] < 1456)
      .map(({ party }) => [party.position, party.facing, party.frame]),
  )
  // The mechanical right-facing gait may start on either foot. Each real offset
  // still needs its own pose. The following four stationary turns are exact.
  const gaitFrames = stagger.map(([, , frame]) => frame)
  const expectedGait = [gaitFrames[0], 9, gaitFrames[0] === 10 ? 11 : 10, 9, gaitFrames[0]]
  if (
    !equal(
      stagger.map(([position]) => position),
      treatmentPositions.slice(0, -1),
    ) ||
    !stagger.every(([, facing]) => facing === 'right') ||
    ![10, 11].includes(gaitFrames[0]) ||
    !equal(gaitFrames, expectedGait)
  )
    issue('wrong-stagger-steps', fromDay[0], { stagger })
  const atTurn = fromDay.filter(({ party }) => equal(party.position, treatmentPositions.at(-1)))
  const firstDown = atTurn.findIndex(({ party }) => party.facing === 'down' && party.frame === 0)
  const turns = distinct(atTurn.slice(firstDown).map(({ party }) => [party.facing, party.frame]))
  if (
    firstDown < 0 ||
    !equal(turns, [
      ['down', 0],
      ['left', 3],
      ['up', 6],
      ['right', 9],
    ])
  )
    issue('missing-visible-stagger-turn', atTurn[0], { turns })
  const fall = fromDay.find(({ party }) => equal(party.position, [1376, 704]))
  if (
    !fall ||
    !equal([asset(fall.party.asset), fall.party.frame, fall.party.facing], [193, 0, 'down'])
  )
    issue('wrong-first-collapse-pose', fall, { party: fall?.party })
  const poses = distinct(
    body
      .filter(({ world }) => world.scene === 's001')
      .map(({ party }) => [party.position, asset(party.asset), party.frame]),
  )
  if (!equal(poses, bedroomPoses)) issue('wrong-waking-poses', body.at(-1), { poses })
  const end = rows.at(-1)
  if (
    end.world?.scene !== 's001' ||
    !end.lit ||
    !end.painted ||
    end.slots.length ||
    ink[end.ink]?.length ||
    end.effects.battle
  )
    issue('uncleared-final-bedroom-frame', end, { slots: end.slots })
  const music = distinct(
    rows.filter(({ world }) => world).map(({ effects }) => asset(effects.music) ?? 0),
  )
  if (!equal(music, [8, 0, 36])) issue('incorrect-treatment-music-sequence', end, { music })

  return {
    findings: [
      ...issues.values(),
      ...dialogue.findings,
      ...transitions.flatMap(({ findings }) => findings),
    ],
    cues,
    transitions,
    castFrames: body.length,
    first: { world: body[0].world.scene, cast: castPose(body[0].world.cast, game) },
    end: { frame: end.id, atMs: end.atMs, cast: castPose(end.world.cast, game) },
    motion: { stagger, turns, fall: fall?.id, poses },
    music,
  }
}
