import { isDeepStrictEqual as equal } from 'node:util'
import { leaf } from './inn-ambush-route-evidence.mjs'
import { actorPose, compact, hasInk, sprite, witness } from './story-world-frames.mjs'

const ambushPath = (...indices) => ['initial', 0, 'call:yuhang-inn-miao-ambush', ...indices]
function actorTrack(rows, id, from, to) {
  const draws = rows.filter(
    (row) => row.lit && row.world.scene === 's003' && row.atMs >= from && row.atMs < to,
  )
  const poses = draws.map((row) => sprite(row, id))
  return draws.flatMap((row, i) => {
    const current = poses[i],
      previous = poses[i - 1]
    if (!current || (previous && equal(actorPose(previous), actorPose(current)))) return []
    return [{ row, pose: current, step: [...current.position, current.facing, current.frame] }]
  })
}

function expectMotion(track, expected, id, issue) {
  const actual = track.map(({ step }) => step)
  if (!equal(actual, expected)) {
    const first = expected.findIndex((step, i) => !equal(step, actual[i]))
    issue('wrong-foreground-motion', track[first]?.row ?? track.at(-1)?.row, {
      id,
      expected,
      actual,
    })
  }
  return track.map(({ row, step }) => ({
    frame: row.id,
    atMs: row.atMs,
    step,
    occlusion: witness(row).occlusion,
  }))
}

function ambushCauses(causes, owner) {
  return causes.filter(
    ({ runId, scene, sceneVisit }) =>
      scene === 's003' && runId === owner.runId && sceneVisit === owner.sceneVisit,
  )
}

function findDeadlineWait(causes, matches) {
  const starts = causes.filter((event) => event.phase === 'wait-start' && matches(event))
  const start = starts[0]
  if (
    starts.length !== 1 ||
    !Number.isInteger(start.waitId) ||
    !Number.isInteger(start.occurrence?.id)
  )
    return null
  const ends = causes.filter((event) => event.phase === 'wait-end' && event.waitId === start.waitId)
  const end = ends[0]
  if (
    ends.length !== 1 ||
    end.reason !== 'deadline' ||
    end.occurrence?.id !== start.occurrence.id ||
    end.order <= start.order
  )
    return null
  const nativeMs = end.clock?.now - start.clock?.now
  return Number.isFinite(nativeMs) ? { start, end, nativeMs } : null
}

export function proveInnAmbushAuntFirstBeat(rows, story, owner, first, second) {
  if (!first || !second) return null
  // The first postbattle placement must actually reach the canvas before its hold is armed.
  const events = ambushCauses(story.causes, owner)
  const aunt = { scene: 's003', entity: 'e56' }
  const placement = events.find(
    (event) =>
      event.phase === 'leaf-completed' &&
      equal(event.occurrence?.path, ambushPath(20)) &&
      equal(leaf(event), { kind: 'setEntityFrame', target: aunt, frame: 0 }),
  )
  const wait = findDeadlineWait(
    events,
    (event) =>
      event.order > placement?.order &&
      event.atMs < second.atMs &&
      equal(event.occurrence?.path, ambushPath(21, 'body', 0)) &&
      equal(leaf(event), { kind: 'wait', ms: 100 }) &&
      event.ms === 100,
  )
  if (!wait) return null
  const moved = events.find(
    (event) =>
      event.order > wait.end.order &&
      event.phase === 'leaf-completed' &&
      equal(event.occurrence?.path, ambushPath(21, 'body', 2)) &&
      equal(leaf(event), { kind: 'nudgeEntity', target: aunt, dx: 6, dy: -3 }),
  )
  if (!moved) return null
  const twoRefreshes = 2 * (1000 / 60)
  const submission = (event) =>
    rows.find(
      (row) =>
        row.atMs >= event.atMs &&
        row.world?.scene === owner.scene &&
        row.lit &&
        !row.fading &&
        !row.cinematic &&
        !row.effects?.dither,
    )
  const drawAt = (row) => story.worldRenders.findLast(({ atMs }) => atMs <= row.atMs)
  const draws = [drawAt(first), drawAt(second)]
  if (
    draws.some(
      (draw) => !draw || draw.scene !== owner.scene || draw.sceneVisit !== owner.sceneVisit,
    ) ||
    !(placement.order < draws[0].order && draws[0].order < wait.start.order) ||
    !(moved.order < draws[1].order && first.atMs <= wait.start.atMs) ||
    wait.nativeMs < 99.5 ||
    wait.nativeMs > 128 ||
    second.atMs - first.atMs < 100 - twoRefreshes ||
    // Check the native draw's delivery separately from the composite sampling and visible hold.
    draws[0].atMs - placement.atMs > twoRefreshes ||
    draws[1].atMs - moved.atMs > twoRefreshes ||
    submission(placement)?.id !== first.id ||
    submission(moved)?.id !== second.id
  )
    return null
  return {
    placements: [placement.order, moved.order],
    submissions: [first.id, second.id],
    draws: draws.map(({ order }) => order),
    visibleStartAtMs: first.atMs,
    timerStartAtMs: wait.start.atMs,
    waitId: wait.start.waitId,
    start: wait.start.order,
    end: wait.end.order,
    nativeMs: wait.nativeMs,
  }
}

