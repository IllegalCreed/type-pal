import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { runBrowserJourney, sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { continuousStageInputs, openContinuousStoryEvidence } from './continuous-story-evidence.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { readLongEvidenceArtifact, writeLongEvidenceArtifact } from './long-evidence.mjs'
import { restoreTempleSave, verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import { storyEvidenceReader } from './story-failure-evidence.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { gateObservation } from './suzhou-gate.mjs'
import { GATE_END, GATE_STEP } from './suzhou-gate-route.mjs'
import { gateState } from './suzhou-gate-state.mjs'

// Reopen the actual parked endpoint in a disposable context, outside the
// recording. The last step is a readback probe and never a chapter input.
export async function restoreSuzhouEndpoint({ engine, save, original, story, source }) {
  assert(['game', 'reforge'].includes(engine))
  const game = engine === 'game'
  const bytes = Buffer.from(JSON.stringify(save))
  await runBrowserJourney({
    name: `${engine}-suzhou-readback`,
    packageName: `@type-pal/${engine}`,
    arguments: ['--headless'],
    environment: {
      Q2_DEFEAT_ENGINE: engine,
      Q2_BOSS_FOREGROUND: '0',
      ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
    },
    traceConfig: 'scripts/e2e/suzhou-gate.config.mts',
    initScripts: [installCommittedRoutePlayback, gateObservation(engine)],
    sources: [
      'data/extracted/data/scene/48.json',
      'projects/pal/content/scenes/s048.json',
      'projects/pal/content/maps/map-045.json',
    ],
    async journey({ newPage, baseURL, out, report, health, until }) {
      Object.assign(report, { engine, source, route: { inputs: [], legs: [] } })
      report.save = await writeEvidenceArtifact(out, '036.end.save.json', save)
      const page = await newPage('fresh-036')
      const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
      const { archive } = storyEvidenceReader({ page: () => page, report, out })
      const press = (key, reason) =>
        pressRecordedKey({
          keyboard: page.keyboard,
          action: { key, phase: 'restore', scene: GATE_END.scene, reason },
          record: (edge) => report.actions.push(edge),
        })
      const ready = (s) =>
        kitchenReady(s, engine) && (game || s.runtime.dialogueSlots?.length === 0)
      const at = (s, point) =>
        continuousScene(s, engine) === point.scene &&
        isDeepStrictEqual(continuousGrid(s.position, engine), point.position)
      const restored = JSON.parse(bytes)
      await restoreTempleSave({ page, baseURL, engine, bytes, snapshot, press, until })
      const first = await until(snapshot, (s) => ready(s) && at(s, GATE_END), 'restore Suzhou gate')
      assert.equal(first.facing, GATE_END.facing)
      await waitForOpeningFrame(page, until)
      report.restore = verifyTempleRestore(engine, await archive(), restored)
      await executeFixedRoute({
        page,
        engine,
        plan: fixedRoutePlan(engine, GATE_STEP),
        scene: GATE_END.scene,
        id: GATE_STEP.id,
        phase: GATE_STEP.id,
        context: 'terminal-restore',
        report,
        snapshot,
        ready,
        health,
        releaseOnCommit: true,
        consecutiveSteps: true,
        evidence: (order) => page.evaluate((n) => window.__readErrandRouteInterval(n, true), order),
        finished: (s) => ready(s) && at(s, GATE_STEP.completion),
      })
      const fresh = await archive()
      assert.deepEqual(verifyTempleRestore(engine, fresh, restored), report.restore)
      assert.equal((await snapshot()).facing, 'down')
      report.trace = await writeLongEvidenceArtifact(out, '036-readback.json', fresh)
      report.gate = gateState({ r: { engine }, save: restored, original, story, fresh })
      report.step = GATE_STEP.completion
      await page.screenshot({ path: resolve(out, '036-step.png') })
    },
  })
}

async function readback(path, engine) {
  const { batch, runs, controller } = await openContinuousStoryEvidence(path)
  assert.deepEqual(
    [batch.chapter, batch.terminal, batch.wholeChapter, batch.status],
    [2, '036', true, 'passed'],
  )
  const stage = async (fragment) => {
    const { directory, receipt } = continuousStageInputs(runs, batch, fragment)[
      ['game', 'reforge'].indexOf(engine)
    ]
    const { value: r, binding } = await readEvidenceArtifact(directory, receipt)
    assert.deepEqual(
      [binding.status, r.engine, r.fragment, r.status],
      ['verified', engine, fragment, 'passed'],
    )
    return {
      directory,
      r,
      receipt,
      save: engine === 'game' ? r.world : r.diagnosticHandoff.payload,
    }
  }
  const before = await stage('035'),
    end = await stage('036')
  assert.deepEqual(end.r.endWorld, { ...GATE_END, controlReturned: true })
  const { value: story, binding } = await readLongEvidenceArtifact(
    end.directory,
    end.r.contextTraces[0],
  )
  assert.equal(binding.status, 'verified')
  const original = JSON.stringify(before.save)
  await restoreSuzhouEndpoint({
    engine,
    save: end.save,
    story,
    original,
    source: {
      path: resolve(path),
      controller: controller.sha256,
      predecessor: before.receipt,
      endpoint: end.receipt,
      before: sha256(original),
      terminal: sha256(JSON.stringify(end.save)),
    },
  })
}
if (directStoryCommand(import.meta.url)) await readback(...process.argv.slice(2))
