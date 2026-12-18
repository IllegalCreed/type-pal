import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { readCarriedActionBase } from './continuous-action-origin.mjs'
import { nativeCommand } from './inn-door-return-dialogue.mjs'
import { actor, asset, foot, overlaps, pose, witness } from './inn-door-return-frames.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

export const dockedBoat = { id: 'e203', scene: 's014', page: 'dlg.1854' }

export const returnBoat = { id: 'e116', scene: 's005', originalId: 116 }

export function inspectFerryHandoff(rows, pages, handoffs, trace, engine, commands, caller, issue) {
  const page = pages.find(({ id }) => id === 'return-ferry')
  const cut = handoffs.find(({ id }) => id === 's005')
  if (!page || !cut || !caller.runId) return null
  const game = engine === 'game'
  const inRun = trace.causes.filter(({ runId }) => runId === caller.runId)
  const command = (ip, match) =>
    inRun.find(
      (event) =>
        event.phase === 'command' &&
        (game
          ? event.ip === ip && equal(event.command, commands[ip])
          : match(nativeCommand(event))),
    )
  const load = command(5053, (leaf) => leaf?.kind === 'loadScene' && leaf.scene === 's005')
  const select = command(
    null,
    (leaf) =>
      leaf?.kind === 'selectSceneHooks' &&
      leaf.scene === 's005' &&
      equal(leaf.selection.onEnter, { kind: 'use', value: 'return-with-linger' }),
  )
  const hooks = game
    ? []
    : trace.causes.filter(
        (event) =>
          event.phase === 'run-started' &&
          event.author?.kind === 'scene-hook' &&
          event.author.scene === 's005' &&
          event.author.slot === 'onEnter' &&
          event.author.hook === 'return-with-linger',
      )
  const [hook] = hooks
  const hookCommands = !hook
    ? []
    : trace.causes.filter((event) => event.runId === hook.runId && event.phase === 'command')
  const music = game
    ? command(5055)
    : hookCommands.find(
        (event) =>
          nativeCommand(event)?.kind === 'playMusic' &&
          asset(nativeCommand(event).asset) === 49 &&
          equal(event.occurrence.path.slice(0, 3), ['initial', 'entry', 'prepare']),
      )
  const disarm = hookCommands.find(
    (event) =>
      nativeCommand(event)?.kind === 'selectSceneHooks' &&
      nativeCommand(event).scene === 's005' &&
      nativeCommand(event).selection.onEnter?.kind === 'inherit',
  )
  const firstNewTrack = rows.find((row) => asset(row.effects.music) === 49)
  if (
    !load ||
    !music ||
    !(page.confirmedAtMs <= load.atMs && load.order < music.order) ||
    !firstNewTrack?.image.black ||
    music.atMs > firstNewTrack.atMs ||
    firstNewTrack.atMs >= cut.firstVisible.atMs ||
    cut.firstVisible.music !== 49 ||
    (!game &&
      (hooks.length !== 1 ||
        !select ||
        !disarm ||
        !(
          select.order < load.order &&
          load.order < hook.order &&
          hook.order < music.order &&
          music.order < disarm.order &&
          disarm.atMs >= cut.firstVisible.atMs
        )))
  )
    issue('wrong-native-ferry-destination-or-music-cue', firstNewTrack, {
      id: page.id,
      loadOrder: load?.order,
      musicOrder: music?.order,
      hook: hook?.author,
      disarmedOrder: disarm?.order,
      firstVisible: cut.firstVisible,
    })
  const reference = rows.findLast(
    (row) =>
      row.id >= page.frame &&
      row.id < cut.firstVisible.frame &&
      row.lit &&
      !row.fading &&
      row.slots.some((slot) => slot.portrait === 39),
  )
  const sequence = rows.filter((row) => row.id > reference?.id && row.id < cut.firstVisible.frame)
  const black = sequence.find((row) => row.image.black)
  if (!reference?.backdrop || !black) {
    issue('missing-visible-ferry-dialogue-fade-to-black', reference, { id: page.id })
    return null
  }
  const tail = sequence.filter((row) => row.id <= black.id)
  const earlyPixels = sequence.find((row) => row.id > black.id && !row.image.black)
  if (earlyPixels)
    issue('ferry-leaked-pixels-after-black-before-s005-reveal', earlyPixels, { id: page.id })
  const redraw = tail.find(
    (row) =>
      row.painted ||
      !row.effects.held ||
      row.world?.scene !== 's014' ||
      !equal(row.world.camera, reference.world.camera) ||
      !equal(row.marks, reference.marks),
  )
  if (redraw) issue('ferry-source-composition-repainted-during-fade', redraw, { id: page.id })
  // L5047–L5051 stage the other shore while the last Zhang Si page is frozen.
  // Admit only the same ceremony's off-map preparation if the real source never redraws.
  const remote = (leaf) =>
    leaf?.target?.scene === 's005' &&
    ((leaf.kind === 'setEntityPos' && ['e116', 'e123'].includes(leaf.target.entity)) ||
      (leaf.kind === 'setEntityState' && leaf.target.entity === 'e123') ||
      (leaf.kind === 'selectEntityBehavior' &&
        leaf.channel === 'auto' &&
        leaf.target.entity === 'e116'))
  const frozenRemoteOrders =
    game || redraw
      ? []
      : inRun
          .filter(
            (event) =>
              event.phase === 'command' &&
              event.scene === 's014' &&
              event.atMs >= page.confirmedAtMs &&
              event.order < load?.order &&
              remote(nativeCommand(event)) &&
              sequence.find((row) => row.atMs >= event.atMs)?.effects.held,
          )
          .map(({ order }) => order)
  const ink = [],
    background = []
  for (let index = 0; index < reference.image.luma.length; index++) {
    const value = reference.image.luma[index]
    const delta = Math.abs(value - reference.backdrop.luma[index])
    if (value > 42 && delta >= 24) ink.push(index)
    else if (value > 30 && delta <= 2) background.push(index)
  }
  const sum = (row, positions) =>
    positions.reduce((total, index) => total + row.image.luma[index], 0)
  const samples = sequence
    .filter((row) => row.id < black.id && row.fading)
    .map((row) => ({
      row,
      world: sum(row, background) / sum(reference, background),
      dialogue: sum(row, ink) / sum(reference, ink),
    }))
    .filter(({ world }) => world >= 0.12 && world <= 0.9)
  const wrong = samples.find(({ world, dialogue }) => Math.abs(world - dialogue) > 0.16)
  if (ink.length < 4 || background.length < 20 || !samples.length || wrong)
    issue('ferry-dialogue-and-scene-did-not-fade-together', wrong?.row ?? reference, {
      id: page.id,
      inkPixels: ink.length,
      backgroundPixels: background.length,
      samples: samples.length,
      difference: wrong && [wrong.world, wrong.dialogue],
    })
  return {
    source: witness(reference),
    black: witness(black),
    firstVisible: cut.firstVisible,
    firstMusic: witness(firstNewTrack),
    samples: samples.length,
    loadOrder: load?.order,
    musicOrder: music?.order,
    entryHook: hook?.author,
    entryHookOrder: hook?.order,
    disarmedOrder: disarm?.order,
    frozenRemoteOrders,
  }
}