function motionRhythm(track, id, issue, firstBeat) {
  for (const [i, { row, step }] of track.entries()) {
    const previous = track[i - 1]
    if (!previous) continue
    const elapsed = row.atMs - previous.row.atMs
    if (equal(previous.step.slice(0, 2), step.slice(0, 2))) continue
    if ((elapsed < 72 && !(i === 1 && firstBeat)) || elapsed > 128)
      issue('wrong-inn-foreground-step-cadence', row, { id, elapsed, previous: previous.row.id })
    if (hasInk(row)) issue('stale-dialogue-during-foreground-motion', row, { id })
  }
}

function inspectHandedOffPose(rows, pages, issue) {
  const find = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const cases = [
    {
      id: 'hostage-double',
      from: 974,
      to: 976,
      ip: 2749,
      actors: [
        ['e57', 215, [1072, 1672], 'down', 0],
        ['e58', 214, [1088, 1664], 'down', 0],
      ],
      hidden: ['e56', 'e59'],
    },
    {
      id: 'xiaoyao-stops-before-answering',
      from: 976,
      to: 979,
      ip: 2756,
      actors: [['party', 2, [1120, 1680], 'left', 3]],
      hidden: [],
    },
    {
      id: 'aunt-finishes-cloud-palm',
      from: 979,
      to: 982,
      ip: 2791,
      actors: [['e57', 215, [1072, 1672], 'down', 2]],
      hidden: [],
    },
    {
      id: 'xiaoyao-stops-before-praising-aunt',
      from: 990,
      to: 993,
      ip: 2814,
      actors: [['party', 2, [1088, 1664], 'left', 3]],
      hidden: [],
    },
    {
      id: 'aunt-turns-to-xiaoyao',
      from: 993,
      to: 995,
      ip: 2819,
      actors: [['e56', 21, [1056, 1648], 'right', 9]],
      hidden: [],
    },
    { id: 'clear-before-xiaoyao-replies', from: 998, to: 1001, ip: 2828, actors: [], hidden: [] },
    {
      id: 'clear-before-asking-about-linger',
      from: 1004,
      to: 1007,
      ip: 2837,
      actors: [],
      hidden: [],
    },
    {
      id: 'clear-before-offering-linger-a-room',
      from: 1007,
      to: 1011,
      ip: 2843,
      actors: [],
      hidden: [],
    },
  ]
  return cases.map(({ id, from, to, ip, actors, hidden }) => {
    const before = find(from)?.confirmedAtMs,
      after = find(to)?.atMs
    if (!Number.isFinite(before) || !Number.isFinite(after)) return { id }
    const window = rows.filter(
      (row) => row.lit && row.world.scene === 's003' && row.atMs >= before - 3 && row.atMs <= after,
    )
    const matches = (row) =>
      hidden.every((name) => !sprite(row, name)) &&
      actors.every(([name, asset, position, facing, frame]) => {
        const pose = sprite(row, name)
        return (
          pose &&
          equal(
            [pose.asset, pose.position, pose.facing, pose.frame],
            [asset, position, facing, frame],
          )
        )
      })
    const painted = window.find(actors.length ? matches : (row) => !hasInk(row))
    const dialogue = painted && window.find((row) => row.id >= painted.id && hasInk(row))
    const dwell = painted && dialogue ? dialogue.atMs - painted.atMs : null
    if (
      !painted ||
      hasInk(painted) ||
      dwell === null ||
      dwell < 50 ||
      dwell > 135 ||
      window.some((row) => row.id >= painted.id && !matches(row))
    )
      issue('story-pose-must-be-painted-before-next-dialogue', painted, {
        id,
        to,
        ip,
        expected: actors,
        dwell,
        actual: witness(painted),
      })
    return { id, ip, painted: witness(painted), dialogue: witness(dialogue), dwell }
  })
}

