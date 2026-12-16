import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { assertBoatVillageDeparture } from './boat-contract.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { assertConsecutiveRouteSteps } from './fixed-route-plan.mjs'
import {
  gameNpcRequestedFrame,
  originalSpriteNumber,
  spriteResource,
} from './game-pose-semantics.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { verifyStaticSourceExitTouch } from './source-exit-touch.mjs'

const village = 's004'
const market = 's005'
const actor = 'e83'
const actorNumber = 83
const behavior = 'legacy-002'
const stage = 'initial'
const index = 17
const originalIP = 896
const originalAuto = 'L_888'
const sourceFile = 'data/extracted/events/all.json'
const target = { scene: village, entity: actor }
const grid = ({ col, row, height }) => [col, row, height]

async function continuations(contract) {
  const bytes = await readFile(resolve(repoRoot, sourceFile))
  assert.equal(sha256(bytes), contract.hashes[sourceFile], '006 Xianglan opcode source changed')
  const table = JSON.parse(bytes).segments.find(({ name }) => name === 'all')?.commands
  const raw = table?.[originalIP]
  assert.equal(table?.[888]?.label, originalAuto, '006 Xianglan original automatic entry changed')
  assert(
    raw?.opcode === 0x11 && raw.operands.length === 3,
    '006 Xianglan original slow walk missing',
  )
  const [x, y, half] = raw.operands
  const [col, row] = canonicalPosition([x * 32 + half * 16, y * 16 + half * 8])
  const authored = contract.scenes[village].entities.find(({ id }) => id === actor)
  const move = authored.behaviors.auto[behavior].flow.stages.find(({ id }) => id === stage)?.body[
    index
  ]
  assert.deepEqual(
    move,
    { kind: 'moveEntity', target, to: { col, row, height: 0 }, speed: 'slow' },
    '006 Xianglan authored continuation differs from original slow walk',
  )
  return { raw, move, authored }
}

function nativeVillageExit(trace, report) {
  const legs = report.route.legs.filter(({ inputPlan }) => inputPlan?.id === '006:s004/e95')
  assert.equal(legs.length, 1, '006 missing unique village exit route')
  assertConsecutiveRouteSteps(trace, legs[0].replay.steps)
  const last = legs[0].replay.steps.at(-1)
  const move = trace.events.find(({ order }) => order === last?.order)
  const source = report.engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input'
  assert(
    move?.kind === 'actor' &&
      move.id === 'party' &&
      move.scene === village &&
      move.source === source &&
      last.scene === village &&
      last.source === source &&
      move.order > legs[0].startOrder &&
      move.order <= legs[0].endOrder,
    '006 missing last native village exit step',
  )
  assert.deepEqual(move.state.position, last.to, '006 village exit input receipt changed')
  const destinationIndex = trace.worldRenders.findIndex(
    ({ scene, order }) => scene === market && order > move.order,
  )
  const arrival = trace.worldRenders[destinationIndex]
  const exit = trace.worldRenders[destinationIndex - 1]
  assert(
    exit?.scene === village &&
      exit.sceneVisit === move.sceneVisit &&
      exit.order > move.order &&
      arrival.sceneVisit !== move.sceneVisit &&
      arrival.previousRenderId === exit.renderId,
    '006 no linked village exit and first native market draw',
  )
  const boundary = trace.events.find(
    ({ kind, sceneVisit, order }) =>
      kind === 'scene' &&
      sceneVisit !== move.sceneVisit &&
      order > exit.order &&
      order < arrival.order,
  )
  assert(boundary, '006 source visit closed without a native scene boundary')
  const inVisit = (event) => event.scene === village && event.sceneVisit === move.sceneVisit
  const actorState = trace.events.findLast(
    (event) =>
      event.scene === village &&
      event.kind === 'actor' &&
      event.id === actor &&
      event.order >= legs[0].startOrder &&
      event.order < boundary.order,
  )
  const draw = trace.events.findLast(
    (event) =>
      inVisit(event) &&
      event.kind === 'actor-render' &&
      event.id === actor &&
      event.renderId <= exit.renderId &&
      event.throughRenderId >= exit.renderId,
  )
  assert(
    actorState?.sceneVisit === move.sceneVisit && draw,
    '006 Xianglan missing from the outgoing native visit',
  )
  const pose = actorState.state
  assert(
    pose.position?.every(Number.isFinite) &&
      Number.isInteger(pose.frame) &&
      Number.isInteger(pose.state) &&
      Number.isInteger(pose.sprite) &&
      pose.visible === true,
    '006 Xianglan incomplete outgoing entity state',
  )
  assert.deepEqual(
    [draw.state.position, draw.state.facing, draw.state.visible],
    [pose.position, pose.facing, pose.visible],
    '006 Xianglan terminal world draw disagrees with the outgoing entity',
  )
  const lastStride = trace.events.findLast(
    (event) =>
      inVisit(event) &&
      event.kind === 'actor' &&
      event.id === actor &&
      event.order <= actorState.order &&
      event.source === (report.engine === 'game' ? 'commit:npcWalkTo' : 'commit:meta.entity.pos') &&
      event.before?.position &&
      event.state.position.some((coordinate, i) => coordinate !== event.before.position[i]),
  )
  assert(lastStride, '006 Xianglan has no native outgoing slow stride')
  const before = canonicalPosition(lastStride.before.position)
  const landed = canonicalPosition(lastStride.state.position)
  assert.deepEqual(
    [landed[0] - before[0], landed[1] - before[1]],
    [0.25, 0],
    '006 Xianglan last native slow stride is not a quarter step right',
  )
  assert.deepEqual(
    lastStride.state.position,
    pose.position,
    '006 Xianglan changed foot after the last slow stride',
  )
  const causes = trace.causes.filter((event) => inVisit(event) && event.order < boundary.order)
  return { move, exit, arrival, boundary, actorState, lastStride, draw, causes, pose, trace }
}

