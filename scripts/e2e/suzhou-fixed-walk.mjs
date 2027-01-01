import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { committedRouteReceipt } from './committed-route.mjs'
import { assertConsecutiveRouteSteps } from './fixed-route-plan.mjs'
import { bindFixedInputs } from './fixed-route-receipts.mjs'

import { standingInputFinding } from './standing-input-comparison.mjs'

const party = (event) => event.kind === 'actor' && event.id === 'party'

// A field dialogue must be visible before the next key. A battle prompt
// is bound to its own combat draw and press by the battle comparator.
export function fieldBoundary(restore, facing, battleLeg) {
  return (trace, leg, spec) => {
    const {
      scene,
      sceneVisit,
      state: { position },
    } = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
    assert.equal(scene, spec.completion.scene)
    if (spec.completion.mode === 'blocked-world') {
      const last = leg.replay.steps.at(-1)
      const edge = trace.inputs.find((e) => e.order > last.order && e.type === 'keydown')
      assert(edge && edge.order > leg.endOrder)
      const control = trace.events.findLast((e) => e.kind === 'control' && e.order < edge.order)
      assert.deepEqual([control.sceneVisit, control.state], [sceneVisit, false])
      assert(
        trace.worldRenders.some(
          (p) =>
            p.sceneVisit === sceneVisit &&
            p.scene === scene &&
            p.order > last.order &&
            p.order < edge.order,
        ),
        'missing scene paint after contact',
      )
      return { scene, position, ready: false, dialogue: false }
    }
    const dialogue = spec.completion.mode === 'dialogue'
    const last = leg.replay.steps.at(-1)
    if (spec === restore) {
      const { actors, control, routeReady, routeDialogue } = trace.final
      assert(control && routeReady && !routeDialogue)
      assert.deepEqual([actors.party.position, actors.party.facing], [position, facing])
    } else {
      const edge = trace.inputs.find((e) => e.order > last.order && e.type === 'keydown')
      if (!edge) {
        const { actors, control, routeReady, routeDialogue } = trace.final
        assert(!dialogue && control && routeReady && !routeDialogue)
        assert.deepEqual(actors.party.position, position)
        return { scene, position, ready: true, dialogue: false }
      }
      if (spec.landingContact) {
        assert(
          !dialogue && edge.key === 'Enter',
          'first key after landing must settle the encounter',
        )
      }
      const before = trace.events.findLast((e) => party(e) && e.order < edge.order)
      const control = trace.events.findLast((e) => e.kind === 'control' && e.order < edge.order)
      assert.deepEqual(
        [before.sceneVisit, before.state.position, control.sceneVisit, control.state],
        [sceneVisit, position, sceneVisit, !dialogue && !spec.landingContact],
      )
      if (dialogue && spec !== battleLeg) {
        const prompt = trace.pages.find(
          (p) => p.page && p.order > last.order && p.order < edge.order,
        )
        assert(prompt && !prompt.control && prompt.sceneVisit === sceneVisit)
        assert.deepEqual(prompt.actors.party.position, position)
      }
    }
    return { scene, position, ready: !dialogue, dialogue }
  }
}

function verifyLeg(engine, leg, spec, trace, readBoundary, battles) {
  const { scene, position, ready, dialogue } = readBoundary(trace, leg, spec)
  const replay = committedRouteReceipt({
    ...leg,
    id: spec.id,
    engine,
    trace,
    scene: spec.scene,
    ready,
    blockedWorld: spec.completion.mode === 'blocked-world',
    inputCount: spec.holds.length * 2,
    end: {
      scene: engine === 'game' ? Number(scene.slice(1)) + 1 : scene,
      position,
      dialog: dialogue,
      runtime: { dialogue },
    },
  })
  assert.deepEqual(replay, leg.replay)
  if (spec.landingContact) {
    assert.deepEqual(
      battles.map((b) => [b.id, b.position]),
      [[spec.landingContact, spec.completion.position]],
    )
    assertConsecutiveRouteSteps(trace, replay.steps)
  } else assertConsecutiveRouteSteps(trace, replay.steps, battles)
  return replay.steps
}

function checkAllMoves(trace, expected) {
  const moves = trace.events.filter(
    (e) =>
      party(e) &&
      ['commit:tickSceneInput', 'commit:player.input'].includes(e.source) &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  assert.deepEqual(
    moves.map((m) => m.order),
    expected.map((s) => s.order),
    'unaccounted movement outside declared route',
  )
  // A return to a previous map starts another visit. Compare every boundary,
  // including the ones between two consecutive legs on the same map.
  for (const [i, move] of moves.entries()) {
    assert.equal(move.scene, expected[i].scene)
    assert(Number.isSafeInteger(move.sceneVisit))
    if (!i) continue
    const previous = moves[i - 1].sceneVisit
    assert(
      expected[i].scene === expected[i - 1].scene
        ? move.sceneVisit === previous
        : move.sceneVisit > previous,
      `unexpected visit at movement ${i + 1}`,
    )
  }
}

// The same Game run may emit many commands. Reforge names the run once.
export function interactiveRuns(trace, game) {
  const interactive = trace.causes.filter((c) =>
    game
      ? c.phase === 'command' && ['trigger', 'onEnter'].includes(c.channel)
      : c.phase === 'run-started' && c.timing === 'interactive' && c.scope === 'flow',
  )
  return interactive.filter((c, i) => !i || interactive[i - 1].runId !== c.runId)
}

export function verifySuzhouLegs({
  report,
  story,
  fresh,
  routeSpecs,
  restore,
  readBoundary,
  inputs,
  restoredInputs,
}) {
  assert(fresh || report.mode === 'continuous')
  const delivered = bindFixedInputs({
    report,
    routeSpecs,
    restore: fresh ? restore : undefined,
    inputs,
    restoredInputs,
  })
  for (const [index, spec] of routeSpecs.entries()) {
    if (spec.standingPhase === undefined) continue
    const leg = report.route.legs[index]
    assert.equal(leg.phase, spec.id)
    assert.deepEqual(
      standingInputFinding(leg, story.inputs, report.standingInputs?.[spec.id], spec.standingPhase),
      null,
    )
  }
  const walks = (fresh ? [...routeSpecs, restore] : routeSpecs).map((spec, i) =>
    verifyLeg(
      report.engine,
      report.route.legs[i],
      spec,
      spec === restore ? fresh : story,
      readBoundary,
      report.encounters?.filter((e) => e.leg === spec.id),
    ),
  )
  return { walks, delivered }
}

export function verifySuzhouWalk(report, story, fresh, routeSpecs, restore, readBoundary) {
  const { markers } = report
  const { walks, delivered } = verifySuzhouLegs({
    report,
    story,
    fresh,
    routeSpecs,
    restore,
    readBoundary,
    inputs: story.inputs.filter((edge) => edge.atMs >= markers.start.atMs),
    restoredInputs: fresh?.inputs.filter((edge) => edge.atMs >= markers.freshStart.atMs) ?? [],
  })
  checkAllMoves(story, (fresh ? walks.slice(0, -1) : walks).flat())
  if (fresh) checkAllMoves(fresh, walks.at(-1))
  return { walks, delivered }
}