function proveInnAmbushFirstWalkClock(
  rows,
  pressed,
  firstClear,
  firstStep,
  { causes, inputs, owner },
) {
  if (!firstClear || !firstStep) return null
  const keys = inputs.filter(
    ({ type, repeat, key, atMs }) =>
      type === 'keydown' && !repeat && key === 'Enter' && Math.abs(atMs - pressed) <= 50,
  )
  const key = keys[0]
  if (keys.length !== 1) return null
  const events = ambushCauses(causes, owner)
  const advance = events.find(
    (event) =>
      event.phase === 'dialogue' &&
      event.source === 'advance' &&
      equal(event.occurrence?.path, ambushPath(43)) &&
      leaf(event)?.cue?.rows?.[0]?.text === 'dlg.976' &&
      event.atMs >= key.atMs &&
      event.atMs - key.atMs <= 32,
  )
  if (!advance) return null
  const waits = [44, 46].map((index) =>
    findDeadlineWait(
      events,
      (event) =>
        equal(event.occurrence?.path, ambushPath(index)) &&
        event.ms === 100 &&
        equal(leaf(event), { kind: 'wait', ms: 100 }),
    ),
  )
  const [beforeClear, beforeStep] = waits
  const completed = (index, command) =>
    events.find(
      (event) =>
        event.phase === 'leaf-completed' &&
        equal(event.occurrence?.path, ambushPath(index)) &&
        equal(leaf(event), command),
    )
  const clear = completed(45, { kind: 'clearDialog' })
  const step = completed(47, { kind: 'nudgeParty', dx: -8, dy: -4, layer: 0 })
  if (
    !beforeClear ||
    !beforeStep ||
    !clear ||
    !step ||
    beforeClear.start.order <= advance.order ||
    beforeClear.end.order >= clear.order ||
    beforeStep.start.order <= clear.order ||
    beforeStep.end.order >= step.order ||
    waits.some(({ nativeMs }) => nativeMs < 99.5 || nativeMs > 128) ||
    rows.find(({ atMs }) => atMs >= clear.atMs)?.id !== firstClear.id ||
    rows.find(({ atMs }) => atMs >= step.atMs)?.id !== firstStep.id
  )
    return null
  return {
    key: key.order,
    advance: advance.order,
    clear: clear.order,
    step: step.order,
    waits: waits.map(({ start, end, nativeMs }) => ({
      start: start.order,
      end: end.order,
      nativeMs,
    })),
  }
}

