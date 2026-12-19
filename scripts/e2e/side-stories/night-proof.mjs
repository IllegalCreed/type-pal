import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { compareSceneHandoff } from '../scene-handoff.mjs'

export function inspectMarketClosure(record, trace) {
  const { rendered, report } = record
  const phaseId = 'market-closed-at-night'
  const phase = report.phases.find(({ id }) => id === phaseId)
  const page = report.pages.find(({ id }) => id === phaseId)
  assert(phase && page, 'missing native market closure')
  const released = trace.events.find(
    ({ kind, scene, atMs, state }) =>
      kind === 'control' &&
      scene === 's004' &&
      state === true &&
      atMs >= page.atMs &&
      atMs <= phase.endedAt,
  )
  const findings = []
  const poses = []
  for (const frame of rendered.frames) {
    if (frame.atMs < page.atMs || frame.atMs > phase.endedAt || !frame.painted) continue
    const world = rendered.worlds[frame.world]
    const party = world.cast.find(({ id }) => id === 'party')
    if (world.scene !== 's004' || !party)
      findings.push({ issue: 'market-closure-lost-world', frame: frame.id, scene: world.scene })
    if (!party || party.facing === 'up') continue
    if (rendered.dialogues[frame.dialogue].length || rendered.ink[frame.ink].length)
      findings.push({ issue: 'market-closure-dialogue-over-motion', frame: frame.id })
    if (released && frame.atMs >= released.atMs) continue
    const pose = [party.position, party.facing, party.frame]
    if (!equal(pose, poses.at(-1)?.pose)) poses.push({ frame: frame.id, atMs: frame.atMs, pose })
  }
  const expected = [
    [[1760, 1344], 'right', 9],
    ...[0, 0, 1, 0, 2].map((frame, step) => [[1760 - 8 * step, 1344 + 4 * step], 'down', frame]),
  ]
  if (
    !equal(
      poses.map(({ pose }) => pose),
      expected,
    )
  )
    findings.push({ issue: 'market-closure-poses', expected, poses })
  const oneTick = (ms) => ms >= 75 && ms <= 135
  for (let index = 1; index < poses.length; index++) {
    const elapsedMs = poses[index].atMs - poses[index - 1].atMs
    if (!oneTick(elapsedMs))
      findings.push({ issue: 'market-closure-world-tick', pose: poses[index], elapsedMs })
  }
  const finalStepSource = record.engine === 'game' ? 'commit:applyRawOpcode' : 'commit:nudgeParty'
  const finalStep = trace.events.find(
    ({ kind, id, scene, atMs, source, state }) =>
      kind === 'actor' &&
      id === 'party' &&
      scene === 's004' &&
      source === finalStepSource &&
      atMs >= page.atMs &&
      atMs <= released?.atMs &&
      equal(continuousGrid(state.position, record.engine), [139, 31]),
  )
  const controlledPaint = rendered.frames.find(
    ({ painted, atMs, world }) =>
      painted && atMs >= released?.atMs && rendered.worlds[world]?.scene === 's004',
  )
  // Compare the native commits on the world clock and the visible hold on the paint clock.
  const last = poses.at(-1)
  const nativeHoldMs = released?.atMs - finalStep?.atMs
  const finalHoldMs = controlledPaint?.atMs - last?.atMs
  if (!oneTick(finalHoldMs) || !oneTick(nativeHoldMs))
    findings.push({
      issue: 'market-closure-final-world-tick',
      finalStepOrder: finalStep?.order,
      controlOrder: released?.order,
      controlledFrame: controlledPaint?.id,
      nativeHoldMs,
      finalHoldMs,
    })
  return {
    poses,
    control: released,
    finalStep,
    controlledFrame: controlledPaint?.id,
    nativeHoldMs,
    finalHoldMs,
    findings,
  }
}