export function dockedBoatSource(original, coast, sprites, commands) {
  const owner = coast.entities.find(({ id }) => id === `e${original.id}`)
  const binding = owner.pages.find(({ id }) => id === owner.initialPage).animation
  assert.deepEqual(
    [original.spriteNum, original.autoLabel, original.nSpriteFrames],
    [196, 'L_36140', 0],
  )
  assert.deepEqual(binding, {
    sprite: 'sprite-196',
    action: 'pal-auto-v1-08679dac4d0551b2',
    loop: true,
  })
  const { x, y } = original
  assert.deepEqual(foot([owner.pos.col, owner.pos.row]), [x, y])
  const { steps, loopFrom } = sprites.find(({ id }) => id === binding.sprite).poses[binding.action]
  assert.deepEqual(
    [steps, loopFrom],
    [
      [
        { frame: 0, durationMs: 1300 },
        { frame: 1, durationMs: 1000 },
        { frame: 0, durationMs: 100 },
      ],
      0,
    ],
  )
  assert.deepEqual(
    commands.slice(36140, 36145).map(({ opcode, operands }) => [opcode, operands]),
    [
      [9, [6, 0, 0]],
      [9, [6, 0, 0]],
      [20, [1, 0, 0]],
      [9, [9, 0, 0]],
      [20, [0, 0, 0]],
    ],
  )
  assert.deepEqual([commands[36145].reset, commands[36145].resetTo], [true, 36140])
  return {
    position: [x, y],
    asset: 196,
    facing: 'down',
    rect: [x - 70, y - 76, 141, 83],
    binding,
    steps,
    periods: { '0/1': steps[0].durationMs + steps[2].durationMs, '1/0': steps[1].durationMs },
  }
}