export function inspectInnAmbushPartyWalks(rows, pages, issue, native) {
  const cases = [
    { ip: 2755, from: 976, to: 979, origin: [1152, 1696], firstAt: 200 },
    { ip: 2813, from: 990, to: 993, origin: [1120, 1680], firstAt: 100 },
  ]
  // The native three-frame left-facing sprite maps walk-clock phases to [3, 4, 3, 5].
  const phases = [
    [4, 3, 5, 3],
    [5, 3, 4, 3],
  ]
  const page = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const walks = cases.map(({ ip, from, to, origin, firstAt }) => {
    const pressed = page(from)?.confirmedAtMs,
      next = page(to)?.atMs
    if (!Number.isFinite(pressed) || !Number.isFinite(next)) {
      issue('missing-xiaoyao-walk-dialogue-boundary', null, { id: ip, from, to })
      return { id: ip, steps: [] }
    }
    const window = rows.filter(
      (row) => row.lit && row.world.scene === 's003' && row.atMs >= pressed - 3 && row.atMs <= next,
    )
    const positions = Array.from({ length: 4 }, (_, i) => [
      origin[0] - (i + 1) * 8,
      origin[1] - (i + 1) * 4,
    ])
    const footfalls = positions.map((position) =>
      window.filter((row) => equal(sprite(row)?.position, position)),
    )
    const frameSequence = footfalls.map(([draw]) => sprite(draw)?.frame ?? null)
    if (!phases.some((phase) => equal(phase, frameSequence)))
      issue('wrong-xiaoyao-scripted-gait-phase', footfalls.flat()[0], {
        id: ip,
        expected: phases,
        actual: frameSequence,
        footfalls: footfalls.map(([draw]) => draw?.id ?? null),
      })
    const firstClear = window.find((row) => !hasInk(row))
    const expectedClear = ip === 2755 ? origin : positions[0]
    const clearFrames = ip === 2755 ? [3] : [4, 5]
    const clearPose = sprite(firstClear)
    const clearAt = firstClear?.atMs - pressed
    const firstStep = footfalls[0][0]
    const firstWalkClock =
      ip === 2755 && native
        ? proveInnAmbushFirstWalkClock(rows, pressed, firstClear, firstStep, native)
        : null
    if (
      !firstClear ||
      !equal(clearPose?.position, expectedClear) ||
      !clearFrames.includes(clearPose?.frame) ||
      clearPose?.asset !== 2 ||
      clearPose?.facing !== 'left' ||
      Math.abs(clearAt - 100) > 32
    )
      issue('wrong-first-xiaoyao-clearance-pose-or-clock', firstClear, {
        id: ip,
        from,
        to,
        expectedClear,
        clearAt,
        actual: witness(firstClear),
      })
    const steps = positions.map((position, index) => {
      const sameFoot = footfalls[index]
      const draw = sameFoot[0]
      const poseFrame = frameSequence[index]
      const elapsed = draw?.atMs - pressed
      const fromFirstStep = draw?.atMs - firstStep?.atMs
      const fromClearance = draw?.atMs - firstClear?.atMs
      const wrongOpeningTiming =
        index === 0 &&
        ((Math.abs(elapsed - firstAt) > 34 && !firstWalkClock) ||
          (ip === 2755 ? Math.abs(fromClearance - 100) > 28 : draw?.id !== firstClear?.id))
      const wrong = sameFoot.find((row) => {
        const actor = sprite(row)
        return actor.frame !== poseFrame || actor.asset !== 2 || actor.facing !== 'left'
      })
      if (!draw || wrong || hasInk(draw) || wrongOpeningTiming)
        issue('wrong-xiaoyao-scripted-footfall-or-gait', wrong ?? draw, {
          id: `${ip}-${index + 1}`,
          ip,
          position,
          poseFrame,
          elapsed,
          fromFirstStep,
          fromClearance,
          actual: witness(wrong ?? draw),
        })
      return { ...witness(draw), position, poseFrame, elapsed, fromFirstStep }
    })
    const sequence = compact(window.map((row) => sprite(row)?.position))
    if (!equal(sequence, [origin, ...positions]) && !equal(sequence, positions))
      issue('extra-or-reordered-xiaoyao-scripted-motion', window[0], {
        id: ip,
        sequence,
        expected: positions,
      })
    const irregular = steps.findIndex(
      ({ atMs }, i) =>
        i > 0 &&
        Number.isFinite(atMs) &&
        Number.isFinite(steps[i - 1].atMs) &&
        Math.abs(atMs - steps[i - 1].atMs - 100) > 28,
    )
    if (irregular >= 0)
      issue(
        'wrong-xiaoyao-neighboring-footfall-cadence',
        window.find(({ id }) => id === steps[irregular].frame),
        { id: ip, interval: steps[irregular].atMs - steps[irregular - 1].atMs },
      )
    const first = steps[0],
      last = steps.at(-1)
    const leaked = window.find(
      (row) => row.atMs >= first?.atMs && row.atMs < last?.atMs && hasInk(row),
    )
    if (leaked) issue('dialogue-over-xiaoyao-scripted-motion', leaked, { id: ip })
    return {
      id: ip,
      firstClear: witness(firstClear),
      clearAt,
      firstWalkClock,
      frameSequence,
      steps,
    }
  })
  const [first, second] = walks
  // Each four-step walk completes a cycle; its native stop flips the stored phase by two.
  if (
    phases.some((phase) => equal(phase, first.frameSequence)) &&
    equal(first.frameSequence, second.frameSequence)
  )
    issue('xiaoyao-walks-did-not-alternate-native-starting-foot', null, {
      id: second.id,
      original: first.frameSequence,
      actual: second.frameSequence,
      footfalls: second.steps.map(({ frame }) => frame),
    })
  return walks
}

