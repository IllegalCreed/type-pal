import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { actorFoot } from './temple-return-cast-compare.mjs'

/** SDL 0x09 resets a local 100 ms deadline, then updates both autos and presents each resulting pair. */
export function verifyEnvoyWaitFrames(presentation, trace, anchor, endAtMs, movementBeats) {
  const start = [
    ['e171', 1456, 920, 'left', 3],
    ['e172', 1492, 938, 'down', 0],
  ]
  const variants = [0, 1].map((leading) => {
    const sequence = [start]
    for (let beat = 0; beat < 4; beat++) {
      const next = sequence.at(-1).map((pose) => [...pose])
      const who = (leading + beat) % 2
      next[who][1] += 4
      next[who][2] += 2
      next[who][3] = 'right'
      next[who][4] = beat < 2 ? 10 : 9
      sequence.push(next)
    }
    return sequence
  })
  const passes = trace.worldRenders
  let pass = 0,
    beat = 0,
    due = anchor.clock.now + 100,
    possible = variants
  const draws = []
  let issue
  for (const f of presentation.frames) {
    if (f.atMs < anchor.atMs || !f.painted) continue
    if (f.atMs > endAtMs || beat === 4) break
    const world = presentation.worlds[f.world]
    if (world?.scene !== 's007') continue
    while (pass + 1 < passes.length && passes[pass + 1].atMs <= f.atMs) pass++
    const native = passes[pass]
    assert.equal(native.scene, world.scene)
    const clock = native.causalFrame.now
    const pair = start.map(([id]) => {
      const actor = world.cast.find((p) => p.id === id)
      return actor ? [id, ...actor.position, actor.facing, actor.frame] : [id]
    })
    const next = possible.filter((v) => equal(pair, v[beat + 1]))
    const motion = movementBeats?.[beat]
    const firstDue = clock >= due - 0.25
    const eligible = motion
      ? native.order > motion.order && native.tick === motion.tick && (beat > 0 || firstDue)
      : firstDue
    const late = motion ? native.order > motion.order : clock > due + 0.25
    // Native RAF timestamps are rounded to a tenth of a millisecond. A frame on
    // that boundary may fall on either side; the next eligible presentation may not retain it.
    const evidence = { beat: beat + 1, due, clock, frame: f.id, renderedAtMs: f.atMs, pair }
    if (next.length && eligible) {
      draws.push(evidence)
      possible = next
      due = clock + 100
      beat++
    } else if (!possible.some((v) => equal(pair, v[beat])) || late) {
      issue = { ...evidence, expectedNext: possible.map((v) => v[beat + 1]) }
      break
    }
  }
  return { draws, issue: issue ?? (beat < 4 ? { missingBeat: beat + 1, due } : null) }
}

/** Bind the first submitted frame after the movement, even if the frame is wrong. */
export function verifyEnvoyExitLanding(presentation, player, hides) {
  const { engine, frames, worlds, pixels, dialogues } = presentation
  const frame = frames.find((row) => row.painted && row.atMs >= player.atMs)
  const world = frame && worlds[frame.world]
  const cast = world?.cast.map(({ id, position, facing, frame, asset }) => ({
    id,
    position,
    facing,
    frame,
    asset: typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset,
  }))
  const party = cast?.find(({ id }) => id === 'party')
  const actors = ['e171', 'e172'].map((id) => cast?.find((actor) => actor.id === id) ?? null)
  const isBlack = (row) => Buffer.from(pixels[row.pixels], 'base64').every((value) => value === 0)
  const blackout = frame && frames.find((row) => row.atMs >= frame.atMs && isBlack(row))
  const landing = { frame: frame?.id, camera: world?.camera, actors, blackout: blackout?.id }
  const findings = []
  if (
    world?.scene !== 's007' ||
    !equal(world.camera, [1296, 840]) ||
    !equal(party?.position, actorFoot(engine, player.state.position)) ||
    party.facing !== 'right' ||
    party.asset !== 2 ||
    isBlack(frame) ||
    frame.effects.held ||
    frame.effects.blackHold ||
    frame.effects.battle ||
    (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0) ||
    (dialogues[frame.dialogue]?.length ?? 0) !== 0
  )
    findings.push({ issue: 'wrong-first-source-envoy-landing', ...landing, party })
  for (const [index, id] of ['e171', 'e172'].entries()) {
    const actor = actors[index]
    if (actor?.facing !== 'right' || actor.asset !== [423, 443][index])
      findings.push({ issue: 'envoy-missing-or-wrong-on-first-source-landing', id, actor })
  }
  const [firstHide, secondHide] = hides
  if (
    !frame ||
    !blackout ||
    !(
      frame.atMs < firstHide.atMs &&
      firstHide.order < secondHide.order &&
      secondHide.atMs < blackout.atMs
    )
  )
    findings.push({ issue: 'envoy-source-landing-hide-blackout-order', ...landing, hides })
  return { ...landing, findings }
}

