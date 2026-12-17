import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyChaseCycle } from './temple-return-chase-compare.mjs'

// The three villagers can pause at chance branches. Their paths, steps and sprites are authored.
const villageWalks = { e91: [36252, 36274], e92: [36275, 36310], e93: [36311, 36364] }
const deltas = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
const point = (engine, pos) =>
  engine === 'game' ? pos : [16 * (pos[0] - pos[1]), 8 * (pos[0] + pos[1]) - 16 * (pos[2] ?? 0)]

/** Reconstruct every camera-clipped draw list from native render spans, including its z-order. */
export function verifyTimedCast(presentation, story) {
  const { engine, worlds, frames } = presentation
  const passes = story.worldRenders.map((r) => ({ ...r, drawList: [] }))
  // Index the finite list of recorded paints. A corrupted end id must
  // never control the size or duration of a replay.
  const indices = new Map(passes.map((pass, index) => [pass.renderId, index]))
  assert.equal(indices.size, passes.length, 'duplicate native render')
  for (const row of story.events) {
    if (row.kind !== 'actor-render' || row.state.drawStatus !== 'drawn') continue
    const s = row.state
    const [x, y, w, h] = s.geometry.worldRect
    const pose = [
      row.id,
      point(engine, s.position),
      s.facing,
      s.frame,
      s.frameResourceId,
      s.geometry.worldRect,
    ]
    const start = indices.get(row.renderId)
    const lastId = row.throughRenderId ?? row.renderId
    const end = indices.get(lastId)
    assert(
      start !== undefined &&
        end !== undefined &&
        start <= end &&
        end - start === lastId - row.renderId,
      'invalid native render span',
    )
    for (let i = start; i <= end; i++) {
      const pass = passes[i]
      assert(
        pass.scene === row.scene && pass.sceneVisit === row.sceneVisit,
        'draw crosses a scene visit',
      )
      const camera = pass.view.camera
      if (x + w > camera.x && y + h > camera.y && x < camera.x + 320 && y < camera.y + 200)
        pass.drawList.push({ order: s.drawOrder, pose })
    }
  }
  for (const p of passes) p.drawList.sort((a, b) => a.order - b.order)
  const findings = new Map()
  let checked = 0,
    paints = 0,
    maxSkewMs = 0,
    previousRenderId = -1,
    cursor = -1
  for (const frame of frames) {
    if (!frame.painted || frame.effects.battle) continue
    const world = worlds[frame.world]
    if (!world) continue
    // Only the last native world pass submitted before this presentation may explain its cast.
    while (cursor + 1 < passes.length && passes[cursor + 1].atMs <= frame.atMs) cursor++
    const pass = passes[cursor]
    const actual = world.cast.map((p) => [
      p.id,
      p.position,
      p.facing,
      p.frame,
      p.frameResourceId,
      p.rect,
    ])
    const expected = pass?.drawList.map((d) => d.pose)
    const skew = frame.atMs - (pass?.atMs ?? -Infinity)
    if (
      pass?.scene !== world.scene ||
      !equal(world.camera, [pass.view.camera.x, pass.view.camera.y]) ||
      !equal(actual, expected) ||
      pass.renderId <= previousRenderId
    ) {
      if (!findings.has(world.scene))
        findings.set(world.scene, {
          issue: 'presented-cast-differs-from-last-native-draw',
          scene: world.scene,
          frame: frame.id,
          atMs: frame.atMs,
          nativeRenderId: pass?.renderId,
          expected,
          actual,
        })
    } else maxSkewMs = Math.max(maxSkewMs, skew)
    if (pass) previousRenderId = pass.renderId
    checked += actual.length
    paints++
  }
  assert(checked > 0 && paints > 0, 'no presented actor was bound to a native draw')
  return { checked, paints, maxSkewMs, findings: [...findings.values()] }
}

function villagePath(source, commands, window) {
  const path = [[source.x, source.y]]
  const poses = new Set()
  let facing = source.direction
  const allow = (frame) => poses.add(JSON.stringify([path.at(-1), facing, frame]))
  const walking = () => {
    for (let i = 0; i < source.nSpriteFrames; i++) allow(facing * source.nSpriteFrames + i)
  }
  walking()
  for (const command of commands.slice(window[0], window[1] + 1)) {
    const step = deltas[command.opcode - 11]
    if (step) {
      const prev = path.at(-1)
      path.push([prev[0] + step[0], prev[1] + step[1]])
      facing = command.opcode - 11
      walking()
    } else if (command.opcode === 0x14) {
      // PAL's absolute gesture faces south. It is legal only where this instruction runs.
      facing = 0
      allow(command.operands[0])
      walking()
    }
  }
  assert(path.length > 1 && equal(path.at(-1), path[0]), 'original village walk is a closed path')
  return { path, poses }
}

