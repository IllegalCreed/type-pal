import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  automaticLanguageGraphs,
  verifyBoundAutomaticRuns,
} from './automatic-language-receipts.mjs'
import { automaticStepProjection } from './automatic-step-projection.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { gameNpcRequestedFrame, spriteResource } from './game-pose-semantics.mjs'
import { patrolEffects, patrolFoot } from './inn-door-patrol.mjs'

const binding = { scene: 's004', entity: 'e93', channel: 'auto', behavior: 'default' }
const { scene, entity } = binding
const actor = Number(entity.slice(1))
const self = { scene, entity }

function sourceCalls(trace, visit, commands) {
  // A transition tick can include evidence from the previous map. Retain whole clocks.
  const ticks = new Set(
    trace.causes.filter((row) => row.sceneVisit === visit).map(({ tick }) => tick),
  )
  const scoped = { ...trace, causes: trace.causes.filter(({ tick }) => ticks.has(tick)) }
  const batches = verifyGameAutoBatches(scoped, commands)
  return verifyGameAutoCycles(scoped, [binding], batches, commands).filter(
    (call) => call.sceneVisit === visit,
  )
}

function authoredPoses(trace, visit, throughOrder, commands, original) {
  const { proof, stage } = automaticLanguageGraphs(binding)
  assert.equal(proof.status, 'proved-nominal-language')
  const actual = trace.causes.filter((row) => row.sceneVisit === visit && row.order <= throughOrder)
  const starts = actual.filter(
    (row) =>
      row.phase === 'run-started' &&
      row.stage === stage &&
      row.timing === 'auto' &&
      equal(row.self, self) &&
      row.author?.kind === 'entity-behavior' &&
      row.author.channel === binding.channel &&
      row.author.behavior === binding.behavior,
  )
  const updates = trace.events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.scene === scene &&
      row.id === entity &&
      row.sceneVisit === visit &&
      row.order <= throughOrder,
  )
  const producers = new Map()
  for (const start of starts) {
    const activation = actual.find(
      (row) =>
        row.phase === 'auto-started' &&
        row.entity === entity &&
        row.order < start.order &&
        row.activationId === start.activityId &&
        row.sceneSession === start.author.sceneSession,
    )
    assert(activation, 'authored patrol starts without its native automatic owner')
    // Compact collectors keep installed cursors in actor receipts instead of
    // duplicating the world on every run. Use the last pre-start observation.
    const installed = updates.findLast((row) => row.order < start.order)?.state.behavior
    assert(installed?.auto?.cursor, 'patrol lacks its observed installation')
    const world = start.world ?? {
      script: { behaviors: { entities: { [scene]: { [entity]: installed } } } },
    }
    assert.deepEqual(
      world.script?.behaviors?.entities?.[scene]?.[entity]?.auto?.cursor,
      installed.auto.cursor,
    )
    const causes = actual
      .filter((row) => row.runId === start.runId || row.runId === null)
      .map((row) => (row === start ? { ...start, world } : row))
    verifyBoundAutomaticRuns({ causes }, [{ ...binding, stage }])
    const run = causes.filter(({ runId }) => runId === start.runId)
    const effects = patrolEffects({ causes: run }, start, commands, throughOrder, false)
    assert(effects, 'patrol effects differ from the original instruction sequence')
    const events = new Map(run.map((row) => [row.order, row]))
    const requests = new Map()
    const commits = new Map()
    const completions = new Map()
    for (const row of run) {
      if (row.phase === 'command') requests.set(row.occurrence.id, row)
      if (row.phase === 'motion-slot-committed') commits.set(row.occurrence.id, row)
      if (row.phase === 'leaf-completed') completions.set(row.occurrence.id, row)
    }
    for (const { ip, from, order, opcode } of effects) {
      const { occurrence } = events.get(order)
      const event = requests.get(occurrence.id)
      const completed = completions.get(occurrence.id)
      assert(event && event.order < order && equal(event.occurrence, occurrence))
      assert(completed && completed.order >= order && equal(completed.occurrence, occurrence))
      const explain = () => {
        const effect = occurrence.command.command
        assert(
          equal(occurrence.self, self) &&
            equal(effect.target, self) &&
            occurrence.timing === 'auto',
        )
        const step = effect.kind === 'stepEntity'
        // A batched step can publish its gait after the slot settles. It must
        // still commit the foot before settlement and the gait before completion.
        const changes = updates.filter(
          (row) => row.order > event.order && row.order < completed.order,
        )
        const stride = step
          ? automaticStepProjection(
              changes,
              commits.get(occurrence.id),
              events.get(order),
              completed,
            )
          : undefined
        if (!step) assert(!changes.some((row) => row.source === 'commit:meta.entity.pos'))
        const write =
          stride?.first ??
          changes.findLast((row) => row.source === 'commit:refreshRuntimeProjection')
        assert(write?.state.frameDebug, 'native patrol command lacks a pose write')
        const debug = write.state.frameDebug
        const gesture = effect.kind === 'setEntityFrame'
        const before = write.before?.frameDebug
        assert(before, 'native patrol pose write lacks its previous phase')
        const phase = (before.explicit ?? before.gait ?? 0) + 1
        assert.equal(debug.explicit, step ? null : gesture ? effect.frame : phase)
        assert.equal(debug.override, gesture ? commands[ip].operands[0] : null)
        assert.equal(debug.gait, step ? phase : null)
        assert.equal(debug.action, null)
        assert.equal(write.state.facing, step ? effect.dir : gesture ? 'down' : write.before.facing)
        const index = from + (step ? (opcode === 14 ? 1 : -1) : 0)
        assert.deepEqual(
          canonicalPosition((stride?.move ?? write).before.position),
          canonicalPosition(patrolFoot(original, from)),
        )
        if (stride) {
          assert.equal(completed.clock.frameId, events.get(order).clock.frameId)
          assert.equal(stride.final.source, 'commit:refreshRuntimeProjection')
        }
        assert.deepEqual(
          canonicalPosition(write.state.position),
          canonicalPosition(patrolFoot(original, index)),
        )
        return {
          source: ip,
          command: event.order,
          completed: completed.order,
          write: write.order,
          ...(stride && { refresh: stride.final.order }),
          branch: start.order,
          state: write.state,
          frame: gameNpcRequestedFrame(
            original.nSpriteFrames,
            debug.override ?? phase % original.nSpriteFrames,
            write.state.facing,
          ),
        }
      }
      // Validate all completed steps, including ones replaced before a
      // selected paint. Keep the other pose producers for the paint check.
      if (opcode === 12 || opcode === 14) {
        const stride = explain()
        producers.set(completed.order, () => stride)
      } else producers.set(completed.order, explain)
    }
  }
  return { actual, producers, updates }
}

