import assert from 'node:assert/strict'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }
import { assertBoatRouteTerminal } from './boat-terminal-contract.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { originalSpriteNumber } from './game-pose-semantics.mjs'
import { sourcePageSteps, verifySourcePage } from './page-cycle-source.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'

const commands = original.segments[0].commands
const directions = ['down', 'left', 'up', 'right']
const leaf = (event) => event.occurrence?.command?.command

/** The dock page keeps its clock when the same entity becomes the carrier.
 * Admit only the already proved ride footpoints and actual boarding authority.
 */
function pageVoyage(trace, proof, engine, scene, id, visit) {
  if (scene !== 's005' || id !== 'e116') return null
  const events = trace.causes.filter((event) => event.scene === scene && event.sceneVisit === visit)
  if (engine === 'game') {
    const firstRide = events.find((event) => event.phase === 'command' && event.ip === 1516)
    if (!firstRide) return null
    const voyage = assertBoatRouteTerminal(trace, 'game', {
      startOrder: firstRide.order - 1,
      endOrder: trace.renderScope.throughOrder,
    })
    return { runId: firstRide.runId, positions: voyage.steps }
  }
  const run = events.find(
    (event) =>
      event.phase === 'run-started' &&
      event.author?.kind === 'entity-behavior' &&
      event.author.entity === id &&
      event.author.channel === 'trigger' &&
      event.author.behavior === 'legacy-001',
  )
  if (!run) return null
  const routes = proof.motion.filter(
    (route) =>
      route.scene === scene &&
      route.sceneVisit === visit &&
      route.actor === id &&
      route.registration.runId === run.runId &&
      leaf(route.registration)?.kind === 'ride',
  )
  assert(routes.length, 'dock carrier lacks independently checked ride positions')
  const first = routes[0].registration
  const firstRide = events.find(
    (event) =>
      event.phase === 'command' &&
      event.runId === run.runId &&
      event.occurrence?.id === first.occurrence.id,
  )
  assert(firstRide, 'dock carrier lacks the physical ride command')
  const claim = events.find(
    (event) =>
      event.phase === 'authority-changed' &&
      event.actor === id &&
      event.after?.kind === 'script' &&
      event.before === null &&
      event.order > firstRide.order &&
      event.order < first.order,
  )
  assert(
    claim && claim.clock?.frameId === firstRide.clock?.frameId,
    'dock carrier lacks its boarding authority',
  )
  const release = events.find(
    (event) =>
      event.phase === 'authority-changed' &&
      event.actor === id &&
      event.after === null &&
      event.order > routes.at(-1).end,
  )
  assert(release, 'dock carrier did not release boarding authority')
  const positions = routes.flatMap((route) =>
    route.commits.map((commit) => ({
      order: commit.order,
      position: canonicalPosition(commit.to),
    })),
  )
  assert(positions.length, 'dock carrier lacks independently checked ride positions')
  return { runId: run.runId, positions, claim: firstRide.order, release: release.order }
}

function pageDefinition(scene, id) {
  const entity = canonicalScenes[scene].entities.find((entry) => entry.id === id),
    meta = objects.eventObjects.find((entry) => `e${entry.id}` === id),
    sprite = entity && sprites.find((entry) => entry.id === entity.sprite),
    page = entity?.pages?.[0],
    binding = page?.animation,
    action = binding && sprite?.poses?.[binding.action]
  assert(entity && meta && sprite && page && binding && action, 'page cycle definition unsupported')
  const source = sourcePageSteps(meta)
  assert.equal(entity.pages.length, 1, 'page cycle has unproved page transitions')
  assert.equal(page.id, entity.initialPage)
  assert(!entity.behaviors?.auto, 'page cycle also has a behavior writer')
  assert.equal(sprite.layout.kind, 'static')
  assert.equal(originalSpriteNumber(entity.sprite), meta.spriteNum)
  assert.equal(binding.sprite, entity.sprite)
  assert.equal(binding.loop, true)
  assert.equal(binding.startAtMs ?? 0, 0)
  assert.equal(action.loopFrom, 0)
  assert.deepEqual(action.steps, source.steps, 'page cycle source/action steps differ')

  return { scene, id, entity, meta, source, binding, action }
}

