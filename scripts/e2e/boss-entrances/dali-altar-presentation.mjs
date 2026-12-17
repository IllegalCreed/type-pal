import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import {
  inspectClearedDialogueFrames,
  sourceDialogueGroups,
} from '../rendered-dialogue-comparison.mjs'
import { inspectRainRouteFrames } from './rain-route-presentation.mjs'
import { inspectWorldDialogueCoverage } from './world-dialogue-coverage.mjs'

function distinctPoseSequence(frames, readPose) {
  const poses = []
  for (const frame of frames) {
    const pose = readPose(frame)
    if (!isDeepStrictEqual(pose, poses.at(-1))) poses.push(pose)
  }
  return poses
}

const poseOf = (actor) => (actor ? [actor.asset, actor.position, actor.facing, actor.frame] : null)

function sourceArrivals(commands, visits) {
  const placement = [32039, 31850, 31880, 31904, 31972, 32065, 32093]
  assert.equal(placement.length, visits.length)
  assert.deepEqual([commands[31905].opcode, commands[31905].operands], [0x7f, [0, 2, 150]])
  assert.deepEqual([commands[32094].opcode, commands[32094].operands], [0x7a, [29, 74, 1]])
  return visits.map(({ scene }, index) => {
    const {
      opcode,
      operands: [col, row, half],
    } = commands[placement[index]]
    assert.equal(opcode, 0x46)
    // The first visible altar pose follows the initial step, while the camera
    // sweep in s244 has already advanced two increments when its world appears.
    const x = col * 32 + half * 16 - (scene === 's231' ? 16 : 0)
    const y = row * 16 + half * 8 + (scene === 's231' ? 8 : 0)
    return [scene, [x, y], [x - 160, y - 112 + (scene === 's244' ? 4 : 0)]]
  })
}

function chiefPoses(path) {
  let waiting = false
  return path.filter((pose, index) => {
    if (!pose) return index > 0
    if (!isDeepStrictEqual(pose[1], [912, 1272])) return true
    if (waiting) return false
    if (pose[2] === 'down') waiting = true
    return true
  })
}

function inspectAltarLanding(events, landing, firstNudge, issues) {
  const paint = events.find(
    (row) =>
      row.kind === 'world-render' &&
      row.scene === 's231' &&
      row.view === landing?.order &&
      row.order > landing?.order &&
      row.order < firstNudge?.order,
  )
  if (
    !isDeepStrictEqual(landing?.camera, [784, 1080]) ||
    paint?.backdrop?.dark !== false ||
    paint.backdrop.textured !== true ||
    paint.backdrop.lit !== true
  )
    issues.push({
      issue: 'altar-landing-not-presented',
      view: landing?.order,
      camera: landing?.camera,
      paint,
    })
}

function inspectAltarApproach({ events, stageFrames, first, opening, game, measure, issues }) {
  const approach = stageFrames.filter(
    ({ order }) => first && opening && order >= first.order - 1 && order < opening.order,
  )
  const steps = approach.filter(
    ({ leader }, index) => !isDeepStrictEqual(leader, approach[index - 1]?.leader),
  )
  // Game folds the last walk step into the first nudge. Reforge presents
  // the destination of 32094 before applying 32095, even in the same script tick.
  const walk = [
    [960, 1184],
    [952, 1188],
  ]
  if (!game) walk.push([944, 1192])
  const nudgePositions = Array.from({ length: 8 }, (_, i) => [938 - 6 * i, 1199 + 7 * i])
  const expectedSteps = [...walk, ...nudgePositions]
  if (
    !isDeepStrictEqual(
      steps.map(({ leader }) => leader),
      expectedSteps,
    )
  )
    issues.push({
      issue: 'altar-approach-trajectory',
      actual: steps.map(({ leader, order }) => ({ leader, order })),
      expected: expectedSteps,
    })
  measure('altar first reveal to dialogue start', first, opening, 4800, 250)
  const nudges = steps.slice(walk.length)
  if (!game) inspectAltarLanding(events, steps[walk.length - 1], nudges[0], issues)
  measure('altar pause on the first nudge', nudges[0], nudges[1], 500, 60)
  for (let i = 2; i < nudgePositions.length; i++)
    measure(`altar nudge ${i}`, nudges[i - 1], nudges[i], 100, 55)
}