// Read the same original calls, canonical writes and native poses on either
// side of a fragment cut. A held draw must cover the particular world render.
function patrolPaintReader(trace, visit, through, commands, original, game) {
  const asset = game ? original.spriteNum : spriteResource(original.spriteNum)
  const sources = game ? sourceCalls(trace, visit, commands) : null
  const authored = game ? null : authoredPoses(trace, visit, through.order, commands, original)
  const draws = trace.events.filter(
    (row) => row.kind === 'actor-render' && row.sceneVisit === visit && row.id === entity,
  )
  return (pass) => {
    const draw = draws.filter(
      (row) =>
        row.renderId <= pass.renderId && pass.renderId <= (row.throughRenderId ?? row.renderId),
    )
    assert.equal(draw.length, 1, 'patrol pose lacks its unique native draw span')
    const native = draw[0],
      state = native.state
    assert(state.drawStatus === 'drawn' && state.visible)
    assert.equal(game ? state.assetId : state.resourceAssetId, asset)
    const foot = [0, 1, 2, 3, 4]
      .map((index) => patrolFoot(original, index))
      .find((pos) => equal(canonicalPosition(pos), canonicalPosition(state.position)))
    assert(foot, 'patrol draw is outside its original route')
    let expected, origin
    if (game) {
      const call = sources.findLast(({ to }) => to < pass.order)
      assert(call, 'patrol draw lacks a completed original call')
      assert.deepEqual(call.after.position, foot)
      assert.equal(call.after.facing, state.facing)
      expected = gameNpcRequestedFrame(original.nSpriteFrames, call.after.frame, call.after.facing)
      origin = { call: call.to, instructions: call.commands }
    } else {
      const materialized = authored.actual.findLast(
        (row) =>
          row.order < pass.order &&
          row.phase === 'leaf-completed' &&
          equal(row.occurrence?.self, self) &&
          ['animEntity', 'setEntityFrame', 'stepEntity'].includes(
            row.occurrence.command.command?.kind,
          ),
      )
      const explain = authored.producers.get(materialized?.order)
      assert(explain, 'patrol draw lacks a completed authored source producer')
      const { state: write, frame: expectedFrame, ...producer } = explain()
      const live = authored.updates.findLast(({ order }) => order < pass.order)?.state
      assert(live?.frameDebug, 'native patrol draw lacks an active pose')
      for (const key of ['override', 'explicit', 'gait', 'action'])
        assert.equal(
          live.frameDebug[key],
          write.frameDebug[key],
          'patrol pose was replaced before native paint',
        )
      assert.equal(live.facing, state.facing)
      assert.equal(write.facing, state.facing)
      assert.deepEqual(canonicalPosition(write.position), canonicalPosition(foot))
      assert.deepEqual(canonicalPosition(live.position), canonicalPosition(foot))
      expected = expectedFrame
      origin = producer
    }
    assert.equal(state.frame, expected, 'native patrol command produced a different frame')
    return { state, draw: native.order, foot, origin }
  }
}

