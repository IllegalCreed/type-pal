import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { ordinal, properPartyAnchor, sourceTrack, witness } from './palace-farewell-frames.mjs'
import {
  actorPose,
  foot as point,
  sprite as priorActor,
  caption as slotHasInk,
} from './story-world-frames.mjs'
export const leaf = (event) => event.occurrence?.command?.command
export function confirmedCue(event, cue) {
  const owner = event.beforeSlots?.find(({ active }) => active)
  return (
    event.phase === 'dialogue' &&
    event.source === 'advance' &&
    leaf(event)?.kind === 'dialog' &&
    leaf(event).cue?.rows?.[0]?.text === cue &&
    equal(owner?.pageTextIds, [cue]) &&
    event.afterSlots?.length === event.beforeSlots.length &&
    event.afterSlots.every(
      ({ active, presentationId }, index) =>
        !active && presentationId === event.beforeSlots[index].presentationId,
    )
  )
}

const nativeWorldRender = (trace, row) =>
  trace.worldRenders.findLast(
    (render) => render.scene === row.world.scene && render.atMs <= row.atMs,
  )

export function motionCadence(steps, trace, engine, id, code, maxJitter, issue) {
  const painted = steps.map(({ row }) => (engine === 'game' ? nativeWorldRender(trace, row) : null))
  return steps.map(({ row }, index) => {
    const render = painted[index]
    const previous = painted[index - 1]
    const ms = index ? row.atMs - steps[index - 1].row.atMs : null
    if (
      engine === 'game' &&
      (!render ||
        !Number.isInteger(render.tick) ||
        (index &&
          (!previous ||
            render.sceneVisit !== previous.sceneVisit ||
            render.tick !== previous.tick + 1)))
    )
      issue(code, row, {
        id,
        index,
        actualMs: ms,
        tick: render?.tick,
        previousTick: previous?.tick,
      })
    if (engine === 'reforge' && index && Math.abs(ms - 100) > maxJitter(index))
      issue(code, row, { id, index, expectedMs: 100, actualMs: ms })
    return { ...(render && { nativeTick: render.tick, renderId: render.renderId }), stepMs: ms }
  })
}