function inspectAltarCadence(events, stageFrames, first, commands, game, issues) {
  const cadence = []
  const measure = (phase, from, to, expected, tolerance) => {
    const actual = from && to ? Math.round(to.atMs - from.atMs) : null
    cadence.push({ phase, actual, expected, tolerance })
    if (actual === null || Math.abs(actual - expected) > tolerance)
      issues.push({ issue: 'foreground-cadence', ...cadence.at(-1) })
  }
  const altarOps = events.filter(({ scene, kind }) => scene === 's231' && kind === 'script-op')
  const scriptMark = (ip, op, occurrence = 0) =>
    game
      ? altarOps.find((row) => row.ip === ip)
      : altarOps.filter(
          (row) => row.op === op && row.path?.length === 2 && row.path[0] === 'initial',
        )[occurrence]
  const opening = scriptMark(32101, 'dialog')
  assert.deepEqual([commands[32095].opcode, commands[32095].operands], [0x6e, [65530, 7, 0]])
  inspectAltarApproach({ events, stageFrames, first, opening, game, measure, issues })

  const pan = scriptMark(32129, 'cameraPan')
  const firstTremor = scriptMark(32131, 'shakeScreen')
  const beastRoar = events.find(
    ({ kind, asset, order }) =>
      kind === 'sfx-request' && asset === 132 && firstTremor && order > firstTremor.order,
  )
  measure('pan and vigil before the first tremor', pan, firstTremor, 8000, 220)
  measure('escalating tremor to the beast roar', firstTremor, beastRoar, 4100, 220)

  // This original autoscript repeatedly looks around at random while the chief
  // stays in place. Compare the window and its rendered effect independently of
  // the particular directions drawn by each engine's ambient random stream.
  const alarm = scriptMark(32135, 'selectEntityBehavior')
  const retreat = scriptMark(32156, 'selectEntityBehavior', 1)
  assert.deepEqual(commands[32135].operands, [4169, 32021, 0])
  assert.deepEqual(commands[32156].operands, [4169, 32222, 0])
  measure('chief looks around before the retreat', alarm, retreat, 3300, 220)
  const alert = stageFrames.filter(
    ({ order }) => alarm && retreat && alarm.order < order && order < retreat.order,
  )
  const alertPoses = distinctPoseSequence(alert, ({ actors }) => poseOf(actors.e4168))
  const chiefTurns = new Set(alertPoses.filter(Boolean).map((pose) => pose[2]))
  if (
    chiefTurns.size < 2 ||
    !alertPoses.every((pose) => pose && isDeepStrictEqual(pose[1], [912, 1272]))
  )
    issues.push({ issue: 'altar-chief-alert-poses', actual: alertPoses })
  const retreatPoses = distinctPoseSequence(
    stageFrames.filter(({ order }) => retreat && order > retreat.order),
    ({ actors }) => poseOf(actors.e4168),
  )
  const firstRetreatStep = retreatPoses.findIndex((pose) => pose && pose[1][0] > 912)
  if (
    firstRetreatStep < 0 ||
    !retreatPoses
      .slice(0, firstRetreatStep)
      .some((pose) => pose && isDeepStrictEqual(pose.slice(1), [[912, 1272], 'down', 0]))
  )
    issues.push({ issue: 'altar-chief-missing-retreat-turn', actual: retreatPoses.slice(0, 4) })

  const rainOps = events.filter(({ scene, kind }) => scene === 's245' && kind === 'script-op')
  for (const [ip, authoredStart, authoredEnd] of [
    [31991, 20, 22],
    [31993, 23, 26],
    [31995, 28, 29],
  ]) {
    assert.equal(commands[ip].opcode, 9)
    const mark = (address, index) =>
      rainOps.find((row) =>
        game ? row.ip === address : isDeepStrictEqual(row.path, ['initial', index]),
      )
    measure(
      `rain scene wait at ${ip}`,
      mark(ip, authoredStart),
      mark(ip + 1, authoredEnd),
      Math.max(1, commands[ip].operands[0]) * 100,
      45,
    )
  }
  return { cadence, chiefAlert: alertPoses }
}