function originalHandoff(saved, { pose, actorState, causes }, { raw }) {
  const entity = saved?.gs?.allEventObjects?.find(({ id }) => id === actorNumber)
  const end = causes.findLast(({ actor, phase }) => actor === actorNumber && phase === 'auto-step')
  assert(entity && end, '006 Xianglan missing Game save entity or native automatic step')
  assert.deepEqual(
    [entity.x, entity.y, entity.facing, entity.sState, entity.spriteNum, entity.scriptedFrame],
    [...pose.position, pose.facing, pose.state, pose.sprite, pose.frame],
    '006 Xianglan Game outgoing entity and sealed world differ',
  )
  assert.equal(entity.sVanishTime, 0, '006 Xianglan Game saved entity is hidden')
  assert.equal(entity.nSpriteFrames, 3, '006 Xianglan Game walking layout differs')
  assert.deepEqual(
    [pose.auto, pose.autoIp, entity.autoLabel, entity.autoCursor?.ip, end.after?.ip],
    [originalAuto, originalIP, originalAuto, originalIP, originalIP],
    '006 Xianglan Game automatic cursor is outside the original slow walk',
  )
  assert(
    end.order >= actorState.order,
    '006 Xianglan Game automatic step predates last native move',
  )
  assert.deepEqual(
    [end.after?.position, end.after?.facing, end.after?.frame, end.after?.idle],
    [pose.position, pose.facing, pose.frame, entity.autoCursor.idleFrameCount],
    '006 Xianglan Game saved phase differs from the native automatic result',
  )
  assert.deepEqual(
    end.occurrence?.command,
    raw,
    '006 Xianglan Game native automatic opcode differs',
  )
  return {
    frame: gameNpcRequestedFrame(entity.nSpriteFrames, pose.frame, pose.facing),
    continuation: {
      ip: originalIP,
      autoLabel: originalAuto,
      opcode: raw,
      order: end.order,
      localFrame: pose.frame,
    },
  }
}

