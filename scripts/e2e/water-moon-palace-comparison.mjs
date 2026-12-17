import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { recompareBoundStory } from './bound-story-comparison.mjs'
import { readBoundStoryRecording } from './bound-story-recording.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { islandInventory, verifyIslandStop } from './fairy-island-world.mjs'
import { assertConsecutiveRouteSteps } from './fixed-route-plan.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { compareStoryWorldResources } from './story-world-draw-resources.mjs'
import { assertWaterMoonPalaceGameTrace } from './water-moon-palace-game-observer.mjs'
import { assertWaterMoonPalaceGameStory } from './water-moon-palace-game-oracle.mjs'
import { verifyWaterMoonPalaceReforgeTrace } from './water-moon-palace-reforge-trace.mjs'
import { waterMoonPalaceRoutes } from './water-moon-palace-route.mjs'

const touchDialogues = new Map([
  ['palace-exterior-to-linger-guide', 'e270'],
  ['bath-water-to-linger-medicine', 'e342'],
])

function routeEndsInDialogue({ trace, engine, plan, startOrder, endOrder }) {
  const target = touchDialogues.get(plan.id)
  assert(target, `missing dialogue caller for ${plan.id}`)
  const between = ({ order }) => startOrder < order && order <= endOrder
  return engine === 'game'
    ? trace.events.some(
        (event) =>
          between(event) && event.kind === 'cursor' && `e${event.cursor?.owner}` === target,
      )
    : trace.causes.some(
        (event) =>
          between(event) &&
          event.phase === 'run-started' &&
          event.author?.scene === plan.completion.scene &&
          event.author?.entity === target,
      )
}

function nativeReady(trace, engine, party, endOrder, nextMove) {
  const sameVisit = (event) => event.scene === party.scene && event.sceneVisit === party.sceneVisit
  if (engine === 'game')
    return (
      party.ready === true ||
      trace.events.some(
        (event) =>
          sameVisit(event) &&
          party.order <= event.order &&
          event.order <= endOrder &&
          event.kind === 'ready',
      )
    )
  const controls = trace.events.filter((event) => sameVisit(event) && event.kind === 'control')
  if (controls.findLast(({ order }) => order <= endOrder)?.state === true) return true
  // A portal's settled position can be sampled before the next causal control receipt.
  const nextTrigger = trace.causes.find(
    (event) =>
      sameVisit(event) &&
      event.order > endOrder &&
      event.phase === 'run-started' &&
      event.author?.channel === 'trigger',
  )
  const before = Math.min(nextMove?.order ?? Infinity, nextTrigger?.order ?? Infinity)
  const first = controls.find(({ order }) => order > endOrder)
  return first?.state === true && first.order < before
}