export function inspectDockedBoatDraws(rows, changes, source, engine, issue, nativeCulls) {
  const { id } = dockedBoat
  const { asset: sprite, position, facing, rect } = source
  const opportunities = rows.filter((row) => row.lit && row.world?.scene === dockedBoat.scene)
  const intersects = (row) => overlaps(rect, [...row.world.camera, 320, 200])
  const inViewport = (row) => {
    // The original NPC cull uses +11 while its actual sprite anchor uses +7.
    const cullY = position[1] - row.world.camera[1] + 11 - rect[3]
    return (
      intersects(row) &&
      (engine === 'game' ? cullY >= -rect[3] && cullY < 200 : !nativeCulls?.has(row.id))
    )
  }
  const stages = opportunities.filter((row) => actor(row, id) || inViewport(row))
  const incorrect = stages.find((row) => {
    const ship = actor(row, id)
    const frame = changes.findLast(({ atMs }) => atMs <= row.atMs)?.state.frame
    return (
      !ship ||
      !inViewport(row) ||
      !equal(
        [ship.asset, ship.position, ship.facing, ship.rect, ship.frame],
        [sprite, position, facing, rect, frame],
      )
    )
  })
  if (!stages.length || incorrect)
    issue('unbound-visible-docked-boat-pose', incorrect, {
      id,
      actual: witness(incorrect),
      inView: stages.length,
    })
  return {
    verified: Boolean(stages.length && !incorrect),
    clipped: opportunities
      .filter((row) => intersects(row) && !inViewport(row))
      .map(({ id, world }) => ({
        frame: id,
        camera: world.camera,
        ...(nativeCulls?.get(id) ? { nativeCull: nativeCulls.get(id) } : {}),
      })),
    frames: stages
      .filter(
        (row, index) => !index || actor(row, id)?.frame !== actor(stages[index - 1], id)?.frame,
      )
      .map((row) => ({
        frame: row.id,
        atMs: row.atMs,
        pose: actor(row, id) && pose(actor(row, id)),
      })),
  }
}

function boatPaintAt(passes, row, clocks) {
  let pass
  if (clocks) {
    // rAF's timestamp can precede the previous canvas sample. Bind the real
    // callback entry instead. The world tap itself may finish after the sample.
    const tick = clocks.findLast((event) => event.atMs <= row.atMs)
    if (!tick) return
    const matched = passes.filter((draw) => draw.causalFrame?.frameId === tick.clock.frameId)
    if (matched.length !== 1) return
    pass = matched[0]
    if (
      !equal(pass.causalFrame, tick.clock) ||
      !(tick.order < pass.order && tick.atMs <= pass.atMs) ||
      passes.some((draw) => draw.order > pass.order && draw.atMs <= row.atMs)
    )
      return
  } else pass = passes.findLast((draw) => draw.atMs <= row.atMs)
  return pass && Math.abs(row.atMs - pass.atMs) <= 45 ? pass : undefined
}