function checkPageWriters(
  trace,
  engine,
  { scene, id, meta, source },
  { visit, ready, voyage, boarding },
) {
  for (const event of trace.causes.filter(
    (event) => event.scene === scene && event.sceneVisit === visit && event.order > ready.order,
  )) {
    if (event.phase === 'authority-changed' && event.actor === id)
      assert(
        voyage && (boarding(event) || [voyage.claim, voyage.release].includes(event.order)),
        'page cycle has an unrelated authority change',
      )
    if (event.phase !== 'command') continue
    if (engine === 'game' && event.actor === meta.id) {
      assert.deepEqual(event.command, commands[event.ip])
      assert(
        (source.domain.has(event.ip) && event.channel === 'auto') ||
          (voyage && event.runId === voyage.runId && event.channel === 'trigger'),
        'page cycle has a foreground source writer',
      )
    } else if (engine === 'reforge') {
      const command = leaf(event),
        addressed = [command?.target, ...(command?.riders ?? []).map((rider) => rider.target)]
      const editsPagePose =
        ['setEntityFrame', 'setEntityFacing', 'animEntity', 'selectEntityPage'].includes(
          command?.kind,
        ) &&
        !(
          command.target?.scene &&
          command.target?.entity &&
          (command.target.scene !== scene || command.target.entity !== id)
        )
      const enablesBoarding =
        voyage &&
        event.order < voyage.claim &&
        event.occurrence?.self?.entity === 'e123' &&
        (command?.kind === 'setEntityTriggerActivation' ||
          (command?.kind === 'selectEntityBehavior' &&
            command.channel === 'trigger' &&
            command.selection?.kind === 'use' &&
            command.selection.value === 'legacy-001'))
      assert(
        (!addressed.some((target) => target?.scene === scene && target.entity === id) &&
          event.occurrence?.self?.entity !== id) ||
          enablesBoarding ||
          (voyage && event.runId === voyage.runId && !editsPagePose),
        'page cycle has an authored script writer',
      )
    }
  }
}

function pageVisit(trace, engine, definition, proof, { renders, states }) {
  const { scene, id, entity, meta } = definition
  const draws = renders(trace, id, scene)
  assert(draws.length, 'page cycle needs actual renders')
  const actors = engine === 'game' ? proof.gamePresentation : proof.presentation.actors
  const coverage = actors.find((actor) => actor.id === id),
    visits = [...new Set(draws.map((draw) => draw.sceneVisit))],
    visit = visits[0],
    observations = states(trace, id, scene).filter((event) => event.sceneVisit === visit),
    ready = trace.events.find(
      (event) =>
        event.kind === 'scene-lifecycle' &&
        event.phase === 'ready' &&
        event.scene === scene &&
        event.sceneVisit === visit &&
        event.order < draws[0].order,
    ),
    seed = ready && observations.findLast((event) => event.order < ready.order),
    expected = {
      position: canonicalPosition([meta.x, meta.y]),
      facing: directions[meta.direction],
      visible: true,
      state: meta.sState,
      sprite: meta.spriteNum,
    }
  assert(visits.length === 1, 'page cycle needs a complete single visit')
  assert.equal(coverage?.draws, draws.length, 'page cycle draw coverage incomplete')
  assert(ready && seed, 'page cycle initial state lacks real ready commit and latest observation')
  assert.deepEqual([entity.pos.col, entity.pos.row], expected.position)
  assert.equal(entity.facing ?? 'down', expected.facing)
  const voyage = pageVoyage(trace, proof, engine, scene, id, visit)
  const boarding = (event) => voyage?.claim < event.order && event.order < voyage.release
  for (const event of observations) {
    assert.deepEqual(
      {
        position: canonicalPosition(event.state.position),
        facing: event.state.facing,
        visible: event.state.visible,
        state: event.state.state,
        sprite: event.state.sprite,
      },
      {
        ...expected,
        position:
          voyage?.positions.findLast((step) => step.order <= event.order)?.position ??
          expected.position,
      },
      'page cycle changed non-frame state',
    )
    if (engine === 'reforge') {
      const debug = event.state.frameDebug
      assert(
        debug && (debug.authority === 'world' || (boarding(event) && debug.authority === 'script')),
        'page cycle has an unrelated authority writer',
      )
      for (const field of ['override', 'gait', 'explicit']) assert.equal(debug[field], null)
    }
  }
  const world = trace.worldRenders.filter(
    (event) => event.scene === scene && event.sceneVisit === visit && event.order > ready.order,
  )
  assert.deepEqual(
    draws.map(({ renderId }) => renderId),
    world.map(({ renderId }) => renderId),
    'page cycle omitted or duplicated a world draw',
  )

  checkPageWriters(trace, engine, definition, { visit, ready, voyage, boarding })
  return { draws, observations, visit, world, seed, voyage, boarding }
}