export function measureWaterMoonPalaceRoute({ report, trace }) {
  const { engine } = report
  const game = engine === 'game'
  const routes = waterMoonPalaceRoutes(engine)
  const plans = Object.values(routes)
  const { legs, inputs } = report.route
  assert.equal(legs.length, plans.length, '010 route leg count changed')
  assert.equal(new Set(legs.map(({ phase }) => phase)).size, legs.length)
  assert.deepEqual(
    report.actions.filter(({ routeId }) => routeId),
    inputs,
    '010 route lost dispatch receipts',
  )
  const arrows = trace.inputs.filter(
    ({ key, order }) => key.startsWith('Arrow') && order > legs[0].startOrder,
  )
  assert(
    arrows.every(({ repeat }) => !repeat),
    '010 contains keyboard auto-repeat',
  )
  assert.deepEqual(
    arrows.map(({ type, key }) => [type, key]),
    inputs.map(({ kind, key }) => [`key${kind}`, key]),
    '010 native direction keys differ from dispatches',
  )

  const source = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = trace.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'party' &&
      event.source === source &&
      event.before?.position.some((value, index) => value !== event.state.position[index]),
  )
  assert.equal(
    moves.length,
    plans.reduce((count, plan) => count + plan.steps.length, 0),
    '010 player moves escaped the fixed legs',
  )

  return legs.map((leg, index) => {
    const { startOrder, endOrder, inputPlan } = leg
    const plan = plans[index]
    assert.deepEqual(inputPlan, plan, '010 used another input plan')
    assert.equal(leg.scene, plan.steps[0].scene)
    assert(
      startOrder < endOrder && (index === 0 || legs[index - 1].endOrder <= startOrder),
      '010 leg evidence windows overlap',
    )
    const lastParty = trace.events.findLast(
      (event) => event.order <= endOrder && event.kind === 'actor' && event.id === 'party',
    )
    assert.equal(lastParty?.scene, plan.completion.scene)
    assert.deepEqual(lastParty.state.position, plan.completion.position)
    const dialogue = plan.completion.mode === 'dialogue'
    if (dialogue)
      assert(routeEndsInDialogue({ trace, engine, plan, startOrder, endOrder }), plan.id)
    else {
      const nextMove = moves.find(({ order }) => order > endOrder)
      assert(
        nativeReady(trace, engine, lastParty, endOrder, nextMove),
        `${plan.id} did not return control`,
      )
    }
    const replay = committedRouteReceipt({
      id: leg.replay.id,
      engine,
      trace,
      startOrder,
      endOrder,
      scene: leg.scene,
      end: game
        ? {
            scene: Number(lastParty.scene.slice(1)) + 1,
            position: lastParty.state.position,
            dialog: dialogue,
          }
        : { scene: lastParty.scene, position: lastParty.state.position, runtime: { dialogue } },
      ready: !dialogue,
      inputCount: inputs.filter(({ phase }) => phase === leg.phase).length,
    })
    assert.deepEqual(replay, leg.replay)
    assert.deepEqual(replay.completion, plan.completion)
    assert.deepEqual(
      replay.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
      `${plan.id} native route diverged`,
    )
    // A pause on the approach to e342 resets the stride before the landing paint.
    if (plan.id === routes.linger.id) assertConsecutiveRouteSteps(trace, replay.steps)
    for (const { key, order } of replay.steps) {
      const active = arrows.findLast((event) => event.order < order)
      assert(active?.type === 'keydown' && active.key === key, `unbound 010 walk at ${order}`)
    }
    return {
      id: plan.id,
      steps: replay.steps.map(({ key, from, to }) => ({
        key,
        from: continuousGrid(from, engine),
        to: continuousGrid(to, engine),
      })),
      completion: {
        ...replay.completion,
        position: continuousGrid(replay.completion.position, engine),
      },
    }
  })
}

async function readRecording(path, engine) {
  const game = engine === 'game'
  const result = await readBoundStoryRecording({
    path,
    engine,
    fragment: '010',
    readTrace: game ? readEvidenceArtifact : readLongEvidenceArtifact,
    assertTrace: game ? assertWaterMoonPalaceGameTrace : assertErrandCollector,
  })
  const { report } = result
  assert.equal(report.dependencies.definition.packageName, engine)
  assert.equal(report.dependencies.definition.entry, `scripts/e2e/water-moon-palace-${engine}.mjs`)
  assert.equal(
    report.dependencies.definition.traceConfig,
    game
      ? 'scripts/e2e/fairy-island-pool-game.config.mts'
      : 'scripts/e2e/water-moon-palace-reforge.config.mjs',
  )
  return result
}

function normalizeDraws(draws, engine) {
  return draws.map(({ position, facing, frame }) => ({
    position: continuousGrid(position, engine),
    facing,
    frame,
  }))
}