// A cut is a snapshot. Only the end of an existing pose span may grow
// while the previous recorder waits for the peer and its verdict.
export function extendDoorRecording(previous, bridge) {
  assert.deepEqual(
    [bridge.from, bridge.to, bridge.afterOrder],
    ['017', '018', previous.order],
    'inn entry bridge is detached from the recorded door boundary',
  )
  const spans = new Map(bridge.heldDraws.map((row) => [row.order, row]))
  assert.equal(spans.size, bridge.heldDraws.length, 'duplicate held pose')
  const events = previous.events.map((row) => {
    const held = spans.get(row.order)
    if (!held) return row
    spans.delete(row.order)
    assert.equal(row.kind, 'actor-render')
    const { throughOrder, throughRenderId, throughAtMs } = held
    assert(throughOrder > bridge.afterOrder && throughOrder <= bridge.throughOrder)
    assert(throughRenderId > (row.throughRenderId ?? row.renderId))
    assert.deepEqual(
      held,
      { ...row, throughOrder, throughRenderId, throughAtMs },
      'held pose changed inside an unchanged draw span',
    )
    return held
  })
  assert.equal(spans.size, 0, 'held pose lacks its original draw')
  const prior = previous.worldRenders.at(-1)
  assert.equal(prior.scene, scene)
  let last = prior
  for (const pass of bridge.worldRenders) {
    assert.deepEqual(
      [pass.scene, pass.sceneVisit, pass.renderId],
      [scene, prior.sceneVisit, last.renderId + 1],
      'gap in native inn door paints',
    )
    assert(pass.atMs >= last.atMs && pass.order > last.order && pass.order <= bridge.throughOrder)
    last = pass
  }
  return {
    ...previous,
    order: bridge.throughOrder,
    events: [...events, ...bridge.events],
    causes: [...previous.causes, ...bridge.causes],
    worldRenders: [...previous.worldRenders, ...bridge.worldRenders],
    resources: [...previous.resources, ...bridge.resources],
  }
}

/** Verify autonomous motion over every real render up to the change of recorder. */
export function proveDoorHandoff(extended, bridge, commands, original, game) {
  const last = extended.worldRenders.at(-1)
  const prove = patrolPaintReader(extended, last.sceneVisit, last, commands, original, game)
  const poses = []
  for (const pass of bridge.worldRenders) {
    const { state, draw, foot, origin } = prove(pass)
    const previous = poses.at(-1)
    if (previous?.draw === draw) previous.through = pass.renderId
    else
      poses.push({
        draw,
        from: pass.renderId,
        through: pass.renderId,
        foot,
        facing: state.facing,
        frame: state.frame,
        origin,
      })
  }
  return { poses, paints: bridge.worldRenders.length, throughOrder: last.order }
}