/** L_3967 keeps ticking both departing L_3969 patrols during the last four-beat foreground wait. */
export function verifyEnvoyDepartures(presentation, trace, report, exit, views) {
  const game = report.engine === 'game'
  const confirmed = trace.inputs.find(
    (r) => r.type === 'keydown' && r.key === 'Enter' && r.atMs >= report.pages[6].atMs,
  )
  assert(confirmed && confirmed.atMs < exit.atMs)
  const changed = trace.events.filter(
    (r) =>
      r.kind === 'actor' &&
      r.scene === 's007' &&
      r.order > confirmed.order &&
      r.order < exit.transferOrder &&
      r.before?.position &&
      !equal(r.before.position, r.state.position),
  )
  const playerSteps = changed.filter(
    (r) =>
      r.id === 'party' && r.source === (game ? 'commit:tickSceneInput' : 'commit:player.input'),
  )
  assert.equal(playerSteps.length, 6)
  const firstPlayer = playerSteps[0].atMs - confirmed.atMs
  const lastPlayer = playerSteps.at(-1).atMs - confirmed.atMs
  const causes = trace.causes.filter(
    (c) => c.scene === 's007' && c.order > confirmed.order && c.order < exit.order,
  )
  const command = (c) => c.occurrence?.command?.command
  const clearance =
    !game &&
    causes.find(
      (c) =>
        c.phase === 'command' &&
        c.occurrence?.timing === 'interactive' &&
        c.occurrence.self?.entity === 'e171' &&
        command(c)?.kind === 'clearDialog',
    )
  const anchor = game
    ? causes.find((c) => c.phase === 'command' && c.actor === 171 && c.ip === 3967)
    : causes.find(
        (c) => c.phase === 'command' && c.runId === clearance?.runId && command(c)?.kind === 'wait',
      )
  assert(anchor, 'last reply must enter the original four-frame foreground wait')
  const foreground = causes.filter((c) => c.runId === anchor.runId)
  const finished = game
    ? foreground.find((c) => c.phase === 'command' && c.ip === 3968)
    : foreground.find((c) => c.phase === 'run-ended')
  assert(finished)
  const right = trace.inputs.find(
    (r) => r.type === 'keydown' && r.key === 'ArrowRight' && r.order > confirmed.order,
  )
  if (
    !right ||
    right.order >= finished.order ||
    !playerSteps.every((step, index) => step.tick === finished.tick + index + 1)
  )
    views.findings.push({
      issue: 'envoy-exit-input-did-not-start-on-first-free-world-beat',
      heldFrom: right?.order,
      handoff: { order: finished.order, tick: finished.tick },
      playerSteps: playerSteps.map(({ order, tick }) => ({ order, tick })),
    })
  const waits = game
    ? []
    : foreground.filter((c) => c.phase === 'command' && command(c)?.kind === 'wait')
  const elapsedWaits = waits.map((start) => {
    const occurrence = foreground.filter((c) => c.occurrence?.id === start.occurrence.id)
    const begin = occurrence.find((c) => c.phase === 'wait-start')
    const end = occurrence.find((c) => c.phase === 'wait-end')
    return {
      requested: command(start).ms,
      elapsed: begin && end ? end.clock.now - begin.clock.now : null,
    }
  })
  if (
    game
      ? !equal(anchor.command.operands, [4, 0, 0]) || finished.tick - anchor.tick !== 4
      : !equal(
          elapsedWaits.map((w) => w.requested),
          [100],
        ) || elapsedWaits.some((w) => w.elapsed === null || w.elapsed + 0.25 < w.requested)
  )
    views.findings.push({
      issue: 'wrong-four-beat-departure-wait',
      start: anchor.order,
      end: finished.order,
    })
  const actors = {}
  const hidesBeforeTransfer = []
  for (const [id, start] of [
    ['e171', [1456, 920]],
    ['e172', [1492, 938]],
  ]) {
    const hides = trace.events.filter(
      (r) =>
        r.scene === 's007' &&
        r.id === id &&
        r.kind === 'actor' &&
        r.before?.visible &&
        !r.state.visible,
    )
    assert.equal(hides.length, 1)
    const hide = hides[0]
    hidesBeforeTransfer.push({ order: hide.order, atMs: hide.atMs })
    const steps = changed
      .filter((r) => r.id === id && r.order < hide.order)
      .map((r) => ({
        order: r.order,
        tick: r.tick,
        atMs: r.atMs - confirmed.atMs,
        before: actorFoot(report.engine, r.before.position),
        position: actorFoot(report.engine, r.state.position),
      }))
    const draws = []
    const release = game
      ? null
      : foreground.find(
          (c) =>
            c.phase === 'command' &&
            command(c)?.kind === 'releaseEntity' &&
            command(c).target.entity === id,
        )
    const owners = new Set(
      causes
        .filter(
          (c) =>
            c.phase === 'run-started' && c.author?.channel === 'auto' && c.author?.entity === id,
        )
        .map((c) => c.runId),
    )
    const writers = game
      ? []
      : steps.map((step, i) => {
          const write = causes.findLast((c) => {
            const cmd = command(c)
            return (
              c.phase === 'command' &&
              c.order < step.order &&
              (i < 2 ? c.runId === anchor.runId : owners.has(c.runId)) &&
              (cmd?.kind === 'nudgeEntity' || cmd?.kind === 'moveEntity') &&
              (cmd.target === 'self' ? c.occurrence.self?.entity : cmd.target?.entity) === id
            )
          })
          const end =
            write &&
            causes.find(
              (c) =>
                c.runId === write.runId &&
                c.occurrence?.id === write.occurrence.id &&
                c.phase === 'leaf-completed',
            )
          return write && (!end || step.order < end.order) ? write.order : null
        })
    if (
      !game &&
      (writers.includes(null) ||
        !release ||
        release.order < steps[1]?.order ||
        release.order > steps[2]?.order)
    )
      views.findings.push({
        issue: 'envoy-departure-lacks-foreground-to-auto-handoff',
        id,
        release: release?.order,
        writers,
        steps,
      })
    for (const frame of presentation.frames) {
      if (!frame.painted || frame.atMs <= confirmed.atMs || frame.atMs > hide.atMs) continue
      const world = presentation.worlds[frame.world]
      const actor = world?.scene === 's007' && world.cast.find((p) => p.id === id)
      if (!actor || actor.position[0] <= start[0] || equal(actor.position, draws.at(-1)?.position))
        continue
      draws.push({
        atMs: frame.atMs - confirmed.atMs,
        position: actor.position,
        facing: actor.facing,
        frame: actor.frame,
      })
    }
    if (
      hide.order < exit.order ||
      hide.order > exit.transferOrder ||
      !steps.length ||
      lastPlayer - steps.at(-1).atMs > 240 ||
      !steps.some((step) => step.atMs < firstPlayer) ||
      steps.some(
        (s, i) =>
          !equal(s.before, i ? steps[i - 1].position : start) ||
          !equal(s.position, [start[0] + (i + 1) * 4, start[1] + (i + 1) * 2]) ||
          (i &&
            (s.tick !== steps[i - 1].tick + 2 || Math.abs(s.atMs - steps[i - 1].atMs - 200) > 65)),
      ) ||
      !equal(actorFoot(report.engine, hide.state.position), steps.at(-1)?.position) ||
      draws.length < Math.max(4, steps.length - 1) ||
      draws.some(
        (d, i) =>
          !equal(d.position, steps[i]?.position) ||
          d.facing !== 'right' ||
          d.frame !== [10, 9, 11, 9][i % 4],
      )
    )
      views.findings.push({
        issue: 'wrong-envoy-departure-after-final-confirmation',
        id,
        steps,
        draws,
        hidden: hide.order,
        exit,
      })
    actors[id] = {
      steps,
      draws,
      hiddenOrder: hide.order,
      release: release?.order,
      writers,
    }
  }
  const firstSteps = [actors.e171.steps[0], actors.e172.steps[0]]
    .filter(Boolean)
    .sort((a, b) => a.atMs - b.atMs)
  const firstStep = firstSteps[0],
    secondStep = firstSteps[1]
  const firstAfterWait = firstStep && confirmed.atMs + firstStep.atMs - anchor.atMs
  if (
    !firstStep ||
    firstAfterWait < 78 ||
    firstAfterWait > 220 ||
    (game && firstStep.tick !== anchor.tick + 1) ||
    firstStep.order >= finished.order ||
    secondStep?.order >= finished.order
  )
    views.findings.push({
      issue: 'envoys-did-not-start-on-the-first-full-beat-of-the-wait',
      firstAfterWait,
      wait: anchor.order,
      firstStep,
      secondStep,
      end: finished.order,
    })
  const stagger = (secondStep?.atMs ?? 0) - (firstStep?.atMs ?? 0)
  if (secondStep?.tick !== firstStep?.tick + 1 || Math.abs(stagger - 100) > 55)
    views.findings.push({ issue: 'envoys-did-not-leave-on-alternating-world-ticks', stagger })
  const movementBeats = [...actors.e171.steps.slice(0, 2), ...actors.e172.steps.slice(0, 2)].sort(
    (a, b) => a.order - b.order,
  )
  if (
    !game &&
    (movementBeats.length !== 4 ||
      !movementBeats.every((step, index) => step.tick === finished.tick - 3 + index))
  )
    views.findings.push({
      issue: 'envoy-foreground-strides-missed-world-beats',
      movementBeats,
      handoffTick: finished.tick,
    })
  const localBeats = verifyEnvoyWaitFrames(
    presentation,
    trace,
    anchor,
    exit.atMs,
    game ? undefined : movementBeats,
  )
  if (localBeats.issue)
    views.findings.push({ issue: 'wrong-envoy-poses-on-local-wait-deadline', ...localBeats.issue })
  const { findings: landingFindings, ...landing } = verifyEnvoyExitLanding(
    presentation,
    playerSteps.at(-1),
    hidesBeforeTransfer,
  )
  views.findings.push(...landingFindings)
  return {
    confirmedAtMs: confirmed.atMs,
    wait: {
      startAtMs: anchor.atMs,
      startTick: anchor.tick,
      finishTick: finished.tick,
      elapsedWaits,
      firstAfterWait,
      localBeats,
    },
    firstPlayerMoveMs: firstPlayer,
    lastPlayerMoveMs: lastPlayer,
    actors,
    landing,
    stagger,
  }
}