function repeatGuidePaint(trace, previous, current) {
  if (
    previous.tick !== current.tick ||
    previous.sceneVisit !== current.sceneVisit ||
    previous.throughRenderId + 1 !== current.renderId
  )
    return false
  const { drawOrder: beforeRank, ...beforePose } = previous.state
  const { drawOrder: afterRank, ...afterPose } = current.state
  if (
    !Number.isSafeInteger(beforeRank) ||
    !Number.isSafeInteger(afterRank) ||
    !same(beforePose, afterPose)
  )
    return false
  const before = trace.worldRenders.find(({ renderId }) => renderId === previous.throughRenderId)
  const after = trace.worldRenders.find(({ renderId }) => renderId === current.renderId)
  if (
    before?.tick !== previous.tick ||
    after?.tick !== current.tick ||
    before.sceneVisit !== previous.sceneVisit ||
    after.sceneVisit !== current.sceneVisit ||
    after.previousRenderId !== before.renderId ||
    !same(before.view, after.view)
  )
    return false

  // Static depth is unchanged at this camera. Account for the changed rank with
  // actual actor blits and retain any actor whose pixels could cover the guide.
  const [x, y, width, height] = beforePose.geometry.worldRect
  const overlapsGuide = ({ geometry }) => {
    const [left, top, w, h] = geometry.worldRect
    return x < left + w && left < x + width && y < top + h && top < y + height
  }
  const actors = (frame) =>
    new Map(
      trace.events
        .filter(
          (row) =>
            row.kind === 'actor-render' &&
            row.id !== 'e270' &&
            row.sceneVisit === frame.sceneVisit &&
            row.state.drawStatus === 'drawn' &&
            row.renderId <= frame.renderId &&
            frame.renderId <= row.throughRenderId,
        )
        .map(({ id, state }) => [id, state]),
    )
  const beforeCast = actors(before)
  const afterCast = actors(after)
  const reordered = []
  let rankChange = 0
  for (const id of new Set([...beforeCast.keys(), ...afterCast.keys()])) {
    const old = beforeCast.get(id)
    const next = afterCast.get(id)
    const oldDrawnBefore = old !== undefined && old.drawOrder < beforeRank
    const nextDrawnBefore = next !== undefined && next.drawOrder < afterRank
    if ((old && overlapsGuide(old)) || (next && overlapsGuide(next))) {
      if (!old || !next || oldDrawnBefore !== nextDrawnBefore) return false
      const { drawOrder: _oldOrder, ...oldPose } = old
      const { drawOrder: _nextOrder, ...nextPose } = next
      if (!same(oldPose, nextPose)) return false
    }
    if (oldDrawnBefore !== nextDrawnBefore) reordered.push(id)
    rankChange += Number(nextDrawnBefore) - Number(oldDrawnBefore)
  }
  return rankChange === afterRank - beforeRank
    ? { tick: current.tick, renders: [before.renderId, after.renderId], reordered }
    : false
}