function verifyAuthoredPage(
  trace,
  { scene, id, binding, action },
  { draws, observations, visit, world, seed, boarding },
  actions,
) {
  const installation = trace.causes.findLast(
      (event) =>
        event.phase === 'action-installed' &&
        event.scene === scene &&
        event.sceneVisit === visit &&
        event.order < draws[0].order &&
        event.installed.some((entry) => entry.entity === id),
    ),
    installedAction = installation?.installed.find((entry) => entry.entity === id).base,
    trackId = installedAction?.trackId,
    selection = actions.outputs.find(
      (event) =>
        event.phase === 'action-selected' &&
        event.trackId === trackId &&
        event.sceneVisit === visit,
    ),
    gates = trace.causes.filter(
      (event) => event.phase === 'action-gate' && event.trackId === trackId,
    ),
    advances = actions.outputs.filter((event) => event.trackId === trackId && event.state)
  assert(installation && trackId && selection, 'page cycle lacks actual install/selection')
  assert.equal(selection.trackId, trackId)
  assert.equal(selection.slot, 'base')
  assert(selection.order < draws[0].order)
  assert.deepEqual(actions.tracks.get(trackId).state.binding, binding)
  assert.equal(
    seed.state.frameDebug.action,
    action.steps[installedAction.state.stepIndex].frame,
    'page cycle materialized the wrong authored frame',
  )
  assert(
    gates.length && advances.length === gates.filter((gate) => !gate.paused).length,
    'page cycle advance coverage missing',
  )
  for (const gate of gates) {
    assert.equal(gate.sceneVisit, visit)
    assert.equal(gate.scene, scene)
    assert.equal(gate.entity, id)
    assert(!gate.inputs.held || boarding(gate), 'unrelated page cycle lost world authority')
    assert.equal(gate.inputs.ownerHeld, false)
    assert.equal(
      gate.paused,
      gate.inputs.sourceExitHeld === true || gate.inputs.entryHeld === true || gate.inputs.held,
      'unrelated page cycle was frozen',
    )
  }
  for (const [index, draw] of draws.entries()) {
    assert.equal(draw.renderId, world[index].renderId)
    const input = actions.frames.find((frame) => frame.order === world[index].order)
    assert(input && input.scene === scene && input.sceneVisit === visit)
    const expectedFrame = input.frames[id],
      observation = observations.findLast((event) => event.order < draw.order)
    assert.equal(
      observation?.state.frameDebug.action,
      expectedFrame,
      'page cycle action input differs from the actual clock',
    )
    // Before the render call the actor cache can still hold the previous selection.
    // The current draw or its verified renderer rejection proves this pass's selected frame.
    if (draw.drawStatus === 'drawn')
      assert.equal(draw.frame, expectedFrame, 'page cycle has the wrong actual drawn frame')
    else
      assert(
        proveReforgeEventCull(draw, world[index], expectedFrame),
        'page cycle lacks its actual selected frame and viewport rejection',
      )
  }

  return {
    sceneVisit: visit,
    installation: installation.order,
    selection: selection.order,
    trackId,
    advances: advances.length,
  }
}

function verifyPageCycle(game, reforge, scene, id, proof, access) {
  const definition = pageDefinition(scene, id)
  const { source, meta } = definition
  const native = pageVisit(game, 'game', definition, proof, access)
  const sourceExecution = verifySourcePage(
    game,
    proof.gameCycles,
    { scene, id, source, meta, visit: native.visit, seed: native.seed, draws: native.draws },
    access,
  )
  const authored = pageVisit(reforge, 'reforge', definition, proof, access)
  const playback = verifyAuthoredPage(reforge, definition, authored, proof.actions)
  const orders = (voyage) => voyage.positions.map((step) => step.order)
  return {
    scene,
    entity: id,
    sourceEntry: source.entry,
    steps: source.steps,

    gameDraws: native.draws.length,
    reforgeDraws: authored.draws.length,
    ...playback,
    sourceExecution,
    ...(native.voyage && authored.voyage
      ? { voyageMovements: { game: orders(native.voyage), reforge: orders(authored.voyage) } }
      : {}),
  }
}

/** Each engine's full pose/action oracle is a prerequisite, never a frame-domain waiver. */
export function pageCycleProgressCertificates(game, reforge, participants, proof, access) {
  const proved = [],
    declined = []
  for (const { scene, entity } of participants) {
    const definition = canonicalScenes[scene]?.entities.find((entry) => entry.id === entity)
    if (!definition?.pages?.some((page) => page.animation)) continue
    try {
      proved.push(verifyPageCycle(game, reforge, scene, entity, proof, access))
    } catch (error) {
      if (error?.code !== 'ERR_ASSERTION') throw error
      declined.push({ scene, entity, reason: error.message })
    }
  }
  return { proved, declined }
}