function inspectRainFilms(events, draws, source, game, issues) {
  const { commands, route, rainFrames } = source
  const ops = events.filter(({ kind }) => kind === 'script-op')
  const mark = (scene, address, index, op) =>
    ops.find(
      (row) =>
        row.scene === scene &&
        (game
          ? row.ip === address
          : row.op === op && isDeepStrictEqual(row.path, ['initial', index])),
    )
  const spans = []
  const films = []
  const clips = [
    ['s227', 7, 32056, 14, 32061, 18],
    ['s245', 8, 31979, 5, 31981, 7],
  ]
  const sourcePlays = route.segments.flatMap(({ scene, start, leave }) =>
    commands
      .slice(start, leave)
      .flatMap(({ opcode }, offset) => (opcode === 0x37 ? [[scene, start + offset]] : [])),
  )
  assert.deepEqual(
    sourcePlays,
    clips.map(([scene, , ip]) => [scene, ip]),
  )
  for (const [scene, asset, playIp, playIndex, fadeIp, fadeIndex] of clips) {
    assert.deepEqual(commands[playIp].operands, [0, 0, 8])
    const start = mark(scene, playIp, playIndex, 'playFrameAnimation')
    const fade = mark(scene, fadeIp, fadeIndex, 'fade')
    assert(start && fade && start.order < fade.order, `${scene} movie boundaries`)
    const layers = events.filter(
      (row) =>
        row.kind === 'rain-draw' &&
        row.scene === scene &&
        start.order < row.order &&
        row.order < fade.order,
    )
    const movie = layers.filter((row) => row.asset === asset && row.matte <= 0.05)
    const frames = movie.flatMap(({ frame }, i) => (movie[i - 1]?.frame === frame ? [] : [frame]))
    const { frameCount, frames: sourceFrames } = rainFrames.find(
      ({ chunkIndex }) => chunkIndex === asset,
    )
    const expected = sourceFrames.map(({ index }) => index)
    assert.equal(expected.length, frameCount)
    if (!isDeepStrictEqual(frames, expected))
      issues.push({ issue: 'rain-film-visible-frames', scene, asset, actual: frames, expected })
    const lost = layers.find((row) => row.asset !== asset && row.matte < 1)
    if (lost) issues.push({ issue: 'world-frame-in-rain-film', scene, asset, actual: lost })
    const first = movie[0]
    if (!first || first.atMs - start.atMs > 1500)
      issues.push({ issue: 'rain-film-did-not-reveal', scene, asset, first })
    let held
    let fadeOut
    if (!game && scene === 's227') {
      const narration = mark(scene, 32057, 15, 'dialog')
      const before = movie.findLast(({ order }) => order < narration?.order)
      held = movie.find(({ order, mode }) => order > narration?.order && mode === 'dialogue')
      if (before?.frame !== expected.at(-1) || held?.frame !== expected.at(-1))
        issues.push({
          issue: 'rain-film-missing-last-frame-under-dialogue',
          scene,
          asset,
          before,
          held,
        })
      const leave = mark(scene, 32062, 19, 'loadScene')
      assert(leave && fade.order < leave.order)
      const curtain = events.filter(
        (row) =>
          row.kind === 'rain-draw' &&
          row.scene === scene &&
          fade.order < row.order &&
          row.order < leave.order,
      )
      const bad = curtain.find(
        (row) => row.asset !== asset || row.frame !== expected.at(-1) || row.caption !== false,
      )
      if (bad || curtain.at(-1)?.matte !== 1)
        issues.push({ issue: 'rain-film-fade-carried-dialogue-or-lost-last-image', actual: bad })
      fadeOut = { first: curtain[0], last: curtain.at(-1), checked: curtain.length }
    }
    films.push({ scene, asset, frameCount, frames, first, last: movie.at(-1), held, fadeOut })
    if (first && fade.atMs > first.atMs + 200)
      spans.push({ id: `rain-film-${asset}`, startAtMs: first.atMs + 25, endAtMs: fade.atMs - 25 })
  }
  const patrol = mark('s245', 31987, 16, 'dialog')
  const reveal = mark('s245', 31986, 15, 'fade')
  const fade = mark('s245', 32000, 33, 'sceneTimeline')
  assert(
    reveal && patrol && fade && reveal.order < patrol.order && patrol.order < fade.order,
    'the rain film returns to the spoken street scene',
  )
  assert.equal(commands[31985].opcode, 0x46)
  const [col, row, half] = commands[31985].operands
  const x = col * 32 + half * 16
  const y = row * 16 + half * 8
  const expected = { leader: [x, y], camera: [x - 160, y - 112] }
  const inStreet = (event) =>
    event.scene === 's245' && reveal.order < event.order && event.order < fade.order
  const street = events.filter(
    (event) =>
      inStreet(event) &&
      (game
        ? event.kind === 'world-drawn' && event.visible
        : event.kind === 'rain-draw' && event.matte < 1),
  )
  const wrong = street.find((event) =>
    game
      ? !isDeepStrictEqual({ leader: event.leader, camera: event.camera }, expected)
      : event.mode !== 'idle' || !isDeepStrictEqual(event.world, expected),
  )
  if (!street.length || wrong)
    issues.push({ issue: 'rain-film-return-composition', actual: wrong, expected })
  let firstCaption
  if (!game) {
    const clear = mark('s245', 31982, 8, 'clearFrameAnimation')
    firstCaption = events.find(
      (row) => row.kind === 'rain-draw' && inStreet(row) && row.order > patrol.order && row.caption,
    )
    const covered = events.findLast(
      (row) => row.kind === 'rain-draw' && row.scene === 's245' && row.order < clear?.order,
    )
    if (covered?.asset !== 8 || covered.matte !== 1 || clear.order >= reveal.order)
      issues.push({ issue: 'rain-film-cleared-before-curtain', actual: covered })
    if (
      firstCaption?.mode !== 'idle' ||
      firstCaption.asset !== undefined ||
      firstCaption.matte !== 0
    )
      issues.push({ issue: 'rain-film-not-cleared-before-street-dialogue', actual: firstCaption })
  }
  const announce = mark('s245', 31974, 1, 'dialog')
  const fadeToFilm = mark('s245', 31978, 4, 'fade')
  const flight = mark('s245', 31991, 20, 'sceneTimeline')
  const threaten = mark('s245', 31996, 29, 'dialog')
  assert(announce && fadeToFilm && flight && threaten)
  const rainDialogue = [
    ['rain-chief', announce, fadeToFilm, [{ first: 31974, last: 31975, initialSlot: 'top' }], []],
    [
      'rain-street',
      patrol,
      fade,
      [
        { first: 31987, last: 31989, initialSlot: 'top' },
        { first: 31996, last: 31998 },
      ],
      ['e4337'],
    ],
  ].map(([phase, start, end, pages, actors]) =>
    inspectWorldDialogueCoverage({
      phase,
      scene: 's245',
      start: start.atMs,
      end: end.atMs,
      expected: sourceDialogueGroups(
        commands,
        pages.map((page) => ({ scene: 's245', ...page })),
      ),
      actors,
      events,
      draws,
      locale: source.locale,
      background: true,
    }),
  )
  // The original random look can take one last turn after the explicit 31994
  // pose. Check that timing separately from the canonical fixed speaking pose.
  const address = rainDialogue[1].cues.find(({ cue }) => cue === 'dlg.11122')
  for (const { view, order, renderId } of address?.views ?? []) {
    const pose = view.cast.e4337
    const direction = ['down', 'left', 'up', 'right'].indexOf(pose?.[2])
    if (
      pose?.[0] !== 562 ||
      !isDeepStrictEqual(pose[1], [880, 968]) ||
      direction < 0 ||
      pose[3] !== direction * 3 ||
      (!game && direction !== 0)
    )
      issues.push({ issue: 'rain-street-leader-address-pose', actual: { order, renderId, pose } })
  }
  const streetActing = inspectRainStreetCast({
    events,
    source,
    reveal,
    flight,
    threaten,
    first: street[0],
    issues,
  })
  spans.push({ id: 'rain-street-after-film', startAtMs: patrol.atMs + 25, endAtMs: fade.atMs - 25 })
  return {
    rainFilms: films,
    rainStreet: { expected, first: street[0], firstCaption, acting: streetActing },
    rainDialogue,
    rainPictures: spans.map((span) => ({ ...span, sample: 'picture', minLitFraction: 0.08 })),
  }
}