export function compareWaterMoonPalaceGuide(game, reforge, gameGuide, reforgeGuide) {
  const moves = (trace, source, endOrder) =>
    trace.events.filter(
      (event) =>
        event.kind === 'actor' &&
        event.id === 'e270' &&
        event.scene === 's019' &&
        event.source === source &&
        event.order < endOrder &&
        event.before?.position.some((value, index) => value !== event.state.position[index]),
    )
  const left = moves(game, 'commit:npcWalkTo', gameGuide.departure.order)
  const right = moves(reforge, 'commit:meta.entity.pos', reforgeGuide.departure.order)
  const path = (steps, engine) =>
    steps.map(({ state, tick }) => ({
      position: continuousGrid(state.position, engine),
      tick: tick - steps[0].tick,
    }))
  const nativePath = path(left, 'game')
  assert.deepEqual(
    nativePath,
    Array.from({ length: 14 }, (_, tick) => ({ position: [77, 23 - (tick + 1) * 0.375], tick })),
    'original guide did not take fourteen fixed steps',
  )
  assert.deepEqual(path(right, 'reforge'), nativePath, 's019/e270 native guide path diverged')
  const drawnGame = normalizeDraws(
    gameGuide.walkDraws.map(({ actors }) => actors.e270),
    'game',
  )
  const guidePaint = []
  const repeatedPaint = []
  for (const [index, draw] of reforgeGuide.walkDraws.entries()) {
    const repeated = index > 0 && repeatGuidePaint(reforge, reforgeGuide.walkDraws[index - 1], draw)
    if (repeated) repeatedPaint.push(repeated)
    else guidePaint.push(draw.state)
  }
  const drawnReforge = normalizeDraws(guidePaint, 'reforge')
  assert.equal(drawnGame.length, 13, 'Game must hide the guide on the fourteenth step')
  assert.deepEqual(drawnReforge, drawnGame, 's019/e270 guide drawings differ')

  const gameSlots = game.events.filter(
    ({ kind, scene }) => kind === 'dialogue-draw' && scene === 's019',
  )
  const gameCleared = gameSlots.findLast(({ order }) => order < left[0].order)
  assert.deepEqual(gameCleared?.slots, [], 'Game guide walked over the previous dialogue')
  const reforgeDraws = new Map(
    reforge.causes
      .filter(({ phase }) => phase === 'dialogue-presentation')
      .map((draw) => [draw.renderId, draw]),
  )
  for (const draw of reforgeGuide.walkDraws)
    assert.deepEqual(
      reforgeDraws.get(draw.renderId)?.slots,
      [],
      'Reforge guide walked over the previous dialogue',
    )
  const departedGame = game.events.find(
    ({ kind, order }) => kind === 'world-draw' && order > gameGuide.departure.order,
  )
  const departedReforge = reforge.events.find(
    ({ kind, order, id }) =>
      kind === 'actor-render' && order > reforgeGuide.departure.order && id === 'e270',
  )
  assert(departedGame && !departedGame.actors.e270, 'Game kept drawing Zhao Ling’er')
  assert.equal(departedReforge?.state.drawStatus, 'not-drawn', 'Reforge kept drawing Zhao Ling’er')
  for (const [steps, guide, engine] of [
    [left, gameGuide, 'game'],
    [right, reforgeGuide, 'reforge'],
  ]) {
    assert.equal(guide.departure.tick, steps.at(-1).tick)
    assert.equal(guide.departure.state.facing, 'up')
    assert.deepEqual(continuousGrid(guide.departure.state.position, engine), [77, 17.75])
  }
  return {
    status: 'proved',
    path: nativePath,
    drawings: drawnGame,
    game: {
      steps: left.map(({ order }) => order),
      cleared: gameCleared.order,
      departed: departedGame.order,
    },
    reforge: {
      steps: right.map(({ order }) => order),
      cleared: reforgeDraws.get(reforgeGuide.walkDraws[0].renderId).order,
      departed: departedReforge.order,
      repeatedPaint,
    },
  }
}

function gamePages(trace, { start, end }) {
  const pages = new Map()
  for (const draw of trace.events) {
    if (draw.kind !== 'dialogue-draw' || draw.order <= start.order || draw.order >= end.order)
      continue
    const active = draw.slots.find(
      (slot) => slot.active && slot.cursor?.owner === start.cursor.owner,
    )
    if (active) pages.set(active.page, draw)
  }
  return [...pages.values()]
}