async function dockedBoatCullReceipts(rows, trace, changes, source, atlas) {
  const { id, scene } = dockedBoat
  const culls = new Map()
  const poses = new Map(
    renderedPoseEvidence(trace, id, scene)
      .filter(({ viewportCull }) => viewportCull)
      .map((pose) => [pose.renderId, pose]),
  )
  if (!poses.size) return culls
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const checked = new Map()
  for (const row of rows) {
    if (
      !row.lit ||
      row.world?.scene !== scene ||
      !overlaps(source.rect, [...row.world.camera, 320, 200])
    )
      continue
    const pass = trace.worldRenders.findLast(({ atMs }) => atMs <= row.atMs)
    const pose = poses.get(pass?.renderId)
    if (
      !pose ||
      row.atMs - pass.atMs > 45 ||
      !equal([pass.view.camera.x, pass.view.camera.y], row.world.camera)
    )
      continue
    const { viewportCull: selected } = pose
    const frame = changes.findLast(({ atMs }) => atMs <= pass.atMs)?.state.frame
    if (
      !Number.isInteger(frame) ||
      !proveReforgeEventCull(pose, pass, frame) ||
      selected.assetId !== source.binding.sprite ||
      selected.resourceAssetId !== `sprite.pal.${String(source.asset).padStart(3, '0')}` ||
      !equal(
        [foot(selected.position), selected.facing, selected.geometry.worldRect],
        [source.position, source.facing, source.rect],
      )
    )
      continue

    const key = `${source.asset}/${frame}`
    const resourceId = selected.selectedFrameResourceId
    const bound = `${key}/${resourceId}`
    if (!checked.has(bound)) {
      if (!atlas.has(key))
        atlas.set(
          key,
          readWorldSpritePose(source.asset, frame).catch(() => null),
        )
      const expected = await atlas.get(key)
      const resource = resources.get(resourceId)
      checked.set(
        bound,
        expected &&
          resource?.width === expected.width &&
          resource.height === expected.height &&
          equal(resource.pixels, [...expected.pixels]) &&
          equal(resource.opaque, [...expected.opaque]),
      )
    }
    if (checked.get(bound))
      culls.set(row.id, { renderId: pass.renderId, order: pose.order, resourceId, frame })
  }
  return culls
}