export function inspectInnAmbushPalmWindup(
  rows,
  { pressed, stance, launched, engine, causes, owner },
  issue,
) {
  const game = engine === 'game'
  const window = rows.filter(({ atMs }) => atMs >= pressed && atMs <= launched?.atMs)
  const cleared = window.find((row) => !hasInk(row))
  const painted = [cleared, stance, launched]
  const owned = ambushCauses(causes, owner)
  // Game's 0x0005 requests 60 ms and advances on its 100 ms script clock.
  const waits = [2761, 2763].map((ip, index) => {
    const path = ambushPath([62, 66][index])
    const wait = findDeadlineWait(owned, (event) =>
      game
        ? event.ip === ip &&
          event.type === 'redraw' &&
          event.ms === 60 &&
          equal(event.occurrence?.command, { op: 'raw', opcode: 5, operands: [0, 0, 0] })
        : equal(event.occurrence?.path, path) &&
          event.ms === 100 &&
          equal(leaf(event), { kind: 'wait', ms: 100 }),
    )
    if (!wait) return null
    const { start, end, nativeMs } = wait
    const before = window.find(({ atMs }) => atMs >= start.atMs)
    const after = window.find(({ atMs }) => atMs >= end.atMs)
    if (
      start.atMs < pressed - 3 ||
      !before ||
      !after ||
      before.id !== painted[index]?.id ||
      after.id !== painted[index + 1]?.id ||
      nativeMs < 99.5 ||
      nativeMs > 130
    )
      return null
    return { waitId: start.waitId, start: start.order, end: end.order, nativeMs }
  })
  const durations = painted.slice(1).map((row, index) => row?.atMs - painted[index]?.atMs)
  const unexpected = window.find((row) => {
    const auntFrame = Number(row.id >= stance?.id)
    const leaderFrame = Number(row.id >= launched?.id)
    return (
      !row.lit ||
      row.world.scene !== 's003' ||
      (row.id >= cleared?.id && hasInk(row)) ||
      sprite(row, 'e57')?.frame !== auntFrame ||
      sprite(row, 'e58')?.frame !== leaderFrame
    )
  })
  if (
    painted.some((row) => !row) ||
    waits.some((wait) => !wait) ||
    durations.some((duration) => !Number.isFinite(duration) || Math.abs(duration - 100) > 30) ||
    unexpected
  )
    issue('wrong-cloud-palm-clearance-or-windup', unexpected ?? cleared, {
      id: 'e58',
      frames: painted.map((row) => row?.id),
      durations,
      waits,
    })
  return { cleared: cleared?.id, stance: stance?.id, launched: launched?.id, durations, waits }
}

