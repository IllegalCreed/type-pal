import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from '../boat-game-save-domain.mjs'
import { continuousGrid } from '../continuous-route.mjs'
import { fixedRoutePlan } from '../fixed-route-plan.mjs'

function cachedTerminalPosition(payload, engine) {
  if (engine === 'game')
    return {
      scene: `s${String(payload.gs.wNumScene - 1).padStart(3, '0')}`,
      position: continuousGrid([payload.gs.party.x, payload.gs.party.y], engine),
      facing: payload.gs.party.facing,
      controlReturned: true,
    }
  const { sceneId, pos, facing } = payload.position
  return { scene: sceneId, position: [pos.col, pos.row], facing, controlReturned: true }
}

export function verifyTerminal(report, terminal, start, fresh, engine, spec) {
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')
  assert.equal(report.persistence.freshContext, true)
  assert.deepEqual(report.contexts, [
    { label: 'formal-predecessor', initialDatabases: [] },
    { label: 'fresh-terminal', initialDatabases: [] },
  ])
  assert.deepEqual(report.checkpointWorld, cachedTerminalPosition(terminal, engine))
  if (engine === 'game') {
    const afterRestore = start.gameRestores[0].order
    const saves = start.saveCaptures.filter(({ order }) => order > afterRestore)
    const commits = start.saveCompletions.filter(({ order }) => order > afterRestore)
    assert.equal(saves.length, 1)
    assert.equal(commits.length, 1)
    assert.equal(commits[0].captureSeq, saves[0].seq)
    assertBoatGameSaveCapture(terminal, saves[0].payload)
  }
  for (const [context, trace] of [
    ['story', start],
    ['terminal-restore', fresh],
  ]) {
    const source = engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input'
    const native = trace.events.filter(
      ({ source: origin, kind, id, before, state }) =>
        origin === source &&
        kind === 'actor' &&
        id === 'party' &&
        before &&
        !equal(before.position, state.position),
    )
    const recorded = report.route.legs
      .filter((leg) => (leg.context ?? 'story') === context)
      .flatMap(({ replay }) => replay.steps)
    assert.deepEqual(
      native.map(({ order, scene, before, state }) => [
        order,
        scene,
        before.position,
        state.position,
      ]),
      recorded.map(({ order, scene, from, to }) => [order, scene, from, to]),
      'the input itinerary differs from the native move ledger',
    )
    if (context === 'terminal-restore') {
      const expected = fixedRoutePlan(engine, spec.fresh)
      assert.deepEqual(
        recorded.map(({ order: _order, ...step }) => step),
        expected.steps,
      )
      assert.equal(fresh.final.scene, expected.completion.scene)
      assert.deepEqual(fresh.final.actors.party.position, expected.completion.position)
      assert.equal(fresh.final.control, true)
    }
  }
}