/** A visible pose must come from its own native field action and an original legal trajectory. */
export function verifyAmbientActors(
  views,
  story,
  engine,
  original,
  commands,
  predecessor,
  spriteProof,
  sceneRuntime = predecessor.sceneRuntime,
) {
  const game = engine === 'game'
  const fromAuto = new Map(
    story.causes
      .filter((r) => r.phase === 'run-started' && r.author?.channel === 'auto')
      .map((r) => [r.runId, r.author]),
  )
  const proof = {}
  const playerTicks = story.events
    .filter(
      (e) =>
        e.scene === 's006' &&
        e.id === 'party' &&
        e.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
        e.before &&
        !equal(e.before.position, e.state.position),
    )
    .slice(0, -1)
    .map((e) => e.tick)
  assert(playerTicks.length > 0)
  for (const [key, draw] of Object.entries(views.actors)) {
    const [scene, id] = key.split('/')
    const source = original[scene][id]
    if (scene === 's004' && (source.autoLabel || id === 'e88')) {
      const window = villageWalks[id]
      const cycle = window && villagePath(source, commands, window)
      const allowed = cycle?.path ?? [[source.x, source.y]]
      const wrong = draw.poses.find((p) => !allowed.some((x) => equal(p.position, x)))
      if (wrong)
        views.findings.push({
          issue: 'ambient-actor-left-original-village-path',
          scene,
          id,
          wrong,
          allowed,
        })
      if (cycle) {
        const wrongPose = draw.poses.find(
          (p) =>
            !cycle.poses.has(
              JSON.stringify([
                p.position,
                ['down', 'left', 'up', 'right'].indexOf(p.facing),
                p.frame,
              ]),
            ),
        )
        if (wrongPose)
          views.findings.push({
            issue: 'impossible-pose-on-original-village-walk',
            scene,
            id,
            wrongPose,
          })
      }
      if (
        !window &&
        source.nSpriteFrames === 0 &&
        draw.poses.some((p) => p.facing !== ['down', 'left', 'up', 'right'][source.direction])
      )
        views.findings.push({
          issue: 'wrong-facing-on-stationary-village-sprite',
          scene,
          id,
          expected: source.direction,
        })
      const calls = story.causes.filter(
        (r) =>
          r.scene === scene &&
          (game
            ? r.phase === 'command' && r.channel === 'auto' && r.actor === Number(id.slice(1))
            : r.phase === 'leaf-completed' && fromAuto.get(r.runId)?.entity === id),
      )
      if (game) for (const call of calls) assert.deepEqual(call.command, commands[call.ip])
      const activated = id === 'e88'
      const resumed =
        activated &&
        (game
          ? predecessor.gs.allEventObjects.find((e) => e.id === 88)?.autoLabel === 'L_840'
          : sceneRuntime?.s004?.automatic?.e88?.cursor?.behavior === 'legacy-001')
      const selection =
        activated &&
        story.causes.some((r) => {
          if (r.scene !== scene) return false
          if (game)
            return (
              r.phase === 'command' &&
              r.actor === 87 &&
              r.ip === 836 &&
              equal(r.command, commands[836])
            )
          const command = r.occurrence?.command?.command
          return (
            r.phase === 'leaf-completed' &&
            fromAuto.get(r.runId)?.entity === 'e87' &&
            command?.kind === 'selectEntityBehavior' &&
            command.target.entity === 'e88' &&
            command.channel === 'auto' &&
            command.selection.kind === 'use'
          )
        })
      if (
        !calls.length &&
        (!activated || draw.poses.some((p) => p.frame !== source.currentFrameNum))
      )
        views.findings.push({ issue: 'missing-village-animation-caller', scene, id })
      if (
        activated &&
        !selection &&
        !resumed &&
        draw.poses.some((p) => p.frame !== source.currentFrameNum)
      )
        views.findings.push({ issue: 'village-response-was-not-activated', scene, id })
      if (
        activated &&
        draw.poses.some((p) => p.facing !== 'down' || p.frame > source.currentFrameNum)
      )
        views.findings.push({ issue: 'wrong-village-response-sprite', scene, id })
      const chanceCalls = game
        ? calls.filter((r) => r.command.opcode === 6).length
        : story.causes.filter(
            (r) =>
              r.scene === scene &&
              r.phase === 'command' &&
              fromAuto.get(r.runId)?.entity === id &&
              r.occurrence?.command?.kind === 'branch' &&
              r.occurrence.command.cond?.kind === 'chance',
          ).length
      proof[key] = {
        source: source.autoLabel ?? 'L_836 selects L_840',
        steps: allowed,
        autoCommands: calls.length,
        chanceCalls,
        selection,
        resumed,
      }
      continue
    }
    if (scene !== 's006' || !source.autoLabel) continue
    const chase = commands[Number(source.autoLabel.slice(2))]
    if (chase?.opcode !== 0x4c) continue
    const relevant = story.events.filter(
      (r) => r.scene === scene && r.id === id && r.kind === 'actor',
    )
    const saved = game
      ? predecessor.gs.allEventObjects.find((e) => e.id === Number(id.slice(1)))
      : predecessor.world.script.entityPos?.[scene]?.[id]
    const entrance = game
      ? [saved.x, saved.y]
      : saved
        ? point(engine, [saved.col, saved.row])
        : [source.x, source.y]
    const initialFacing = game ? saved.facing : sceneRuntime?.[scene]?.entities?.[id]?.facing
    const initial = relevant.find(
      (r) => r.state?.position?.length && equal(point(engine, r.state.position), entrance),
    )
    if (!initial)
      views.findings.push({
        issue: 'chase-position-not-restored-from-predecessor',
        scene,
        id,
        entrance,
      })
    const moves = relevant.filter(
      (r) =>
        r.source === (game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos') &&
        r.before &&
        !equal(r.state.position, r.before.position),
    )
    const positions = [entrance]
    for (const move of moves) {
      const a = point(engine, move.before.position),
        b = point(engine, move.state.position)
      if (chase.operands[2]) {
        const speed = chase.operands[1] || 4
        if (Math.abs(b[0] - a[0]) !== 2 * speed || Math.abs(b[1] - a[1]) !== speed)
          views.findings.push({
            issue: 'wrong-original-chase-stride',
            scene,
            id,
            order: move.order,
            before: a,
            after: b,
            speed,
          })
      }
      positions.push(b)
    }
    const detached = draw.poses.find((p) => !positions.some((pos) => equal(pos, p.position)))
    if (detached)
      views.findings.push({
        issue: 'drawn-enemy-detached-from-native-chase',
        scene,
        id,
        detached,
        first: positions[0],
      })
    const firstVisible = views.handoffs
      .find((h) => h.firstVisible?.scene === scene)
      ?.firstVisible.cast.find((p) => p.id === id)
    if (
      firstVisible &&
      (!equal(firstVisible.position, entrance) ||
        (initialFacing && firstVisible.facing !== initialFacing))
    )
      views.findings.push({
        issue: 'first-visible-chase-pose-does-not-match-save',
        scene,
        id,
        entrance,
        initialFacing,
        firstVisible,
      })
    if (game && firstVisible && saved.nSpriteFrames !== 3) {
      const frame =
        ['down', 'left', 'up', 'right'].indexOf(saved.facing) * saved.nSpriteFrames +
        saved.scriptedFrame
      if (frame !== firstVisible.frame)
        views.findings.push({
          issue: 'first-visible-chase-frame-does-not-match-save',
          scene,
          id,
          frame,
          firstVisible,
        })
    }
    proof[key] = {
      source: source.autoLabel,
      entrance,
      initialFacing,
      moves: moves.length,
      range: chase.operands[0],
      speed: chase.operands[1],
      animation: verifyChaseCycle(
        views,
        story,
        engine,
        source,
        predecessor,
        spriteProof.frameCounts[`sprite.pal.${String(source.spriteNum).padStart(3, '0')}`],
        playerTicks,
        sceneRuntime,
      ),
    }
  }
  return proof
}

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
    !equal(party?.position, point(engine, player.state.position)) ||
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
        before: point(report.engine, r.before.position),
        position: point(report.engine, r.state.position),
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
      !equal(point(report.engine, hide.state.position), steps.at(-1)?.position) ||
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