export async function inspectDockedBoat(
  rows,
  trace,
  ferry,
  page,
  engine,
  commands,
  source,
  atlas,
  issue,
) {
  const { id, scene } = dockedBoat
  if (!ferry?.source || !page) return null
  const game = engine === 'game'
  const visits = new Set(
    trace.worldRenders.filter((row) => row.scene === scene).map(({ sceneVisit }) => sceneVisit),
  )
  const within = (row) =>
    row.scene === scene && visits.has(row.sceneVisit) && row.atMs <= ferry.source.atMs
  const causes = trace.causes.filter(within)
  const model = trace.events.filter(
    (row) => within(row) && row.kind === 'actor' && row.id === id && row.state.frame != null,
  )
  const changes = model.filter((row, i) => !i || row.state.frame !== model[i - 1].state.frame)
  const wrongModel = model.find(
    ({ state }) =>
      state.visible !== true ||
      state.facing !== source.facing ||
      state.sprite !== source.asset ||
      !equal(game ? state.position : foot(state.position), source.position) ||
      ![0, 1].includes(state.frame),
  )
  const ticks = new Map(
    causes
      .filter(({ phase }) => phase === 'auto-batch-start')
      .map(({ tick }, index) => [tick, index]),
  )
  const selected = causes.filter(
    ({ phase, entity, slot }) => phase === 'action-selected' && entity === id && slot === 'base',
  )
  const track = selected[0]?.trackId
  const active =
    game ||
    (selected.length === 1 &&
      causes.some(
        ({ phase, entity, trackId, paused, inputs }) =>
          phase === 'action-gate' &&
          entity === id &&
          trackId === track &&
          paused === false &&
          inputs.source === 'automatic' &&
          inputs.owner === null &&
          !inputs.held &&
          !inputs.fixed &&
          !inputs.explicit,
      ))
  const cadence = changes.slice(1).map((row, index) => {
    const from = changes[index]
    const target = row.state.frame
    const cause = causes.findLast((event) => {
      if (event.order >= row.order || row.atMs - event.atMs > 45) return false
      if (game)
        return (
          event.phase === 'command' &&
          event.channel === 'auto' &&
          event.actor === 203 &&
          event.ip === (target === 1 ? 36142 : 36144) &&
          equal(event.command, commands[event.ip])
        )
      return (
        event.phase === 'action-advance-end' &&
        event.entity === id &&
        event.trackId === track &&
        event.failed === false &&
        event.state.source === 'automatic' &&
        event.state.owner === null &&
        equal(event.state.binding, source.binding) &&
        source.steps[event.state.stepIndex]?.frame === target &&
        row.state.frameDebug?.action === target &&
        row.state.frameDebug.override == null
      )
    })
    return {
      frame: target,
      from: from.state.frame,
      atMs: row.atMs,
      order: row.order,
      cause: cause?.order,
      elapsedMs: game ? (ticks.get(row.tick) - ticks.get(from.tick)) * 100 : row.atMs - from.atMs,
      expectedMs: source.periods[`${from.state.frame}/${target}`],
    }
  })
  if (
    visits.size !== 1 ||
    wrongModel ||
    !active ||
    cadence.length < 3 ||
    cadence.some(
      ({ cause, elapsedMs, expectedMs }, index) =>
        !cause || expectedMs == null || (index > 0 && !(Math.abs(elapsedMs - expectedMs) <= 45)),
    )
  ) {
    issue('unproved-docked-boat-native-cycle', null, { id, wrongModel, track, cadence })
    return null
  }
  const sourceRows = rows.filter(({ id }) => id <= ferry.source.frame)
  const nativeCulls = game
    ? null
    : await dockedBoatCullReceipts(sourceRows, trace, changes, source, atlas)
  const drawn = inspectDockedBoatDraws(sourceRows, changes, source, engine, issue, nativeCulls)
  const pageRow = rows.find(({ id }) => id === page.frame)
  const frozenSource = rows.find(({ id }) => id === ferry.source.frame)
  const expected = actor(frozenSource, id)
  const fadeRows = rows.filter(({ id }) => id > ferry.source.frame && id <= ferry.black.frame)
  const wrongFade = fadeRows.find((row) => !row.effects.held || !equal(actor(row, id), expected))
  if (!expected || !actor(pageRow, id) || !fadeRows.length || wrongFade)
    issue('docked-boat-repainted-or-missing-during-ferry-fade', wrongFade ?? pageRow, {
      id,
      frozen: witness(frozenSource),
    })
  if (!drawn.verified || !expected || !actor(pageRow, id) || !fadeRows.length || wrongFade)
    return null
  return {
    id,
    source: game ? 'L_36140–L_36145' : source.binding.action,
    cadence,
    drawn: drawn.frames,
    clipped: drawn.clipped,
    page: { frame: pageRow.id, pose: pose(actor(pageRow, id)) },
    held: { from: fadeRows[0].id, to: fadeRows.at(-1).id, pose: pose(expected) },
  }
}

