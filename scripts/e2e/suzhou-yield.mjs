import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { runBrowserJourney, sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { executeFixedRoute } from './fixed-route-plan.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { readLongEvidenceArchive } from './long-evidence.mjs'
import { restoreTempleSave, verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import {
  assertClearDetour,
  assertNoUnplannedYield,
  assertYieldControl,
  planYieldDetour,
} from './route-yield.mjs'
import { rescueObservation } from './suzhou-rescue.mjs'
import { CITY, CITY_STEP } from './suzhou-rescue-route.mjs'

// Diagnostic only. Both trials load an independent copy and never save or
// confirm an interaction. The map and the e411 patrol determine these corridors.
const { scene } = CITY
const detours = {
  walk: {
    holds: [
      ['ArrowUp', 1],
      ['ArrowRight', 1],
    ],
    completion: CITY_STEP.completion,
  },
  precise: {
    holds: [
      ['ArrowDown', 1],
      ['ArrowRight', 1],
      ['ArrowUp', 1],
    ],
    completion: { scene, position: CITY.position, mode: 'ready' },
    facing: CITY.facing,
  },
}
const [from, id, ...extra] = process.argv.slice(2)
assert(
  from && Object.hasOwn(detours, id) && !extra.length,
  'usage: suzhou-yield.mjs REPORT_026 walk|precise',
)
const leg = { scene, id, start: [94, 67], ...detours[id] }
const reportPath = resolve(from)
const input = await readFile(reportPath)
const prior = JSON.parse(input)
const { engine } = prior
assert(['game', 'reforge'].includes(engine))
assert.deepEqual(
  [prior.profile, prior.checks.terminalRestore, prior.checkpointWorld],
  ['verify', 'passed', { ...CITY, controlReturned: true }],
)
const predecessor = {
  report: reportPath,
  reportSha256: sha256(input),
  sha256: prior.checkpoint.sha256,
}
const {
  payload,
  artifacts: [origin, save],
} = await readCheckpointInput(predecessor, engine, '026')
assert.equal(origin.sha256, predecessor.reportSha256)
const bytes = await readFile(save.path)
assert.equal(sha256(bytes), save.sha256)
const game = engine === 'game'
const ready = (s) => kitchenReady(s, engine) && (game || s.runtime.dialogueSlots?.length === 0)
const sources = [
  'projects/pal/content/scenes/s022.json',
  'projects/pal/content/maps/map-023.json',
  'data/extracted/data/scene/22.json',
  'data/extracted/data/tilemap/23.json',
  'data/extracted/events/all.json',
]
await runBrowserJourney({
  name: `${engine}-suzhou-yield-${id}`,
  packageName: `@type-pal/${engine}`,
  environment: {
    Q2_DEFEAT_ENGINE: engine,
    Q2_BOSS_FOREGROUND: '0',
    ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
  },
  traceConfig: 'scripts/e2e/suzhou-encounter.config.mts',
  arguments: ['--headless'],
  journeyTimeoutMs: 110000,
  initScripts: [installCommittedRoutePlayback, rescueObservation(engine)],
  sources,
  async journey({ newPage, baseURL, report, health, until }) {
    for (const path of sources) assert.equal(report.hashes[path], prior.hashes[path])
    Object.assign(report, {
      engine,
      case: 'yield-calibration',
      predecessor,
      route: { legs: [], inputs: [] },
    })
    const page = await newPage(id)
    const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
    const press = (key, reason) =>
      pressRecordedKey({
        keyboard: page.keyboard,
        action: { phase: 'restore', key, reason, scene },
        record: (e) => report.actions.push(e),
      })
    await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
    const start = await until(
      snapshot,
      (s) => ready(s) && continuousScene(s, engine) === scene,
      'gate control',
    )
    await waitForOpeningFrame(page, until)
    const initial = await readLongEvidenceArchive(page)
    verifyTempleRestore(engine, initial, payload)
    assert.deepEqual(
      [continuousGrid(start.position, engine), start.facing],
      [CITY.position, CITY.facing],
    )
    const anchor = initial.events.findLast((e) => e.kind === 'actor' && e.id === 'party')
    const mark = {
      scene,
      sceneVisit: anchor.sceneVisit,
      position: start.position,
      order: initial.order,
    }
    report.mark = mark
    await page.waitForFunction(
      ({ scene, game }) => {
        const pos = window.__routeReadActor(scene, 'e411')?.position
        return pos && (game ? pos[1] / 16 - pos[0] / 32 : pos[1]) >= 69.5
      },
      { scene, game },
      { timeout: 70000 },
    )
    const trace = await readLongEvidenceArchive(page)
    const { plan, event, blocker } = planYieldDetour({ trace, engine, mark, leg })
    report.contact = { event, blocker }
    assert.equal(blocker.id, 'e411')
    assert.throws(() => assertNoUnplannedYield(trace, engine), /s022 visit .*\be411\b/)
    const end = await executeFixedRoute({
      page,
      engine,
      scene,
      id,
      phase: id,
      context: 'calibration',
      plan,
      report,
      health,
      snapshot,
      ready,
      evidence: (order) => page.evaluate((n) => window.__readErrandRouteInterval(n), order),
      beforeFirstInput: async () => assertClearDetour(await snapshot(), engine, plan),
      releaseOnCommit: game,
      consecutiveSteps: true,
      finished: (s) =>
        ready(s) &&
        continuousScene(s, engine) === scene &&
        equal(s.position, plan.completion.position) &&
        (!leg.facing || s.facing === leg.facing),
    })
    const complete = await readLongEvidenceArchive(page)
    assertYieldControl(complete, mark)
    const moves = complete.events.filter(
      (e) =>
        e.kind === 'actor' &&
        e.id === 'party' &&
        e.order > mark.order &&
        !equal(e.before?.position, e.state.position),
    )
    const inputs = complete.inputs.filter((e) => e.order > mark.order)
    report.observed = { moves, inputs, position: end.position, facing: end.facing }
    assert.deepEqual(
      moves.map((e) => e.order),
      [event.order, ...report.route.legs[0].replay.steps.map((e) => e.order)],
    )
    assert.deepEqual(
      inputs.map((e) => [e.type, e.key, e.trusted, e.repeat]),
      report.route.inputs.map((e) => [`key${e.kind}`, e.key, true, false]),
    )
    assert.deepEqual(complete.final.actors.party.position, end.position)
    assert.equal(complete.final.actors.party.facing, end.facing)
    assert.throws(() => assertNoUnplannedYield(complete, engine), /s022 visit .*\be411\b/)
  },
})