function compareStoryCutovers(game, reforge) {
  const gameSlots = game.trace.events.filter(({ kind }) => kind === 'dialogue-draw')
  const reforgeSlots = new Map(
    reforge.trace.causes
      .filter(({ phase }) => phase === 'dialogue-presentation')
      .map((draw) => [draw.renderId, draw]),
  )
  const afterGameRender = ({ renderId, sceneVisit }) =>
    gameSlots.findLast((row) => row.renderId <= renderId && row.sceneVisit === sceneVisit)
  const [gameFirst, gameSecond] = gamePages(game.trace, game.story.guide)
  const [reforgeFirst, reforgeSecond] = reforge.story.guide.pages
  const gameTurn = game.trace.events.find(
    (draw) =>
      gameFirst.order < draw.order &&
      draw.order < gameSecond.order &&
      draw.kind === 'world-draw' &&
      draw.actors.e270?.facing === 'right',
  )
  const reforgeTurn = reforge.trace.events.find(
    (draw) =>
      reforgeFirst.drawOrder < draw.order &&
      draw.order < reforgeSecond.drawOrder &&
      draw.kind === 'actor-render' &&
      draw.id === 'e270' &&
      draw.state.drawStatus === 'drawn' &&
      draw.state.facing === 'right',
  )
  assert(gameTurn && reforgeTurn, 's019/e270 must draw the glance before turning toward the palace')
  assert.deepEqual(
    normalizeDraws([reforgeTurn.state], 'reforge'),
    normalizeDraws([gameTurn.actors.e270], 'game'),
    's019/e270 drawn glance differs',
  )
  assert.deepEqual(afterGameRender(gameTurn)?.slots, [])
  const turnFrames = reforge.trace.worldRenders.filter(
    ({ renderId }) => reforgeTurn.renderId <= renderId && renderId <= reforgeTurn.throughRenderId,
  )
  assert(turnFrames.length, 'missing Reforge world paints for the glance')
  for (const draw of turnFrames) assert.deepEqual(reforgeSlots.get(draw.renderId)?.slots, [])
  const gameAfterGate = game.trace.events.find(
    ({ kind, order }) => kind === 'world-draw' && order > game.story.pellet.openedExit.order,
  )
  const reforgeAfterGate = reforge.trace.worldRenders.find(
    ({ order }) => order > reforge.story.pellet.gateOrder,
  )
  assert(gameAfterGate && reforgeAfterGate, 'next story gate has no subsequent real world draw')
  assert.deepEqual(afterGameRender(gameAfterGate)?.slots, [])
  assert.deepEqual(reforgeSlots.get(reforgeAfterGate.renderId)?.slots, [])
  return {
    guideGlance: {
      game: gameTurn.order,
      reforge: reforgeTurn.order,
      frame: gameTurn.actors.e270.frame,
    },
    nextStoryGate: { game: gameAfterGate.order, reforge: reforgeAfterGate.order },
  }
}

function comparePages(game, reforge) {
  return ['guide', 'water', 'pellet'].map((story) => {
    const left = gamePages(game.trace, game.story[story])
    const right = reforge.story[story].pages
    const sorted = (slots) => slots.sort((a, b) => a.slot.localeCompare(b.slot))
    const text = (value) => value.replaceAll('\n', '')
    assert.deepEqual(
      right.map(({ slots }) =>
        sorted(
          slots.map(({ slot, active, speaker, portraitAsset, visibleText }) => ({
            slot,
            active,
            speaker: speaker?.replace(/^spk\./u, '') ?? null,
            portrait: portraitAsset ? Number(portraitAsset.split('.').at(-1)) : null,
            text: text(visibleText),
          })),
        ),
      ),
      left.map(({ slots }) =>
        sorted(
          slots.map(({ slot, active, title, portrait, text: visibleText }) => ({
            slot,
            active,
            speaker: title?.replace(/∶$/u, '') ?? null,
            portrait,
            text: text(visibleText),
          })),
        ),
      ),
      `010 ${story} visible dialogue differs`,
    )
    return {
      story,
      game: left.map(({ order }) => order),
      reforge: right.map(({ drawOrder }) => drawOrder),
    }
  })
}