export function inspectDingHousePatrol(record, trace) {
  const { engine, rendered, report } = record
  const meetings =
    report.actorMeetings?.filter(
      ({ phase, scene, id }) => phase === 'reach-ding-xianglan' && scene === 's008' && id === 177,
    ) ?? []
  const phase = report.phases.find(({ id }) => id === 'xianglan-asks-for-a-doctor')
  const [start, turn, finish] = meetings
  const standing = [[1168, 312], 'right', 9]
  const findings = []
  if (
    meetings.length !== 3 ||
    !equal(
      meetings.map(({ position, facing }) => [position, facing]),
      [
        [[56, -17], 'right'],
        [[56, -16], 'down'],
        [[56, -17], 'right'],
      ],
    ) ||
    !(start.atMs < turn.atMs && turn.atMs < finish.atMs && finish.atMs <= phase?.startedAt)
  ) {
    return { meetings, findings: [{ issue: 'missing-ding-house-patrol-window' }] }
  }

  // Original L_2041–L_2051, with the actual 0/1/0/2 sprite walk cycle.
  const expected = [
    ...[1, 0, 2, 0].map((frame, index) => [[1164 - 4 * index, 314 + 2 * index], 'down', frame]),
    ...[7, 6, 8, 6].map((frame, index) => [[1156 + 4 * index, 318 - 2 * index], 'up', frame]),
    standing,
  ]
  const paints = []
  for (const frame of rendered.frames) {
    if (!frame.painted || frame.atMs < start.atMs || frame.atMs > finish.atMs + 55) continue
    const world = rendered.worlds[frame.world]
    const actor = world?.scene === 's008' && world.cast.find(({ id }) => id === 'e177')
    if (!actor) {
      findings.push({ issue: 'ding-house-patrol-actor-not-painted', frame: frame.id })
      continue
    }
    const pose = [actor.position, actor.facing, actor.frame]
    if ((!paints.length && equal(pose, standing)) || equal(pose, paints.at(-1)?.pose)) continue
    paints.push({ frame: frame.id, atMs: frame.atMs, pose })
    if (equal(pose, standing)) break
  }
  if (
    !equal(
      paints.map(({ pose }) => pose),
      expected,
    )
  ) {
    findings.push({ issue: 'ding-house-patrol-paint-poses', expected, paints })
  }

  const commits = []
  for (const [[x, y], facing] of expected) {
    const position = [(x / 16 + y / 8) / 2, (y / 8 - x / 16) / 2]
    const event = trace.events.find(
      (event) =>
        event.kind === 'actor' &&
        event.scene === 's008' &&
        event.id === 'e177' &&
        event.source.startsWith('commit:') &&
        event.atMs >= start.atMs &&
        event.atMs <= finish.atMs &&
        event.order > (commits.at(-1)?.order ?? -1) &&
        event.state?.visible &&
        event.state.facing === facing &&
        equal(continuousGrid(event.state.position, engine), position),
    )
    if (!event) {
      findings.push({ issue: 'ding-house-patrol-missing-commit', position, facing })
      break
    }
    commits.push({ order: event.order, atMs: event.atMs, position, facing })
  }
  for (const [clock, entries] of [
    ['native', commits],
    ['paint', paints],
  ]) {
    for (const [index, ticks] of [1, 1, 1, 5, 1, 1, 1, 4].entries()) {
      const elapsedMs = entries[index + 1]?.atMs - entries[index]?.atMs
      if (!(Math.abs(elapsedMs - ticks * 100) <= 35)) {
        findings.push({ issue: 'ding-house-patrol-timing', clock, index, ticks, elapsedMs })
      }
    }
  }
  return { meetings, commits, paints, findings }
}

export function inspectPharmacyKnocks(report, trace) {
  const phase = report.phases.find(({ id }) => id === 'knock-for-doctor-hong')
  assert(phase, 'missing night pharmacy scene')
  const knocks = trace.causes.flatMap((event) => {
    if (
      event.phase !== 'command' ||
      event.scene !== 's004' ||
      event.atMs < phase.startedAt ||
      event.atMs > phase.endedAt
    )
      return []
    const command = event.command ?? event.occurrence?.command?.command
    const heard =
      report.engine === 'game'
        ? command?.opcode === 0x47 && command.operands[0] === 93
        : command?.kind === 'playSound' && command.asset === 'sound.pal.093'
    return heard ? [{ atMs: event.atMs, order: event.order }] : []
  })
  const firstBeats = knocks.slice(1, 3).map(({ atMs }, index) => atMs - knocks[index].atMs)
  // Source L_2076 and L_2078 each wait three 100 ms world ticks.
  const findings =
    knocks.length === 6 && firstBeats.every((duration) => Math.abs(duration - 300) <= 70)
      ? []
      : [{ issue: 'wrong-pharmacy-knocking-cadence', knocks, firstBeats }]
  return { knocks, firstBeats, findings }
}

export function inspectDingHouseFade(rendered, trace) {
  const { engine } = rendered
  const commands = trace.causes.filter(({ scene, phase, ip, occurrence }) => {
    if (scene !== 's008' || phase !== 'command') return false
    if (engine === 'game') return ip === 2134
    const command = occurrence?.command?.command
    return (
      command?.kind === 'fade' && command.dir === 'out' && equal(occurrence.path, ['initial', 8])
    )
  })
  const submitted = rendered.frames.map((frame) => {
    const world = rendered.worlds[frame.world]
    const leader = world?.cast.find(({ id }) => id === 'party')
    return {
      id: frame.id,
      captureFrame: frame.id,
      atMs: frame.atMs,
      held: frame.effects.held,
      effect: engine === 'game' ? frame.effects.paletteFade : frame.effects.paletteFade > 0,
      world: world && {
        scene: world.scene,
        map: world.map,
        camera: world.camera,
        position: leader?.position,
        facing: leader?.facing,
        frame: leader?.frame,
        physician: world.cast.some(({ id }) => id === 'e178'),
      },
      dialogue: rendered.dialogues[frame.dialogue]?.flatMap(({ lines }) => lines) ?? [],
      luma: rendered.pixels[frame.pixels],
    }
  })
  const proof = compareSceneHandoff(submitted, {
    source: 's008',
    sourceCue: '你们可以放心',
    targetCue: '李家哥哥．．我．．我们',
    target: {
      scene: 's008',
      map: 'map-011',
      camera: [1024, 224],
      position: [1184, 336],
      facing: 'down',
      frame: 0,
      physician: false,
    },
    fadeBands: { background: [18, 37], dialogue: [5, 16] },
  })
  const confirmed = commands.filter(
    ({ atMs }) => atMs >= proof.source.atMs - 35 && atMs < proof.firstTargetDialogue.atMs,
  )
  assert(
    confirmed.length > 0 && new Set(confirmed.map(({ runId }) => runId)).size === 1,
    'missing the confirmed physician departure fade run',
  )
  if (engine === 'reforge') assert.equal(confirmed.length, 1)
  const command = confirmed.at(-1)
  return { command, proof }
}