export function inspectAftermathApproach(rows, pages, commands, trace, engine, cause, cues, issue) {
  const page = pages.find(({ ids }) => ids[0] === 'dlg.1843')
  if (!page) return { shots: [], poses: new Map() }
  const original = Array.from({ length: 8 }, (_, step) => commands[4956 + step * 2])
  assert(
    original.every(({ opcode, operands }) => opcode === 0x6e && equal(operands, [8, 65532, 0])),
  )
  const origin = point([111, 64])
  const points = original.map((_, index) => [
    origin[0] + (index + 1) * 8,
    origin[1] - (index + 1) * 4,
  ])
  const first = rows.find(
    (row) =>
      row.atMs < page.atMs &&
      row.lit &&
      row.world.scene === 's020' &&
      equal(priorActor(row, 'party')?.position, points[0]),
  )
  const stand = rows.filter(
    (row) =>
      row.id < first?.id &&
      row.lit &&
      row.world.scene === 's020' &&
      equal(priorActor(row, 'party')?.position, origin),
  )
  const prior = stand.at(-1)
  // Repeated draws of the still-open page belong to the final stride's painted cycle.
  const next = rows.find(
    (row) =>
      row.id > page.frame && row.lit && !equal(priorActor(row, 'party')?.position, points.at(-1)),
  )
  const following = rows.filter((row) => row.lit && row.id > page.frame && row.id < next?.id)
  const bridge = following.filter((row) => !equal(row.slots, page.view.slots))
  const confirmation =
    bridge.length &&
    trace.causes.find((row) => row.atMs >= page.atMs && confirmedCue(row, 'dlg.1843'))
  const afterConfirm =
    confirmation &&
    trace.causes
      .filter(
        (row) =>
          row.runId === confirmation.runId &&
          row.phase === 'command' &&
          row.order > confirmation.order &&
          leaf(row),
      )
      .slice(0, 2)
  const validBridge =
    !bridge.length ||
    (bridge.length === 1 &&
      bridge[0].id + 1 === next?.id &&
      !bridge[0].slots.some(slotHasInk) &&
      !bridge[0].marks.length &&
      afterConfirm &&
      leaf(afterConfirm[0] ?? {})?.kind === 'clearDialog' &&
      equal(leaf(afterConfirm[1] ?? {}), { kind: 'nudgeParty', dx: 8, dy: -4 }) &&
      confirmation.atMs <= bridge[0].atMs &&
      afterConfirm[1].atMs <= next.atMs)
  if (!validBridge)
    issue('unbound-dialogue-to-stride-composition', bridge[0], {
      id: 'dlg.1843',
      frames: bridge.map(({ id }) => id),
    })
  const last = next && validBridge ? next.id - 1 : page.frame
  const interval = rows.filter((row) => row.id >= first?.id && row.id <= last && row.lit)
  const steps = sourceTrack(interval, 'party').filter(
    ({ pose }, index, track) => pose && !equal(pose.position, track[index - 1]?.pose?.position),
  )
  const followerBefore = priorActor(prior, 'party-member-1')
  const premature = stand.find(
    (row) =>
      priorActor(row, 'party')?.asset !== 3 || priorActor(row, 'party-member-1')?.asset !== 2,
  )
  if (premature)
    issue('aftermath-party-order-visible-before-first-step', premature, {
      id: 'e352',
      actual: witness(premature),
    })
  const caller = cause.find(({ id }) => id === 'aftermath')
  const music = cues.audio.find(({ kind, asset }) => kind === 'music' && asset === 33)
  const nudge = trace.causes.find(
    (row) =>
      row.runId === caller.runId &&
      row.phase === 'command' &&
      (engine === 'game'
        ? row.ip === 4956 && equal(row.command, commands[4956])
        : equal(leaf(row), { kind: 'nudgeParty', dx: 8, dy: -4 })),
  )
  const firstMusic = rows.find((row) => row.lit && ordinal(row.effects.music) === 33)
  if (
    !first ||
    !firstMusic ||
    !(
      caller.order <= music?.order &&
      music.order < nudge?.order &&
      music.atMs <= firstMusic.atMs &&
      nudge.atMs <= first.atMs
    ) ||
    !(firstMusic === first || stand.includes(firstMusic)) ||
    ordinal(first.effects.music) !== 33
  )
    issue('aftermath-music-starts-outside-native-contact', firstMusic, {
      id: 'e352',
      callerOrder: caller.order,
      cueOrder: music?.order,
      firstNudgeOrder: nudge?.order,
      standing: witness(prior),
      firstMusic: witness(firstMusic),
      moved: witness(first),
    })
  const firstFollower = followerBefore && [
    followerBefore.position[0] + 16,
    followerBefore.position[1] - 8,
  ]
  const gait = [6, 7, 6, 8]
  const phase = gait.findIndex((_, offset) =>
    steps.every(({ pose }, index) => pose.frame === gait[(index + offset) % gait.length]),
  )
  const timing = motionCadence(
    steps,
    trace,
    engine,
    'e352',
    'wrong-aftermath-approach-step-cadence',
    () => 48,
    issue,
  )
  const shots = steps.map(({ row, pose }, index) => ({
    index,
    frame: row.id,
    atMs: row.atMs,
    leader: pose,
    follower: priorActor(row, 'party-member-1'),
    ...timing[index],
  }))
  const poses = new Map()
  const boundary = {
    standing: witness(prior),
    moved: witness(first),
    cleared: bridge.map(witness),
    firstMusic: witness(firstMusic),
    callerOrder: caller.order,
    cueOrder: music?.order,
    firstNudgeOrder: nudge?.order,
  }
  if (
    !prior ||
    !equal(
      steps.map(({ pose }) => pose.position),
      points,
    ) ||
    phase < 0
  ) {
    issue('wrong-aftermath-approach-painted-cycle', first, { id: 'e352', shots, expected: points })
    return { shots, poses, boundary }
  }
  let complete = true
  for (const row of interval) {
    const leader = priorActor(row, 'party'),
      follower = priorActor(row, 'party-member-1')
    const index = points.findIndex((position) => equal(position, leader?.position))
    const [x, y] = leader?.position ?? []
    const foot = index === 0 ? firstFollower : [x - 32, y + 16]
    if (
      index < 0 ||
      !follower ||
      leader.asset !== 2 ||
      follower.asset !== 3 ||
      leader.facing !== 'up' ||
      follower.facing !== 'up' ||
      leader.frame !== gait[(index + phase) % gait.length] ||
      follower.frame !== leader.frame ||
      !equal(follower.position, foot) ||
      !properPartyAnchor(leader) ||
      !properPartyAnchor(follower)
    ) {
      complete = false
      issue('wrong-aftermath-approach-painted-party', row, {
        id: 'e352',
        index,
        actual: witness(row),
      })
      continue
    }
    poses.set(
      row.id,
      new Map([
        [leader.id, { ...actorPose(leader), frame: gait[index % gait.length], rect: null }],
        [
          follower.id,
          {
            ...actorPose(follower),
            frame: gait[index % gait.length],
            rect: null,
          },
        ],
      ]),
    )
  }
  return { shots, poses: complete ? poses : new Map(), boundary }
}