function inspectRainStreetCast({ events, source, reveal, flight, threaten, first, issues }) {
  const { commands, rainStreetActors } = source
  assert.deepEqual(commands[32006].operands, [65535, 65528, 4])
  const initialVisible = new Set([4337, 4338, 4339, 4340, 4341, 4344, 4345])
  const direction = ['down', 'left', 'up', 'right']
  const beforeFlight = events.filter(
    ({ kind, scene, order, visible }) =>
      kind === 'world-drawn' &&
      scene === 's245' &&
      visible &&
      reveal.order < order &&
      order < flight.order,
  )
  const walking = events.filter(
    ({ kind, scene, order, visible }) =>
      kind === 'world-drawn' &&
      scene === 's245' &&
      visible &&
      flight.order < order &&
      order < threaten.order,
  )
  const oldDialogue = events.find(
    ({ kind, scene, order, dialogue }) =>
      kind === 'world-render' &&
      scene === 's245' &&
      dialogue &&
      flight.order < order &&
      order < threaten.order,
  )
  if (oldDialogue) issues.push({ issue: 'rain-flight-drew-old-dialogue', actual: oldDialogue })
  return rainStreetActors.map(({ id, x, y, spriteNum, direction: facing, currentFrameNum }) => {
    const actor = `e${id}`
    const expected = initialVisible.has(id)
      ? [spriteNum, [x, y], direction[facing], facing * 3 + currentFrameNum]
      : null
    const firstPose = poseOf(first?.actors?.[actor])
    if (!isDeepStrictEqual(firstPose, expected))
      issues.push({ issue: 'rain-street-first-actor-pose', actor, actual: firstPose, expected })
    const early = beforeFlight.find(
      ({ actors }) => !isDeepStrictEqual(poseOf(actors[actor]), expected),
    )
    if (early)
      issues.push({ issue: 'rain-actor-started-during-dialogue', actor, actual: early, expected })
    const steps = []
    for (const frame of walking) {
      const pose = poseOf(frame.actors[actor])
      if (
        !pose ||
        isDeepStrictEqual(pose[1], steps.at(-1)?.pose[1]) ||
        isDeepStrictEqual(pose[1], [x, y])
      )
        continue
      const count = (x - pose[1][0]) / 8
      steps.push({ count, pose, order: frame.order, atMs: frame.atMs })
    }
    if (id === 4337) {
      if (steps.length) issues.push({ issue: 'rain-leader-left-his-mark', actor, steps })
      return { actor, firstPose, steps }
    }
    const broken = steps.find(({ count, pose, atMs }, i) => {
      if (!Number.isInteger(count) || count < 1) return true
      const last = steps[i - 1]
      return (
        !isDeepStrictEqual(pose, [
          spriteNum,
          [x - 8 * count, y + 4 * count],
          'down',
          [0, 1, 0, 2][count % 4],
        ]) ||
        (last && (count !== last.count + 1 || Math.abs(atMs - last.atMs - 100) > 55))
      )
    })
    if (steps.length < 2 || broken)
      issues.push({ issue: 'rain-soldier-escape-steps', actor, actual: broken, seen: steps.length })
    return { actor, firstPose, steps }
  })
}