function reforgeTouchHold({ move, exit, lastStride, causes, pose, trace }, slot, contract) {
  const {
    claim,
    command,
    io,
    hold,
    exit: linkedExit,
  } = verifyStaticSourceExitTouch(trace, {
    scene: village,
    entity: 'e95',
    destination: market,
    landing: move,
    sceneSession: slot.slot.sceneSessionId,
    sourceScene: contract.scenes[village],
    label: '006 Xianglan village exit',
  })
  assert(
    linkedExit === exit &&
      io.order < exit.order &&
      io.tick === slot.tick &&
      slot.worldTick === exit.tick,
    '006 Xianglan lost the authored village exit command, source preparation or clock',
  )
  const worlds = trace.worldRenders.filter(
    (row) =>
      move.order < row.order && row.order <= exit.order && row.sceneVisit === move.sceneVisit,
  )
  const moments = causes.filter(({ order }) => move.order < order && order < slot.order)
  const beats = moments.filter(({ phase }) => phase === 'cadence')
  const frozen = beats.filter((beat) => beat.order > io.order)
  assert(
    frozen.length &&
      frozen.every(
        (beat) =>
          beat.frozen === true && beat.before.tick === claim.tick && beat.after.tick === claim.tick,
      ) &&
      moments.every((row) => row.entity !== actor || row.phase !== 'motion-slot-committed'),
    '006 Xianglan lacks the unchanged slot through source preparation and fade',
  )
  assert.deepEqual(
    frozen.filter(({ order }) => order < exit.order).map(({ clock }) => clock),
    worlds
      .filter(({ causalFrame }) => causalFrame?.frameId > io.clock?.frameId)
      .map(({ causalFrame }) => causalFrame),
    '006 Xianglan lost the source cadence for an actual held paint',
  )
  assert.deepEqual(
    frozen.at(-1).clock,
    slot.clock,
    '006 Xianglan slot did not release during the final frozen source frame',
  )
  const draws = trace.events.filter(
    (row) => row.kind === 'actor-render' && row.id === actor && row.sceneVisit === move.sceneVisit,
  )
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const expectedSprite = spriteResource(pose.sprite)
  assert(expectedSprite, '006 Xianglan has no authored sprite resource')
  assert(
    worlds.every((frame, i) => {
      const samples = draws.filter(
        ({ renderId, throughRenderId }) =>
          renderId <= frame.renderId && frame.renderId <= throughRenderId,
      )
      const state = samples[0]?.state
      if (samples.length !== 1) return false
      const drawn = state.drawStatus === 'drawn' && state.frameSource === 'drawn'
      const selection = drawn ? state : state.viewportCull
      const resource = resources.get(
        drawn ? state.frameResourceId : selection?.selectedFrameResourceId,
      )
      return (
        (drawn || proveReforgeEventCull({ ...frame, state }, frame, pose.frame)) &&
        selection?.resourceAssetId === expectedSprite &&
        resource?.kind === 'sprite-frame' &&
        same(selection.geometry?.worldRect.slice(2), [resource.width, resource.height]) &&
        state.visible === pose.visible &&
        same(state.position, pose.position) &&
        state.facing === pose.facing &&
        (state.frame ?? state.viewportCull?.frame) === pose.frame &&
        (i === 0 || frame.previousRenderId === worlds[i - 1].renderId)
      )
    }),
    '006 Xianglan changed pose or lost a source paint during the reserved touch',
  )
  return {
    restBeats: move.tick - lastStride.tick,
    touchHold: {
      landing: move.order,
      claim: claim.order,
      command: command.order,
      io: io.order,
      worlds: worlds.length,
      worldBeats: hold.map(({ order }) => order),
      frozenFrames: frozen.length,
    },
  }
}