/** Bind the moored boat to its own saved phase until the target world has fully appeared. */
export function inspectReturnBoatReveal(
  rows,
  trace,
  predecessor,
  handoff,
  source,
  engine,
  issue,
  precedingTraces,
) {
  if (!handoff?.firstVisible || !handoff.settled) return null
  const { id, scene, originalId } = returnBoat
  const game = engine === 'game'
  const { position, asset: sprite, facing, rect, binding, steps } = source
  const materialized = trace.events.find(
    (e) =>
      e.scene === scene &&
      e.kind === 'actor' &&
      e.id === id &&
      e.source === (game ? 'commit:scene-materialized' : 'commit:scene-materialization'),
  )
  const inVisit = (e) => e.scene === scene && e.sceneVisit === materialized?.sceneVisit
  const boatDraws = trace.events.filter(
    (e) => inVisit(e) && e.kind === 'actor-render' && e.id === id,
  )
  const passes = trace.worldRenders.filter(inVisit)
  const clocks = game ? null : trace.causes.filter((e) => inVisit(e) && e.phase === 'clock')
  const samples = rows
    .filter(
      (row) =>
        row.world?.scene === scene &&
        row.id <= handoff.settled.frame &&
        row.painted &&
        !row.effects.held,
    )
    .map((row) => {
      const pass = boatPaintAt(passes, row, clocks)
      const drawn = boatDraws.find(
        (e) => e.renderId <= pass?.renderId && pass?.renderId <= e.throughRenderId,
      )
      return { row, body: actor(row, id), pass, drawn }
    })
  const settled = samples.find(({ row }) => row.id === handoff.settled.frame)
  const track =
    !game &&
    trace.causes.findLast(
      (e) =>
        e.phase === 'action-track' &&
        e.order < materialized?.order &&
        e.origin?.kind === 'restored' &&
        e.origin.entity === id &&
        e.origin.slot === 'base' &&
        e.origin.preparation?.scene === scene,
    )
  const handoffState = precedingTraces && readCarriedActionBase(precedingTraces, trace, track)
  const saved = game
    ? predecessor.gs.allEventObjects.find(({ id }) => id === originalId)
    : precedingTraces
      ? handoffState?.base
      : predecessor.sceneRuntime[scene]?.actions.find(({ entity }) => entity === id)?.base
  const frame = game ? saved?.scriptedFrame : steps[saved?.stepIndex]?.frame
  const wrongDraw = samples.find(({ body, drawn, row, pass }, index) => {
    const native = drawn?.state
    return (
      !body ||
      !native ||
      (!game && index > 0 && pass.order <= samples[index - 1].pass.order) ||
      !equal([pass.view.camera.x, pass.view.camera.y], row.world.camera) ||
      !equal(
        [body.asset, body.frame, body.position, body.facing, body.rect],
        [sprite, frame, position, facing, rect],
      ) ||
      native.drawStatus !== 'drawn' ||
      native.frame !== frame ||
      native.facing !== facing ||
      !equal(native.geometry?.worldRect, rect) ||
      native.frameResourceId !== body.frameResourceId
    )
  })
  let clock
  if (game) {
    const resume = trace.causes.find(
      (e) => inVisit(e) && e.phase === 'auto-step' && e.actor === originalId,
    )
    if (
      resume?.order > settled?.pass?.order &&
      equal(
        [resume.before?.ip, resume.before?.idle, resume.before?.frame],
        [saved?.autoCursor?.ip, saved?.autoCursor?.idleFrameCount, frame],
      )
    )
      clock = { resumed: resume.order, saved: resume.before }
  } else {
    const gates = trace.causes.filter(
      (e) => inVisit(e) && e.phase === 'action-gate' && track && e.trackId === track.trackId,
    )
    const hold = gates[0]
    const resume = gates.find((gate) => gate.paused === false)
    const advance = trace.causes.find(
      (e) => inVisit(e) && e.phase === 'action-advance-end' && track && e.trackId === track.trackId,
    )
    if (
      track &&
      equal(track.origin.input, saved) &&
      equal(track.definition.steps, steps) &&
      equal(track.state.binding, binding) &&
      track.state.stepIndex === saved?.stepIndex &&
      track.state.elapsedInStepMs === saved?.elapsedInStepMs &&
      hold?.order < samples[0]?.pass?.order &&
      hold.paused === true &&
      hold.inputs?.source === 'automatic' &&
      hold.inputs.owner === null &&
      hold.inputs?.entryHeld === true &&
      resume?.order > settled?.pass?.order &&
      resume.inputs?.entryHeld === false &&
      advance?.order > resume.order &&
      advance.failed === false
    )
      clock = {
        track: track.trackId,
        held: hold.order,
        resumed: resume.order,
        saved,
        ...(handoffState && { handoff: handoffState }),
      }
  }
  if (
    ![0, 1].includes(frame) ||
    materialized?.state.frame !== frame ||
    !samples.some(({ row }) => row.id === handoff.firstVisible.frame) ||
    !settled ||
    wrongDraw ||
    !clock
  ) {
    issue('unproved-return-boat-phase-through-reveal', wrongDraw?.row ?? samples[0]?.row, {
      id,
      savedFrame: frame,
      expectedPhase: saved,
      drawnFrame: wrongDraw?.body?.frame,
      materialized: materialized?.order,
      clock,
    })
    return null
  }
  return {
    id,
    firstVisible: handoff.firstVisible.frame,
    settled: handoff.settled.frame,
    frame,
    draws: samples.length,
    clock,
  }
}
