import assert from 'node:assert/strict'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { recordLiveStory } from './story-journey.mjs'

/** Prove that the supplied live page is still at its immediately preceding handoff. */
export function readEarlyStoryHandoff(session, state, fragment, scene) {
  const { engine, previous } = session
  assert.deepEqual(
    [previous?.fragment, previous?.engine, previous?.status, previous?.endWorld?.controlReturned],
    [fragment, engine, 'passed', true],
    'missing preceding live story handoff',
  )
  const payload = previous.world
  const party = engine === 'game' ? payload.gs.party : payload.position
  const receiptScene = engine === 'game' ? payload.gs.wNumScene : payload.position.sceneId
  assert(kitchenReady(state, engine), 'live handoff has not returned control')
  assert.equal(continuousScene(state, engine), scene)
  assert.equal(continuousScene({ scene: receiptScene }, engine), scene)
  assert.deepEqual(
    [state.position, state.facing ?? state.runtime?.facing],
    [engine === 'game' ? [party.x, party.y] : [party.col, party.row, party.height], party.facing],
    'live handoff position or facing changed before the next driver',
  )
  return payload
}

function storyPoint(state, engine) {
  assert(kitchenReady(state, engine), 'live story driver stopped with the controls held')
  const cell = continuousGrid(state.position, engine)
  return {
    scene: continuousScene(state, engine),
    position: [...cell, engine === 'game' ? 0 : state.position[2]],
    facing: state.facing ?? state.runtime?.facing,
  }
}

/** Store the producer's actual trace and check native persistence across the whole page. */
export async function recordEarlyLiveStory({ page, report, out, state, point, trace }) {
  const persistence = await page.evaluate(() => window.__readContinuousPersistence())
  const longEvidence = report.fragment === '005' || report.fragment === '006'
  for (const field of ['gameRestores', 'restoreCommits', 'saveCaptures', 'saveCompletions']) {
    assert.deepEqual(
      persistence[field],
      [],
      `continuous page crossed a persistence entry: ${field}`,
    )
    if (longEvidence || Object.hasOwn(trace, field))
      assert.deepEqual(trace[field], [], `native stage crossed a persistence entry: ${field}`)
  }
  await recordLiveStory({
    report,
    out,
    point: point ?? storyPoint(state, report.engine),
    archive: () => ({ ...trace, ...persistence }),
    ...(!longEvidence && { persist: writeEvidenceArtifact }),
  })
}