export function inspectAftermath(rows, pages, battle, recording, story, calls, issue) {
  const byId = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const door = byId(974),
    villain = byId(979),
    scold = byId(982),
    pause = byId(988),
    result = byId(990)
  if (
    ![door, villain, scold, pause, result].every(({ confirmedAtMs } = {}) =>
      Number.isFinite(confirmedAtMs),
    )
  )
    return {}
  const entrance = actorTrack(rows, 'e56', battle.won.atMs, door.confirmedAtMs)
  const auntApproach = [
    ...Array.from({ length: 13 }, (_, i) => [992 + i * 6, 1712 - i * 3, 'up', [6, 7, 6, 8][i % 4]]),
    [1072, 1672, 'up', 6],
    [1072, 1672, 'right', 9],
    [1072, 1672, 'up', 6],
    [1072, 1672, 'right', 9],
  ]
  const auntBack = actorTrack(rows, 'e56', pause.confirmedAtMs, result.confirmedAtMs)
  const returning = [
    [1072, 1672, 'left', 3],
    [1078, 1669, 'up', 7],
    [1088, 1664, 'up', 6],
    [1082, 1661, 'left', 4],
    [1076, 1658, 'left', 3],
    [1070, 1655, 'left', 5],
    [1064, 1652, 'left', 3],
    [1056, 1648, 'left', 3],
  ]
  const stunt = actorTrack(rows, 'e58', villain.confirmedAtMs, scold.atMs ?? scold.confirmedAtMs)
  const thrown = [
    [1088, 1664, 'down', 0],
    [1088, 1664, 'down', 1],
    [1072, 1648, 'down', 2],
    [1056, 1632, 'down', 2],
    [1040, 1624, 'down', 2],
    [1024, 1616, 'down', 2],
    [1024, 1618, 'down', 2],
    [1024, 1622, 'down', 2],
    [1024, 1630, 'down', 2],
  ]
  const auntStunt = actorTrack(
    rows,
    'e57',
    villain.confirmedAtMs,
    scold.atMs ?? scold.confirmedAtMs,
  )
  const stances = [0, 1, 2].map((frame) => [1072, 1672, 'down', frame])
  const motion = {
    auntApproach: expectMotion(entrance, auntApproach, 'e56-arrive', issue),
    auntReturn: expectMotion(auntBack, returning, 'e56-return', issue),
    throw: expectMotion(stunt, thrown, 'e58-throw', issue),
    auntStances: expectMotion(auntStunt, stances, 'e57-poses', issue),
  }
  const windup = inspectInnAmbushPalmWindup(
    rows,
    {
      pressed: villain.confirmedAtMs,
      stance: auntStunt[1]?.row,
      launched: stunt[1]?.row,
      engine: recording.engine,
      causes: story.causes,
      owner: calls.aftermath,
    },
    issue,
  )
  const firstAuntBeat =
    recording.engine === 'reforge'
      ? proveInnAmbushAuntFirstBeat(
          rows,
          story,
          calls.aftermath,
          entrance[0]?.row,
          entrance[1]?.row,
        )
      : null
  if (recording.engine === 'reforge' && !firstAuntBeat)
    issue('unproved-inn-aunt-first-visible-wait', entrance[0]?.row, { id: 'e56-arrive' })
  motionRhythm(entrance, 'e56-arrive', issue, firstAuntBeat)
  motionRhythm(auntBack, 'e56-return', issue)
  const lastAuntStep = auntBack.at(-1)?.row
  const nextCaption =
    lastAuntStep &&
    rows.find(
      (row) =>
        row.lit && row.id >= lastAuntStep.id && row.atMs <= result.confirmedAtMs && hasInk(row),
    )
  const quietAfterReturn = nextCaption && nextCaption.atMs - lastAuntStep.atMs
  if (!nextCaption || quietAfterReturn < 850 || quietAfterReturn > 950)
    issue('wrong-after-cloud-palm-reflection-pause', nextCaption, { ip: 2807, quietAfterReturn })
  for (const [i, step] of stunt.entries()) {
    if (i < 2) continue
    const previous = stunt[i - 1]
    if (!equal(step.step, thrown[i]) || !equal(previous.step, thrown[i - 1])) continue
    const elapsed = step.row.atMs - previous.row.atMs
    const target = i === 6 ? 300 : 100
    if (Math.abs(elapsed - target) > 30 || hasInk(step.row))
      issue('wrong-throw-step-or-clearance-time', step.row, {
        id: 'e58',
        index: i,
        elapsed,
        target,
      })
  }
  const sound = recording.events.filter(
    ({ kind, atMs }) =>
      kind === 'sfx-start' && atMs >= villain.confirmedAtMs && atMs < scold.confirmedAtMs,
  )
  if (
    !equal(
      sound.map(({ asset }) => asset),
      [92, 90, 93],
    ) ||
    sound.some(
      ({ context, atMs }, i) =>
        context !== 'running' || (i > 0 && Math.abs(atMs - sound[i - 1].atMs - 500) > 45),
    )
  )
    issue('wrong-audible-cloud-palm-cadence', stunt[0]?.row, { sound })
  const nativeWalk =
    recording.engine === 'reforge'
      ? { causes: story.causes, inputs: story.inputs, owner: calls.aftermath }
      : undefined
  const partyWalks = inspectInnAmbushPartyWalks(rows, pages, issue, nativeWalk)
  return {
    motion,
    windup,
    firstAuntBeat,
    sound,
    quietAfterReturn,
    partyWalks,
    turnCues: inspectHandedOffPose(rows, pages, issue),
  }
}