function reforgeHandoff(saved, recorded, { move, authored }, contract) {
  const { pose, actorState, lastStride, exit, draw, causes } = recorded
  const script = saved?.world?.script
  const pos = script?.entityPos?.[village]?.[actor]
  const scene = saved?.sceneRuntime?.[village]
  const entity = scene?.entities?.[actor]
  const active = scene?.automatic?.[actor]?.cursor
  const binding = script?.behaviors?.entities?.[village]?.[actor]?.auto
  const gait = entity?.motion?.gait
  const savedMove = entity?.motion?.move
  assert(
    pos && entity && active && binding && gait && savedMove,
    '006 Xianglan missing Reforge sealed position, cursor, or in-flight slow walk',
  )
  assert.deepEqual(
    [grid(pos), entity.facing],
    [pose.position, pose.facing],
    '006 Xianglan Reforge outgoing entity and sealed world differ',
  )
  const state = script.entityState?.[village]?.[actor]
  const lifecycle = saved.world.entityLifecycles?.[village]?.[actor]
  assert.equal(lifecycle, undefined, '006 Xianglan has a different saved lifecycle')
  assert.equal(
    state ?? (authored.hidden ? 0 : authored.collide ? 2 : 1),
    pose.state,
    '006 Xianglan Reforge world and recorded entity state differ',
  )
  const native = pose.behavior?.auto
  assert.deepEqual(
    binding,
    native,
    '006 Xianglan saved world selection differs from outgoing entity',
  )
  assert.deepEqual(
    active,
    native?.cursor,
    '006 Xianglan scene runtime cursor differs from outgoing entity',
  )
  assert.deepEqual(
    [native.selection, active.behavior, active.at, active.resume?.frames],
    [{ kind: 'use', value: behavior }, behavior, { kind: 'stage', stage }, [{ index }]],
    '006 Xianglan Reforge automatic cursor is outside the authored slow walk',
  )
  assert.match(active.resume?.digest ?? '', /^[a-f0-9]{64}$/u, '006 Xianglan resume has no digest')
  const slot = causes.findLast(
    ({ phase, entity }) => phase === 'motion-slot-cancelled' && entity === actor,
  )
  assert(
    slot?.order > exit.order && slot.order > actorState.order,
    '006 Xianglan outgoing Reforge automatic slot release is missing',
  )
  assert.deepEqual(
    [
      slot.occurrence?.path,
      slot.occurrence?.command?.command,
      slot.slot?.source,
      slot.slot?.activationOwnerId,
    ],
    [[stage, index], move, 'auto', actor],
    '006 Xianglan native Reforge slot belongs to a different command',
  )
  // A successful slow stride schedules one rest beat. The cancellation receipt describes
  // the registered slot, so it cannot establish whether the source already spent that beat.
  const rawBeats = exit.tick - lastStride.tick
  const { restBeats, touchHold } =
    rawBeats <= 1 ? { restBeats: rawBeats } : reforgeTouchHold(recorded, slot, contract)
  assert(
    pose.frameDebug?.lastMovedWorldTick === lastStride.tick &&
      (restBeats === 0 || restBeats === 1) &&
      slot.slot.slowCadence === true,
    '006 Xianglan has no native slow-walk rest proof',
  )
  if (touchHold)
    assert.equal(slot.slot.slowRestPending, restBeats === 0, '006 Xianglan source rest bit differs')
  assert.deepEqual(
    savedMove,
    {
      owner: actor,
      to: slot.slot.to,
      speed: slot.slot.speed,
      slowRestPending: restBeats === 0,
      slowCadence: true,
    },
    '006 Xianglan Reforge saved slow-walk slot differs from the last native stride and rest beat',
  )
  assert.deepEqual(
    gait,
    { phase: pose.frameDebug?.gait, source: 'auto', owner: actor },
    '006 Xianglan Reforge saved gait differs from its outgoing pose',
  )
  assert.equal(
    originalSpriteNumber(authored.sprite),
    pose.sprite,
    '006 Xianglan Reforge sprite differs',
  )
  assert(
    Number.isSafeInteger(gait.phase) && gait.phase >= 0,
    '006 Xianglan Reforge gait has no phase',
  )
  const frame = gameNpcRequestedFrame(3, gait.phase % 4, pose.facing)
  assert.equal(pose.frame, frame, '006 Xianglan Reforge outgoing selected gait differs')
  const requested = draw.state.frame ?? draw.state.viewportCull?.frame
  assert.equal(requested, frame, '006 Xianglan Reforge final world draw selected a different gait')
  return {
    frame,
    continuation: {
      behavior,
      stage,
      index,
      cursor: active,
      command: move,
      slot: slot.order,
      previousStrideTick: lastStride.tick,
      exitTick: exit.tick,
      ...(touchHold && { touchHold }),
      gait,
      move: savedMove,
    },
  }
}

/** The positions consumed on 012 re-entry are already determined when 006 leaves the village. */
export async function proveBoatVillageHandoff(trace, report, saved, contract) {
  const cue = assertBoatVillageDeparture(trace, report)
  assert.deepEqual(report.villageDeparture, cue, '006 Xianglan native approach receipt differs')
  const native = nativeVillageExit(trace, report)
  const source = await continuations(contract)
  const { pose, move, exit, arrival, boundary, actorState, lastStride, draw } = native
  const evidence =
    report.engine === 'game'
      ? originalHandoff(saved, native, source)
      : reforgeHandoff(saved, native, source, contract)
  return {
    carry: {
      position: canonicalPosition(pose.position),
      height: report.engine === 'game' ? 0 : pose.position[2],
      facing: pose.facing,
      visible: pose.visible,
      state: pose.state,
      sprite: pose.sprite,
      frame: evidence.frame,
      movement: { to: grid(source.move.to), speed: source.move.speed },
    },
    departure: {
      cue,
      sceneVisit: move.sceneVisit,
      lastPlayerCommit: move.order,
      sourceDraw: exit.order,
      boundary: boundary.order,
      firstMarketDraw: arrival.order,
      actorState: actorState.order,
      lastActorCommit: lastStride.order,
      actorRender: draw.order,
      drawStatus: draw.state.drawStatus,
    },
    continuation: evidence.continuation,
  }
}