function compareChest(game, reforge) {
  const draws = reforge.trace.causes.filter(({ phase }) => phase === 'dialogue-presentation')
  const enters = reforge.trace.inputs.filter(
    ({ type, key }) => type === 'keydown' && key === 'Enter',
  )
  return game.story.chest.visits.map(({ narration, start, end }, index) => {
    const { pages, ready, start: reforgeStart, end: reforgeEnd } = reforge.story.chest.visits[index]
    const before = reforge.story.chest.visits[index - 1]?.end ?? reforge.story.portals[1].order
    const input = enters.filter(({ order }) => before < order && order < reforgeEnd)
    assert.equal(input.length, 1, `chest search ${index + 1} required a second confirmation`)
    assert(input[0].order < reforgeStart && !input[0].repeat)
    const shown = draws.find(({ order }) => order === pages[0].drawOrder)
    const cleared = draws.find(
      ({ order, sceneVisit, slots }) =>
        order > shown.order && sceneVisit === shown.sceneVisit && slots.length === 0,
    )
    assert(cleared && cleared.order <= ready.clearDraw, 'missing actual cleared chest narration')
    assert.deepEqual(
      shown.slots.map(({ slot, visibleText }) => [slot, visibleText]),
      narration.slots.map(({ slot, text }) => [slot, text]),
      `chest narration ${index + 1} differs`,
    )
    const gameClear = game.trace.events.find(
      (draw) =>
        draw.kind === 'dialogue-draw' &&
        draw.sceneVisit === narration.sceneVisit &&
        draw.order > narration.order &&
        draw.slots.length === 0,
    )
    assert(gameClear, 'missing Game chest narration end')
    assert.equal(gameClear.tick - narration.tick, 14)
    const gameMs = gameClear.atMs - narration.atMs
    const reforgeMs = cleared.atMs - shown.atMs
    assert(
      Math.abs(reforgeMs - gameMs) <= 100,
      `chest narration ${index + 1} duration differs: Game ${gameMs}ms, Reforge ${reforgeMs}ms`,
    )
    return {
      search: index + 1,
      game: {
        start: start.order,
        end: end.order,
        shown: narration.order,
        cleared: gameClear.order,
        ms: gameMs,
      },
      reforge: {
        start: reforgeStart,
        input: input[0].order,
        shown: shown.order,
        cleared: cleared.order,
        ms: reforgeMs,
      },
    }
  })
}

function palaceWorldPaints(trace, engine, scene) {
  const frames =
    engine === 'game'
      ? trace.events.filter(({ kind }) => kind === 'world-draw')
      : trace.worldRenders
  return frames.filter((frame) => frame.scene === scene)
}

function palacePaintedActor(trace, engine, frame, id) {
  const pose =
    engine === 'game'
      ? frame.actors[id]
      : trace.events.find(
          (event) =>
            event.kind === 'actor-render' &&
            event.id === id &&
            event.scene === frame.scene &&
            event.sceneVisit === frame.sceneVisit &&
            event.state.drawStatus === 'drawn' &&
            event.renderId <= frame.renderId &&
            frame.renderId <= (event.throughRenderId ?? event.renderId),
        )?.state
  assert(pose, `${engine} ${frame.scene}/${id} missing actual paint at order ${frame.order}`)
  return normalizeDraws([pose], engine)[0]
}

function palaceTouchPaints({ trace, report }, routeId, beforeActor, afterActor) {
  const { engine } = report
  const actorId = touchDialogues.get(routeId)
  const leg = report.route.legs.find(({ inputPlan }) => inputPlan.id === routeId)
  assert(leg, `${engine} missing 010 leg ${routeId}`)
  const commit = leg.replay.steps.at(-1)
  const step = trace.events.find(({ order }) => order === commit.order)
  assert(step?.kind === 'actor' && step.id === 'party' && step.source === commit.source)
  assert.equal(step.scene, commit.scene)
  assert.deepEqual(step.state.position, leg.inputPlan.completion.position)
  const target = continuousGrid(step.state.position, engine)
  const label = `${engine} ${step.scene}/${actorId}`
  const frames = palaceWorldPaints(trace, engine, step.scene).filter(
    ({ order, sceneVisit }) => step.order < order && sceneVisit === step.sceneVisit,
  )
  const paint = (frame) => ({
    party: palacePaintedActor(trace, engine, frame, 'party'),
    actor: palacePaintedActor(trace, engine, frame, actorId),
    camera: frame.camera ?? frame.view?.camera,
  })
  const [landing, ...later] = frames
  assert(landing, `${label} missing touch landing paint`)
  const first = paint(landing)
  assert.deepEqual(first.party.position, target, `${label} wrong landing footpoint`)
  assert.deepEqual(first.actor, beforeActor, `${label} missing old pose at landing`)
  const turned = later.find((frame) => !same(paint(frame), first))
  assert(turned, `${label} missing following paint`)
  const second = paint(turned)
  assert.deepEqual(second.party.position, target, `${label} moved while turning`)
  assert.deepEqual(second.actor, afterActor, `${label} wrong actor pose at following paint`)
  assert.equal(turned.tick - landing.tick, 1, `${label} did not turn on the next world beat`)
  const sample = ({ order, tick, atMs }, pose) => ({ order, tick, atMs, pose })
  return {
    commit: step.order,
    landing: sample(landing, first),
    turn: sample(turned, second),
    durationMs: turned.atMs - landing.atMs,
  }
}