export function inspectAftermathLook(rows, pages, commands, trace, engine, poses, issue) {
  const speech = pages.find(({ ids }) => ids[0] === 'dlg.1843')
  const narration = pages.find(({ ids }) => ids[0] === 'dlg.1844')
  if (!speech || !narration) return []
  const span = rows.filter((row) => row.lit && row.id > speech.frame && row.id < narration.frame)
  const origin = [816, 1368]
  const sourceSteps = [4975, 4977, 4979, 4981, 4989, 4991, 4993, 4995, 4997, 4999]
  let foot = origin
  const expected = sourceSteps.map((ip) => {
    const { opcode, operands } = commands[ip]
    assert.equal(opcode, 0x6e)
    const signed = (value) => (value < 0x8000 ? value : value - 0x10000)
    foot = [foot[0] + signed(operands[0]), foot[1] + signed(operands[1])]
    return foot
  })
  const path = sourceTrack(span, 'party')
  const steps = path.filter(
    ({ pose }, index) =>
      pose &&
      !equal(pose.position, origin) &&
      !equal(pose.position, path[index - 1]?.pose?.position),
  )
  if (
    !equal(
      steps.map(({ pose }) => pose.position),
      expected,
    )
  ) {
    issue('wrong-aftermath-look-footsteps', steps[0]?.row, {
      id: 'e352',
      expected,
      actual: steps.map(({ pose }) => pose.position),
    })
    return []
  }
  const at = (step) => priorActor(step.row, 'party-member-1')
  const stale = span.find(
    (row) =>
      row.id >= steps[0].row.id &&
      row.id <= steps.at(-1).row.id &&
      (row.slots.some(slotHasInk) || row.marks.length),
  )
  if (stale)
    issue('stale-dialogue-during-aftermath-look', stale, { id: 'e352', slots: stale.slots })
  const turn = path.filter(({ row }) => row.id > steps[3].row.id && row.id < steps[4].row.id)
  const turnFrames = [
    ['right', 9],
    ['up', 6],
    ['left', 3],
  ]
  if (
    !equal(
      turn.map(({ pose }) => [pose?.facing, pose?.frame]),
      turnFrames,
    ) ||
    turn.some(
      (step) =>
        !equal(at(step)?.position, [816, 1368]) || at(step).frame !== 6 || at(step).facing !== 'up',
    )
  )
    issue('missing-aftermath-look-turn', turn[0]?.row, {
      id: 'e352',
      expected: turnFrames,
      actual: turn.map(({ row }) => witness(row)),
    })
  if (turn.length === 3) {
    const transitions = [steps[3], ...turn, steps[4]]
    for (const [index, ip] of [4982, 4984, 4986, 4988].entries()) {
      const { opcode, operands } = commands[ip]
      assert.equal(opcode, 0x09)
      const before = transitions[index].row,
        after = transitions[index + 1].row
      const ticks = operands[0] || 1
      const elapsed = after.atMs - before.atMs
      const a = engine === 'game' ? nativeWorldRender(trace, before) : null
      const b = engine === 'game' ? nativeWorldRender(trace, after) : null
      if (
        engine === 'game'
          ? !a || !b || b.tick - a.tick !== ticks
          : Math.abs(elapsed - 100 * ticks) > 48
      )
        issue('wrong-aftermath-look-turn-hold', after, {
          id: `e352/${ip}`,
          ticks,
          actualMs: elapsed,
          observedTicks: a && b ? b.tick - a.tick : null,
        })
    }
  }
  const branches = [
    { id: 'forward', steps: steps.slice(0, 4), cycle: [6, 7, 6, 8], facing: 'up' },
    { id: 'retreat', steps: steps.slice(4), cycle: [3, 4, 3, 5], facing: 'left' },
  ]
  for (const branch of branches) {
    const { steps, cycle, facing, id } = branch
    const phase = cycle.findIndex((_, offset) =>
      steps.every(({ pose }, index) => pose.frame === cycle[(index + offset) % 4]),
    )
    motionCadence(
      steps,
      trace,
      engine,
      `e352/${id}`,
      'wrong-aftermath-look-step-cadence',
      () => 48,
      issue,
    )
    for (const [index, step] of steps.entries()) {
      const { row, pose } = step,
        follower = at(step)
      const [x, y] = pose.position
      const setback = id === 'retreat' && index < 2
      const offset = id === 'forward' ? -32 : index ? 32 : -16
      if (
        phase < 0 ||
        !follower ||
        pose.asset !== 2 ||
        follower.asset !== 3 ||
        pose.facing !== facing ||
        follower.facing !== (setback ? 'up' : facing) ||
        follower.frame !== pose.frame + (setback ? 3 : 0) ||
        !equal(follower.position, [x + offset, y + 16]) ||
        !properPartyAnchor(pose) ||
        !properPartyAnchor(follower)
      ) {
        issue('wrong-aftermath-look-painted-party', row, {
          id: `e352/${id}`,
          index,
          actual: witness(row),
        })
        continue
      }
      const projected = new Map([
        [pose.id, { ...pose, frame: cycle[index % 4], rect: null }],
        [
          follower.id,
          { ...actorPose(follower), frame: cycle[index % 4] + (setback ? 3 : 0), rect: null },
        ],
      ])
      for (const out of span) {
        if (out.id < row.id) continue
        const leader = priorActor(out, pose.id),
          following = priorActor(out, follower.id)
        if (
          !leader ||
          !following ||
          !equal(actorPose(leader), pose) ||
          !equal(actorPose(following), actorPose(follower))
        )
          break
        poses.set(out.id, projected)
      }
    }
  }
  return [...steps, ...turn]
    .sort((a, b) => a.row.id - b.row.id)
    .map(({ row, pose }) => ({ frame: row.id, atMs: row.atMs, pose }))
}