// The caller supplies the exact terminal paint it uses for the inn-door cast comparison.
export function inspectInnDoorPatrol(
  report,
  trace,
  presentation,
  terminalFrame,
  commands,
  original,
  resources,
) {
  let frame
  try {
    const game = presentation.engine === 'game'
    const resource = spriteResource(original.spriteNum)
    const asset = game ? original.spriteNum : resource
    const resourcePath = game
      ? `data/extracted/data/sprite/${original.spriteNum}.rle`
      : `projects/pal/assets/migrated/sprites/${String(original.spriteNum).padStart(3, '0')}.rle`
    assert.equal(original.id, actor)
    assert.equal(original.nSpriteFrames, 2, 'patrol phase layout changed')
    assert.equal(resources.status, 'proved')
    const spriteSha256 = resources.sources[resourcePath]
    assert.match(spriteSha256 ?? '', /^[0-9a-f]{64}$/u, 'patrol resource bytes missing')
    const move = report.route.legs
      .find(({ phase }) => phase === 'reach-inn-door')
      ?.replay.steps.at(-1)
    assert(move, 'inn-door route has no native ending move')
    const first = trace.worldRenders.find(({ order }) => order > move.order)
    const visit = first?.sceneVisit
    assert(first?.scene === scene && move.scene === scene, 'native inn-door route stop missing')
    const finish = presentation.frames.find(({ id }) => id === terminalFrame)
    assert(finish?.painted && finish.atMs >= first.atMs, 'inn-door terminal paint missing')
    const through = trace.worldRenders.findLast((row) => row.atMs <= finish.atMs)
    const target = canonicalPosition(move.to)
    const prove = patrolPaintReader(trace, visit, through, commands, original, game)
    const paints = []
    const inWindow = presentation.frames.filter(
      (row) => row.painted && row.atMs >= first.atMs && row.id <= terminalFrame,
    )
    for (const paint of inWindow) {
      frame = paint.id
      const pass = trace.worldRenders.findLast((row) => row.atMs <= paint.atMs)
      const world = presentation.worlds[paint.world]
      assert(
        pass?.scene === scene &&
          pass.sceneVisit === visit &&
          world?.scene === scene &&
          !paint.effects.battle,
      )
      assert.deepEqual(world.camera, [pass.view.camera.x, pass.view.camera.y])
      assert.deepEqual(
        canonicalPosition(world.cast.find((row) => row.id === 'party')?.position),
        target,
      )
      const cast = world.cast.find((row) => row.id === entity)
      const { state, draw, foot, origin } = prove(pass)
      assert.equal(cast?.asset, asset)
      assert.deepEqual(cast.position, foot)
      assert.deepEqual(
        [cast.facing, cast.frame, cast.frameResourceId, cast.rect, cast.drawOrder],
        [
          state.facing,
          state.frame,
          state.frameResourceId,
          state.geometry.worldRect,
          state.drawOrder,
        ],
        'patrol canvas differs from its native draw',
      )
      const decoded = trace.resources.find(({ order }) => order === state.frameResourceId)
      assert(decoded, 'raw draw resource missing')
      assert.deepEqual(cast.rect, [
        foot[0] - Math.floor(decoded.width / 2),
        foot[1] + 7 - decoded.height,
        decoded.width,
        decoded.height,
      ])
      paints.push({ frame, render: pass.renderId, draw, origin, cast })
    }
    assert.equal(paints.at(-1)?.frame, terminalFrame, 'terminal patrol paint unproved')
    const terminal = paints.at(-1).cast
    assert.deepEqual(terminal.position, [original.x, original.y], 'patrol still away from home')
    assert.equal(terminal.facing, 'down', 'patrol has not turned back at the door')
    const cue = report.doorStanding
    if (report.profile === 'continuous') assert(cue, 'inn door lacks its recorded standing cue')
    if (cue) {
      assert.equal(cue.frame, terminalFrame)
      assert.equal(cue.standing.walking, false)
      assert.equal(cue.standing.stepFrame, 0)
      assert(cue.standing.atMs >= finish.atMs, 'standing cue predates the final paint')
    }
    return { spriteSha256, paints, findings: [] }
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    return {
      findings: [
        { issue: 'inn-door-patrol-native-source', scene, id: entity, frame, reason: error.message },
      ],
    }
  }
}