function comparePalaceTouchLanding(game, reforge, routeId, beforeActor, afterActor) {
  const left = palaceTouchPaints(game, routeId, beforeActor, afterActor)
  const right = palaceTouchPaints(reforge, routeId, beforeActor, afterActor)
  const differences = ['landing', 'turn'].filter(
    (field) => !same(left[field].pose, right[field].pose),
  )
  const actor = touchDialogues.get(routeId)
  const findings = differences.map((field) => ({
    type: 'palace-touch-paint',
    actor,
    field,
    game: left[field],
    reforge: right[field],
  }))
  if (Math.abs(left.durationMs - right.durationMs) > 32)
    findings.push({
      type: 'palace-touch-paint',
      actor,
      field: 'durationMs',
      game: left.durationMs,
      reforge: right.durationMs,
    })
  return { game: left, reforge: right, findings }
}

const medicineBefore = { position: [95, 23], facing: 'up', frame: 6 }
const medicineAfter = { position: [95, 23], facing: 'down', frame: 0 }

export function compareWaterMoonPalaceMedicineFacing(
  game,
  reforge,
  landing = comparePalaceTouchLanding(
    game,
    reforge,
    'bath-water-to-linger-medicine',
    medicineBefore,
    medicineAfter,
  ),
) {
  return Object.fromEntries(
    [game, reforge].map(({ report, trace, fresh }) => {
      const { engine } = report
      const check = (source, label) => {
        const frame = palaceWorldPaints(source, engine, 's020').at(-1)
        assert(frame, `${engine} missing ${label} palace paint`)
        assert.deepEqual(
          palacePaintedActor(source, engine, frame, 'e342'),
          medicineAfter,
          `${engine} palace medicine-facing differs at ${label}`,
        )
        return frame.order
      }
      return [
        engine,
        {
          before: landing[engine].landing.order,
          first: landing[engine].turn.order,
          final: check(trace, 'final'),
          ...(!['continuous', 'continuous-diagnostic'].includes(report.profile) && {
            fresh: check(fresh, 'fresh'),
          }),
        },
      ]
    }),
  )
}

function verifyPalaceStop(recording) {
  const { report, predecessor, terminal } = recording
  verifyIslandStop(recording, { scene: 's020', position: [96, 24], facing: 'left' })
  const expected = islandInventory(predecessor, report.engine)
  // The four chest searches grant three charms and one saber. Ling'er gives the pellet.
  for (const [id, count] of Object.entries({ 61: 3, 179: 1, 273: 1 })) {
    assert.equal(expected.get(id) ?? 0, 0, `unexpected item ${id} at palace entry`)
    expected.set(id, count)
  }
  assert.deepEqual(islandInventory(terminal, report.engine), expected, '010 terminal inventory')
}