export function aftermathLookPose(rows, pages, commands, engine, poses) {
  const narrated = pages.find(({ ids }) => ids[0] === 'dlg.1844')
  const response = pages.find(({ ids }) => ids[0] === 'dlg.1847')
  if (!narrated || !response) return
  assert.deepEqual([commands[5008].opcode, commands[5008].operands], [0x15, [2, 0, 1]])
  // The original formation draws forced resource frames independently of the old trail headings.
  const rawHeadings = engine === 'game' ? ['up', 'left'] : ['left', 'up']
  const exit = rows.find((row) => row.lit && row.id > response.frame && priorActor(row, 'e342'))
  for (const row of rows.filter(
    (row) => row.lit && row.id > narrated.frame && row.id <= (exit ? exit.id - 1 : response.frame),
  )) {
    const leader = priorActor(row, 'party'),
      follower = priorActor(row, 'party-member-1')
    if (
      !leader ||
      !follower ||
      !equal(
        [
          leader.position,
          leader.asset,
          leader.frame,
          follower.position,
          follower.asset,
          follower.frame,
          leader.facing,
          follower.facing,
        ],
        [[800, 1328], 2, 3, [832, 1344], 3, 6, ...rawHeadings],
      )
    )
      continue
    poses.set(
      row.id,
      new Map([
        [leader.id, { ...actorPose(leader), facing: 'left' }],
        [follower.id, { ...actorPose(follower), facing: 'up' }],
      ]),
    )
  }
}