// A sprite can overlap the final four rows and still fail the event viewport
// test. Its selected pose proves a movement step, never a submitted sprite.
function altarEdgePose(actor, camera, game) {
  const { position, rect, cullVy } = actor
  if (
    !game &&
    (actor.reason !== 'event-viewport' ||
      !isDeepStrictEqual(actor.eventViewport, [320, 200]) ||
      actor.height !== 0)
  )
    return false
  if (
    !Array.isArray(rect) ||
    rect.length !== 4 ||
    !rect.every(Number.isSafeInteger) ||
    rect[2] <= 0 ||
    rect[3] <= 0
  )
    return false
  const [left, top, width, height] = rect
  const screenY = top - camera[1]
  return (
    left < camera[0] + 320 &&
    left + width > camera[0] &&
    screenY < 200 &&
    cullVy === screenY + 4 &&
    cullVy >= 200 &&
    isDeepStrictEqual(position, [left + Math.floor(width / 2), top + height - 7])
  )
}

export function inspectDaliAltar({ events, draws, boundaries, source, spec, game }) {
  const { trigger, launch, won, control } = boundaries
  const issues = []
  const check = (rule, actual, expected) => {
    if (!isDeepStrictEqual(actual, expected)) issues.push({ rule, actual, expected })
  }
  const visits = [...spec.sceneRoute.visits, { ...spec.sceneRoute.return, scene: spec.scene }]
  const between = ({ order }) => trigger.order < order && order < launch.order
  const hooks = events.filter((event) => between(event) && event.kind === 'scene-hook')
  check(
    'original item route consumes every authored scene hook in order',
    hooks.map(({ scene, start, variant, stage }) =>
      game ? [scene, start] : [scene, variant, stage],
    ),
    visits.map(({ scene, start, variant, stage }) =>
      game ? [scene, start] : [scene, variant ?? 'default', stage ?? 'initial'],
    ),
  )
  const loads = events.filter(
    (event) => between(event) && event.kind === 'script-op' && event.target,
  )
  check(
    'each transfer comes from its authored script, including the second rain entrance',
    loads.map(({ scene, target, ip }) => (game ? [scene, target, ip] : [scene, target])),
    source.route.segments.map(({ scene, leave }, index) =>
      game ? [scene, visits[index].scene, leave] : [scene, visits[index].scene],
    ),
  )
  const world = events.filter(({ kind, visible }) => kind === 'world-drawn' && visible)
  const firstFrames = events.filter((event) => between(event) && event.kind === 'scene-first-drawn')
  check(
    'each scene has a visible frame from its first actual submission',
    firstFrames.map(({ scene }) => scene),
    visits.map(({ scene }) => scene),
  )
  const firstViews = firstFrames.map(({ scene, leader, camera }) => [scene, leader, camera])
  const expectedFirstViews = sourceArrivals(source.commands, visits)
  for (const [index, expected] of expectedFirstViews.entries()) {
    const first = firstFrames[index]
    check(
      `visit ${index + 1} has the original first visible party and camera`,
      firstViews[index],
      expected,
    )
    if (!first) continue
    const nativeFrame = world.find(({ order }) => order === first.order - 1)
    check(
      `visit ${index + 1} first receipt binds the actual submitted world`,
      nativeFrame && [nativeFrame.scene, nativeFrame.leader, nativeFrame.camera],
      expected,
    )
    if (game) continue
    const nextMotion = events.find(
      ({ kind, scene, order, op }) =>
        kind === 'script-op' &&
        scene === first.scene &&
        order > first.order &&
        [
          'moveParty',
          'nudgeParty',
          'cameraPan',
          'cameraSnap',
          'teleportParty',
          'loadScene',
        ].includes(op),
    )
    const next = Math.min(
      nextMotion?.order ?? Infinity,
      firstFrames[index + 1]?.order ?? launch.order,
    )
    const wrong = world.find(
      ({ scene, order, leader, camera }) =>
        scene === first.scene &&
        first.order < order &&
        order < next &&
        !isDeepStrictEqual([scene, leader, camera], expected),
    )
    if (wrong)
      issues.push({
        issue: 'wrong-visible-scene-frame',
        scene: first.scene,
        at: wrong,
        actual: [wrong.scene, wrong.leader, wrong.camera],
        expected,
      })
  }
  const entrance = hooks.find(({ scene }) => scene === spec.scene)
  const returnFrame = world.find(({ scene, order }) => scene === spec.scene && order > won.order)
  check('first visible altar frame after its entry hook', Boolean(firstViews.at(-1)?.[1]), true)
  check('first visible altar frame after victory', Boolean(returnFrame), true)
  const entryFrames = events.filter(
    ({ kind, order }) =>
      launch.order < order && order < won.order && ['entry-band', 'entry-complete'].includes(kind),
  )
  check(
    'the altar dialogue cleared before the battle transition',
    inspectClearedDialogueFrames(draws, entryFrames, spec.scene).issue,
    null,
  )
  const windows = [
    [
      'altar-challenge',
      entrance ?? trigger,
      launch,
      spec.sceneRoute.return.start,
      spec.disk.battle - 1,
    ],
    ['altar-return', won, control, spec.disk.battle + 1, spec.world.handoff.ip - 1],
  ]
  const coverage = windows.map(([phase, start, end, first, last]) =>
    inspectWorldDialogueCoverage({
      phase,
      scene: spec.scene,
      start: start.atMs,
      end: end.atMs,
      expected: sourceDialogueGroups(source.commands, [{ scene: spec.scene, first, last }]),
      actors: ['e4167', 'e4168'],
      events,
      draws,
      locale: source.locale,
      background: true,
    }),
  )
  const stageFrames = world.filter(
    ({ scene, order }) =>
      scene === spec.scene && order > (entrance?.order ?? trigger.order) && order < launch.order,
  )
  const actions = Object.fromEntries(
    spec.watched.map((id) => [
      id,
      distinctPoseSequence(stageFrames, ({ actors }) => poseOf(actors[id])),
    ]),
  )
  const edgeActors = {}
  for (const { actors, edgeActors: culled, camera } of stageFrames) {
    for (const [id, actor] of Object.entries(culled ?? {})) {
      const valid =
        !Object.hasOwn(actors, id) &&
        spec.watched.includes(id) &&
        altarEdgePose(actor, camera, game)
      check(`${id} was omitted by the original bottom-edge culling rule`, valid, true)
      if (!valid) continue
      const witness = { pose: poseOf(actor), rect: actor.rect, camera, cullVy: actor.cullVy }
      edgeActors[id] ??= []
      const trace = edgeActors[id]
      if (!isDeepStrictEqual(trace.at(-1), witness)) trace.push(witness)
    }
  }
  const start = Object.fromEntries(
    source.originalSceneActors.map(({ id, x, y, spriteNum }) => [`e${id}`, [spriteNum, [x, y]]]),
  )
  const crowd = Object.fromEntries(
    Object.entries(actions)
      .filter(([id]) => Number(id.slice(1)) <= 4166)
      .map(([id, poses]) => {
        const first = poses.find(Boolean)
        check(`${id} appears at the original altar position`, first?.slice(0, 2), start[id])
        check(`${id} leaves the visible stage by battle entry`, poses.at(-1), null)
        const moving = poses.findIndex((pose) => pose && !isDeepStrictEqual(pose[1], start[id][1]))
        if (Number(id.slice(1)) <= 4155) {
          // These actors play repeatable ambient poses on one fixed foot point.
          check(`${id} remains on the original celebration mark`, moving, -1)
          check(
            `${id} always uses its own celebration sprite`,
            poses.filter(Boolean).every(([sprite]) => sprite === start[id][0]),
            true,
          )
          return [id, []]
        }
        // Both engines now cull at the bottom edge. Use the rejected selection
        // only for this trajectory, never for the cast visible during dialogue.
        const escapePoses = distinctPoseSequence(stageFrames, ({ actors, edgeActors }) =>
          poseOf(actors[id] ?? edgeActors?.[id]),
        )
        const from = escapePoses.findIndex(
          (pose) => pose && !isDeepStrictEqual(pose[1], start[id][1]),
        )
        check(`${id} performs a seen escape movement`, from >= 0, true)
        return [id, escapePoses.slice(Math.max(0, from))]
      }),
  )
  const beast = actions.e4167.filter((pose) => pose && pose[3] < 6)
  check(
    'the earth beast is drawn from the first emergence frame through its final standing frame',
    beast,
    Array.from({ length: 6 }, (_, frame) => [...start.e4167, 'down', frame]),
  )
  check(
    'the first actual return shows the earth beast already sunk and the chief standing',
    returnFrame && ['e4167', 'e4168'].map((id) => poseOf(returnFrame.actors[id])),
    [
      [...start.e4167, 'down', 6],
      [start.e4168[0], [944, 1256], 'down', 0],
    ],
  )
  check(
    'the chief begins on the original mark and uses its original starting pose',
    actions.e4168.find(Boolean),
    [...start.e4168, 'up', 6],
  )
  const rain = inspectRainFilms(events, draws, source, game, issues)
  const { rainDialogue, ...rainPresentation } = rain
  const finalRain = hooks.at(-2)
  const prayer = inspectWorldDialogueCoverage({
    phase: 'rain-prayer',
    scene: 's227',
    start: hooks[0].atMs,
    end: hooks[1].atMs,
    expected: sourceDialogueGroups(source.commands, [
      { scene: 's227', first: 32045, last: 32046 },
      { scene: 's227', first: 32057, last: 32059 },
    ]),
    events,
    draws,
    locale: source.locale,
  })
  const rainResponse = inspectWorldDialogueCoverage({
    phase: 'rain-altar-return',
    scene: 's227',
    start: finalRain.atMs,
    end: entrance.atMs,
    expected: sourceDialogueGroups(source.commands, [{ scene: 's227', first: 32067, last: 32069 }]),
    actors: ['e4008', 'e4009', 'e4010', 'e4011', 'e4012', 'e4013', 'e4014', 'e4015'],
    events,
    draws,
    locale: source.locale,
    background: true,
  })
  return {
    coverage: [...coverage, ...rainDialogue, prayer, rainResponse],
    issues,
    actions,
    edgeActors,
    rainRoute: inspectRainRouteFrames({ events, hooks, launch, source, issues }),
    ...rainPresentation,
    ...inspectAltarCadence(events, stageFrames, firstFrames.at(-1), source.commands, game, issues),
    comparable: {
      firstViews,
      returnView: returnFrame ? [returnFrame.leader, returnFrame.camera] : null,
      chief: chiefPoses(actions.e4168),
      crowd,
      beast,
    },
  }
}