export async function compareWaterMoonPalaceStory(
  gameRecording,
  reforgeRecording,
  root = repoRoot,
) {
  assertWaterMoonPalaceGameTrace(gameRecording.trace, '010 story')
  assertErrandCollector(reforgeRecording.trace, '010 story')
  const game = { ...gameRecording, story: assertWaterMoonPalaceGameStory(gameRecording.trace) }
  const reforge = {
    ...reforgeRecording,
    story: verifyWaterMoonPalaceReforgeTrace(reforgeRecording.trace),
  }
  verifyPalaceStop(game)
  verifyPalaceStop(reforge)
  const left = measureWaterMoonPalaceRoute(game)
  const right = measureWaterMoonPalaceRoute(reforge)
  assert.deepEqual(right, left, '010 routes differ after normalization')
  const guide = compareWaterMoonPalaceGuide(
    game.trace,
    reforge.trace,
    game.story.guide,
    reforge.story.guide,
  )
  const dialogue = comparePages(game, reforge)
  const presentation = compareStoryCutovers(game, reforge)
  const chest = compareChest(game, reforge)
  const guideTouch = comparePalaceTouchLanding(
    game,
    reforge,
    'palace-exterior-to-linger-guide',
    { position: [77, 23], facing: 'left', frame: 3 },
    { position: [77, 23], facing: 'down', frame: 0 },
  )
  const guideInputs = [game, reforge].flatMap(({ report, trace }) => {
    const leg = report.route.legs.find(
      ({ inputPlan }) => inputPlan.id === 'palace-exterior-to-linger-guide',
    )
    const finding = standingInputFinding(leg, trace.inputs, report.checks.guideStartGait, 2)
    return finding ? [{ engine: report.engine, ...finding }] : []
  })
  const medicineTouch = comparePalaceTouchLanding(
    game,
    reforge,
    'bath-water-to-linger-medicine',
    medicineBefore,
    medicineAfter,
  )
  const medicineFacing = compareWaterMoonPalaceMedicineFacing(game, reforge, medicineTouch)
  const gameWater = game.story.water.recovery
  const reforgeWater = reforge.story.water.recovery
  const vitals = (roles) => roles.map(({ hp, mp }) => [hp, mp])
  assert.deepEqual(vitals(gameWater.before), vitals(reforgeWater.before))
  assert.deepEqual(vitals(gameWater.after), vitals(reforgeWater.after))
  const boatman = game.terminal.gs.allEventObjects.find(({ id }) => id === 201)
  assert.equal(boatman?.triggerLabel, 'L_4267', 'Game lost the later boatman response')
  assert.deepEqual(
    reforge.terminal.world.script.behaviors.entities.s014?.e201?.trigger?.selection,
    { kind: 'use', value: 'legacy-001' },
    'Reforge lost the later boatman response',
  )
  const worldResources = await compareStoryWorldResources(root, [
    { engine: 'game', trace: game.trace, packedGame: true },
    { engine: 'reforge', trace: reforge.trace },
  ])
  return {
    findings: [
      ...guideInputs,
      ...guideTouch.findings,
      ...medicineTouch.findings,
      ...worldResources.findings,
    ],
    worldResources: worldResources.proofs,
    touchPaints: { guide: guideTouch, medicine: medicineTouch },
    route: left.map(({ id, steps, completion }) => ({ id, moves: steps.length, completion })),
    guide,
    dialogue,
    presentation,
    chest,
    recovery: {
      game: gameWater.order,
      reforge: reforgeWater.order,
      before: vitals(gameWater.before),
      after: vitals(gameWater.after),
    },
    medicine: {
      game: game.story.pellet.end.order,
      reforge: reforge.story.pellet.ready.order,
      position: [96, 24],
      lingerDraws: medicineFacing,
    },
  }
}

export async function recompareWaterMoonPalace(root, gamePath, reforgePath) {
  const [game, reforge] = await Promise.all([
    readRecording(gamePath, 'game'),
    readRecording(reforgePath, 'reforge'),
  ])
  return recompareBoundStory({
    root,
    verifierModule: import.meta.url,
    fragment: '010',
    recordings: [game, reforge],
    semanticPaths: [],
    scope:
      '010 native route, guide drawings, dialogue, four chest searches, recovery, medicine and fresh palace restore.',
    compare: () => compareWaterMoonPalaceStory(game, reforge, root),
  })
}
