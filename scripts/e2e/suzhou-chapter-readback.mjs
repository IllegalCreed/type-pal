import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { returnObservation } from './baihe-return.mjs'
import { RETURN_END, RETURN_STEP } from './baihe-return-route.mjs'
import { runBrowserJourney, sha256 } from './browser-journey.mjs'
import { capitalPlan, summitGoal, verifySummit } from './capital-chapter.mjs'
import { watchCapital } from './capital-quay.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { continuousStageInputs, openContinuousStoryEvidence } from './continuous-story-evidence.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { guiyinGoal, guiyinPlan, verifyOutskirts } from './guiyin-chapter.mjs'
import { watchTrail } from './guiyin-hike.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { readLongEvidenceArtifact, writeLongEvidenceArtifact } from './long-evidence.mjs'
import { miaoGoal, miaoPlan } from './miao-chapter.mjs'
import { verifyShrine, verifyShrineSave } from './miao-continuous.mjs'
import { restoreTempleSave, verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import { bedsideGoal, shushanPlan } from './shushan-chapter.mjs'
import { verifyBedside, verifyBedsideSave } from './shushan-continuous.mjs'
import { observePillars } from './shushan-pillars.mjs'
import { storyEvidenceReader } from './story-failure-evidence.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { gateObservation } from './suzhou-gate.mjs'
import { GATE_END, GATE_STEP } from './suzhou-gate-route.mjs'
import { gateState } from './suzhou-gate-state.mjs'
import { watchRoad } from './yangzhou-capital.mjs'
import { capitalGoal, verifyCapitalRoad, yangzhouPlan } from './yangzhou-chapter.mjs'

function endpoint(chapter) {
  if (chapter === 9) {
    const { fragment, end, freshStep, freshFacing, maps } = miaoGoal
    return {
      name: 'shrine',
      terminal: fragment,
      previous: miaoPlan().at(-2),
      end,
      step: freshStep,
      freshFacing,
      map: maps[end.scene],
      config: 'miao',
      observation: (engine) => watchCapital(engine, miaoGoal),
    }
  }
  if (chapter === 8) {
    const { fragment, end, freshStep, freshFacing, maps } = bedsideGoal
    return {
      name: 'bedside',
      terminal: fragment,
      previous: shushanPlan().at(-2),
      end,
      step: freshStep,
      freshFacing,
      map: maps[end.scene],
      config: 'shushan-pool',
      observation: (engine) => observePillars(bedsideGoal, engine),
    }
  }
  if (chapter === 7) {
    const { fragment, end, freshStep, freshFacing, maps } = summitGoal
    return {
      name: 'shushan',
      terminal: fragment,
      previous: capitalPlan().at(-2),
      end,
      step: freshStep,
      freshFacing,
      map: maps[end.scene],
      config: 'capital-flight',
      observation: (engine) => watchCapital(engine, summitGoal),
    }
  }
  if (chapter === 5) {
    const { fragment, end, freshStep, freshFacing } = capitalGoal
    return {
      name: 'yangzhou',
      terminal: fragment,
      previous: yangzhouPlan().at(-2),
      end,
      step: freshStep,
      freshFacing,
      map: 'map-102',
      config: 'yangzhou',
      observation: (engine) => watchRoad(engine, capitalGoal),
    }
  }
  if (chapter === 4) {
    assert(guiyinGoal, 'outskirts required')
    const { fragment, end, freshStep, freshFacing } = guiyinGoal
    return {
      name: 'guiyin',
      terminal: fragment,
      previous: guiyinPlan().at(-2),
      end,
      step: freshStep,
      freshFacing,
      map: 'map-078',
      config: 'guiyin',
      observation: (engine) => watchTrail(guiyinGoal, engine),
    }
  }
  assert(chapter === 2 || chapter === 3)
  return chapter === 3
    ? {
        name: 'baihe',
        terminal: '052',
        previous: '051',
        end: RETURN_END,
        step: RETURN_STEP,
        freshFacing: 'right',
        map: 'map-046',
        config: 'baihe-return',
        observation: returnObservation,
      }
    : {
        name: 'suzhou',
        terminal: '036',
        previous: '035',
        end: GATE_END,
        step: GATE_STEP,
        freshFacing: 'down',
        map: 'map-045',
        config: 'suzhou-gate',
        observation: gateObservation,
      }
}

// Reopen the actual parked endpoint in a disposable context, outside the
// recording. The last step is a readback probe and never a chapter input.
export async function restoreSuzhouEndpoint({
  engine,
  save,
  original,
  story,
  source,
  chapter = 2,
}) {
  assert(['game', 'reforge'].includes(engine))
  const game = engine === 'game'
  const bytes = Buffer.from(JSON.stringify(save))
  const { name, terminal, end, step, freshFacing, map, config, observation } = endpoint(chapter)
  if (chapter === 9) {
    verifyShrine(story, game)
    verifyShrineSave(JSON.parse(original), save, game)
  }
  if (chapter === 8) {
    verifyBedside(story, game)
    verifyBedsideSave(JSON.parse(original), save, game)
  }
  if (chapter === 7) verifySummit(story, game)
  if (chapter === 5) verifyCapitalRoad(story, game)
  if (chapter === 4) verifyOutskirts(story, game)
  await runBrowserJourney({
    name: `${engine}-${name}-readback`,
    packageName: `@type-pal/${engine}`,
    arguments: ['--headless'],
    environment: {
      Q2_DEFEAT_ENGINE: engine,
      Q2_BOSS_FOREGROUND: '0',
      ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
    },
    traceConfig: `scripts/e2e/${config}.config.mts`,
    initScripts: [installCommittedRoutePlayback, observation(engine)],
    sources: [
      `data/extracted/data/scene/${Number(end.scene.slice(1))}.json`,
      `projects/pal/content/scenes/${end.scene}.json`,
      `projects/pal/content/maps/${map}.json`,
    ],
    async journey({ newPage, baseURL, out, report, health, until }) {
      Object.assign(report, { engine, source, route: { inputs: [], legs: [] } })
      report.save = await writeEvidenceArtifact(out, `${terminal}.end.save.json`, save)
      const page = await newPage(`fresh-${terminal}`)
      const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
      const { archive } = storyEvidenceReader({ page: () => page, report, out })
      const press = (key, reason) =>
        pressRecordedKey({
          keyboard: page.keyboard,
          action: { key, phase: 'restore', scene: end.scene, reason },
          record: (edge) => report.actions.push(edge),
        })
      const ready = (s) =>
        kitchenReady(s, engine) && (game || s.runtime.dialogueSlots?.length === 0)
      const at = (s, point) =>
        continuousScene(s, engine) === point.scene &&
        isDeepStrictEqual(continuousGrid(s.position, engine), point.position)
      const restored = JSON.parse(bytes)
      await restoreTempleSave({ page, baseURL, engine, bytes, snapshot, press, until })
      const first = await until(snapshot, (s) => ready(s) && at(s, end), `restore ${terminal}`)
      assert.equal(first.facing, end.facing)
      await waitForOpeningFrame(page, until)
      report.restore = verifyTempleRestore(engine, await archive(), restored)
      await executeFixedRoute({
        page,
        engine,
        plan: fixedRoutePlan(engine, step),
        scene: end.scene,
        id: step.id,
        phase: step.id,
        context: 'terminal-restore',
        report,
        snapshot,
        ready,
        health,
        releaseOnCommit: true,
        consecutiveSteps: true,
        evidence: (order) => page.evaluate((n) => window.__readErrandRouteInterval(n, true), order),
        finished: (s) => ready(s) && at(s, step.completion),
      })
      const fresh = await archive()
      assert.deepEqual(verifyTempleRestore(engine, fresh, restored), report.restore)
      assert.equal((await snapshot()).facing, freshFacing)
      report.trace = await writeLongEvidenceArtifact(out, `${terminal}-readback.json`, fresh)
      if (chapter === 9) {
        verifyShrine(fresh, game, true)
        assert(ready(await snapshot()))
        report.shrine = { ...end, controlReturned: true }
      } else if (chapter === 8) {
        verifyBedside(fresh, game, true)
        assert(ready(await snapshot()))
        report.bedside = { ...end, controlReturned: true }
      } else if (chapter === 7) {
        verifySummit(fresh, game)
        assert(ready(await snapshot()))
        assert.deepEqual(stock(restored), stock(JSON.parse(original)))
        report.shushan = { ...end, controlReturned: true }
      } else if (chapter === 5) {
        verifyCapitalRoad(fresh, game)
        assert(ready(await snapshot()))
        assert.deepEqual(stock(restored), stock(JSON.parse(original)))
        report.capitalRoad = { ...end, controlReturned: true }
      } else if (chapter === 4) {
        verifyOutskirts(fresh, game)
        assert(ready(await snapshot()))
        report.outskirts = { ...end, controlReturned: true }
      } else if (chapter === 3) {
        const inventory = stock(restored)
        assert.deepEqual(inventory, stock(JSON.parse(original)))
        assert.equal(inventory.find((q) => q.itemId === '267')?.count, 1)
        assert(ready(await snapshot()))
        assert.deepEqual(
          [first.facing, story.final.control, story.final.routeReady],
          [end.facing, true, true],
        )
        report.village = { ...end, controlReturned: true, earthOrb: 1 }
      } else report.gate = gateState({ r: { engine }, save: restored, original, story, fresh })
      report.step = step.completion
      await page.screenshot({ path: resolve(out, `${terminal}-step.png`) })
    },
  })
}

async function readback(path, engine) {
  const { batch, runs, controller } = await openContinuousStoryEvidence(path)
  const goal = endpoint(batch.chapter)
  assert.deepEqual(
    [batch.chapter, batch.terminal, batch.wholeChapter, batch.status],
    [batch.chapter, goal.terminal, true, 'passed'],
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
  const before = await stage(goal.previous),
    end = await stage(batch.terminal)
  assert.deepEqual(end.r.endWorld, { ...goal.end, controlReturned: true })
  const { value: story, binding } = await readLongEvidenceArtifact(
    end.directory,
    end.r.contextTraces[0],
  )
  assert.equal(binding.status, 'verified')
  const original = JSON.stringify(before.save)
  await restoreSuzhouEndpoint({
    chapter: batch.chapter,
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
