import assert from 'node:assert/strict'
import { runBoatGame } from './boat-game.mjs'
import { runBoatJourney } from './boat-journey.mjs'
import { createLocalCapture, readCaptureWorld } from './capture-local.mjs'
import { assertContinuousEndpoint } from './continuous-checkpoint.mjs'
import { runErrandJourney } from './errand-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { readEvidenceArchive } from './evidence-transport.mjs'
import { runFairyMazeGame } from './fairy-island-maze-game.mjs'
import { runFairyMazeReforge } from './fairy-island-maze-reforge.mjs'
import { runFairyPoolGame } from './fairy-island-pool-game.mjs'
import { runFairyPoolReforge } from './fairy-island-pool-reforge.mjs'
import { runGameOpening } from './game-opening.mjs'
import { runInnAmbush } from './inn-ambush.mjs'
import { runInnDeparture } from './inn-departure.mjs'
import { runInnDoorReturn } from './inn-door-return.mjs'
import { runInnJourney } from './inn-journey.mjs'
import { runInnRecovery } from './inn-recovery.mjs'
import { runInnRescue } from './inn-rescue.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { playIslandEntrance } from './island-entrance-play.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { runIslandReturn } from './island-return.mjs'
import { runJiuJianxianTeaching } from './jiu-jianxian-teaching.mjs'
import { runKitchenJourney } from './kitchen-journey.mjs'
import { readLongEvidenceArchive, writeLongEvidenceArtifact } from './long-evidence.mjs'
import { runMealJourney } from './meal-journey.mjs'
import { runMountainTemple } from './mountain-temple.mjs'
import { runNightExit } from './night-exit.mjs'
import { runPalaceFarewell } from './palace-farewell.mjs'
import { runPalaceOvernight } from './palace-overnight.mjs'
import { runReforgeOpening } from './reforge-opening.mjs'
import { runReturnToInn } from './return-to-inn.mjs'
import { recordLiveStory, runStoryJourney } from './story-journey.mjs'
import { runSuzhouArrival } from './suzhou-arrival.mjs'
import { runTempleReturn } from './temple-return.mjs'
import { runWaterMoonPalaceGame } from './water-moon-palace-game.mjs'
import { runWaterMoonPalaceReforge } from './water-moon-palace-reforge.mjs'

const engineDriver = (game, reforge) => (session) =>
  (session.engine === 'game' ? game : reforge)([], session)
const sharedDriver = (run) => (session) => run(['--engine', session.engine], session)
export const liveStoryHandlers = new Map([
  ['001', (session) => (session.engine === 'game' ? runGameOpening : runReforgeOpening)(session)],
  ['002', (session) => runInnJourney(session.engine, session)],
  ['003', (session) => runKitchenJourney(session.engine, session)],
  ['004', (session) => runMealJourney(session.engine, session)],
  ['005', (session) => runErrandJourney(session.engine, session)],
  ['006', (session) => (session.engine === 'game' ? runBoatGame : runBoatJourney)(session)],
  [
    '007',
    (session) =>
      runStoryJourney(
        {
          initScripts: [islandEntranceObserverScript()],
          async journey(live) {
            await playIslandEntrance(live)
            await recordLiveStory({
              ...live,
              archive: () => readLongEvidenceArchive(live.page),
              point: live.report.endWorld,
            })
          },
        },
        session,
      ),
  ],
  ['008', engineDriver(runFairyMazeGame, runFairyMazeReforge)],
  ['009', engineDriver(runFairyPoolGame, runFairyPoolReforge)],
  ['010', engineDriver(runWaterMoonPalaceGame, runWaterMoonPalaceReforge)],
  ['011', sharedDriver(runPalaceOvernight)],
  ['012', sharedDriver(runReturnToInn)],
  ['013', sharedDriver(runInnRecovery)],
  ['014', sharedDriver(runNightExit)],
  ['015', sharedDriver(runMountainTemple)],
  ['016', sharedDriver(runJiuJianxianTeaching)],
  ['017', sharedDriver(runTempleReturn)],
  ['018', sharedDriver(runInnRescue)],
  ['019', sharedDriver(runIslandReturn)],
  ['020', sharedDriver(runPalaceFarewell)],
  ['021', sharedDriver(runInnDoorReturn)],
  ['022', sharedDriver(runInnAmbush)],
  ['023', sharedDriver(runInnDeparture)],
  ['024', sharedDriver(runSuzhouArrival)],
])

export function chapterStoryPlan(terminal = '024') {
  const identifiers = Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(3, '0'))
  const fragments = [...liveStoryHandlers.keys()]
  assert.deepEqual(fragments, identifiers, 'chapter fragment handlers are out of order')
  const last = fragments.indexOf(terminal)
  assert(last >= 0, 'unknown continuous terminal')
  return fragments.slice(0, last + 1)
}

export async function census(page, expected = [0, 0, 0, 0]) {
  const result = await page.evaluate(() => {
    const status = window.__readErrandStatus?.()
    const persistence = window.__readContinuousPersistence()
    return {
      document: performance.timeOrigin,
      address: location.href,
      gameRestores: persistence.gameRestores.length,
      restoreCommits: persistence.restoreCommits.length,
      saveCaptures: persistence.saveCaptures.length,
      saveCompletions: persistence.saveCompletions.length,
      sceneAutosaves: persistence.sceneAutosaves.length,
      errors: [...(status?.errors ?? []), ...(window.__liveCausality?.errors ?? [])],
      overflow: status?.overflow ?? false,
      ...(status?.overflow && {
        collector: window.__continuousStoryFragment,
        details: status.overflowDetails,
      }),
    }
  })
  assert.equal(
    result.overflow,
    false,
    `continuous collector overflow in ${result.collector}: ${JSON.stringify(result.details)}`,
  )
  assert.deepEqual(result.errors, [], 'continuous collector reported an error')
  const { gameRestores, restoreCommits, saveCaptures, saveCompletions } = result
  assert.deepEqual(
    [gameRestores, restoreCommits, saveCaptures, saveCompletions],
    expected,
    'chapter crossed a native persistence operation',
  )
  return result
}

function assertDocument(current, initial) {
  assert.deepEqual(
    [current.document, current.address],
    [initial.document, initial.address],
    'chapter fragment changed its running page',
  )
}

async function retainOpeningFailure(page, out, report) {
  const reader = {
    '001': '__readOpeningMatrix',
    '002': '__readInnEvidence',
    '003': '__readKitchenEvidence',
    '004': '__readMealEvidence',
    '007': '__readErrandArchive',
  }[report.fragment]
  if (!reader || report.contextTraces?.length || page.isClosed()) return
  try {
    const available = await page.evaluate(
      ({ fragment, reader }) =>
        window.__continuousStoryFragment === fragment && typeof window[reader] === 'function',
      { fragment: report.fragment, reader },
    )
    if (!available) return
    const long = report.fragment === '007'
    const native = long
      ? await readLongEvidenceArchive(page)
      : await readEvidenceArchive(page, reader)
    const write = long ? writeLongEvidenceArtifact : writeEvidenceArtifact
    report.failedEvidence = await write(out, `${report.fragment}-failed-trace.json`, native)
  } catch (error) {
    report.failedEvidenceError = String(error)
  }
}

/** Run each fragment against the continuous game document and inspect its actual endpoint. */
export async function continueLiveStory({
  page,
  baseURL,
  engine,
  read,
  until,
  health,
  out,
  plan,
  arrive,
  restoredHandoff,
  park005 = false,
  retainHandoffs = restoredHandoff === undefined,
}) {
  assert(plan.length, 'continuous story has no fragments')
  const fullPlan = chapterStoryPlan(plan.at(-1))
  let previous = restoredHandoff
  const start = fullPlan.length - plan.length
  assert.deepEqual(plan, fullPlan.slice(start), 'unexpected chapter fragment sequence')
  if (park005)
    assert(plan.includes('005') && plan.includes('006'), 'parking requires the 005–006 handoff')
  if (restoredHandoff) {
    assert(start > 0, 'restored diagnostic must begin after the new-game fragment')
    assert.deepEqual(
      [restoredHandoff.fragment, restoredHandoff.engine, restoredHandoff.status],
      [fullPlan[start - 1], engine, 'passed'],
      'diagnostic entry requires an accepted immediate predecessor',
    )
  } else assert.equal(start, 0, 'chapter must begin at the new-game fragment')
  const initial = await census(page)
  for (const fragment of plan) {
    const handler = liveStoryHandlers.get(fragment)
    const report = {
      fragment,
      engine,
      profile: restoredHandoff ? 'continuous-diagnostic' : 'continuous',
      actions: [],
      events: [],
      startedAt: Date.now(),
    }
    const publish = () => {
      report.finishedAt = Date.now()
      return writeEvidenceArtifact(out, `continuous-${fragment}-live.json`, report)
    }
    try {
      health()
      report.first = await census(page)
      assertDocument(report.first, initial)
      report.startState = await read()
      const capture = createLocalCapture({ enabled: false, report, out, health })
      const diagnosticStart = Boolean(restoredHandoff && previous === restoredHandoff)
      if (diagnosticStart) report.restoredHandoff = restoredHandoff.checkpoint
      await handler({
        page,
        baseURL,
        engine,
        report,
        until,
        health,
        out,
        capture,
        previous,
        diagnosticStart,
        park005,
      })
      const last = await census(page)
      assertDocument(last, report.first)
      assertInputLedger(report.actions, { requireReceipts: true })
      assert(
        report.actions.every(
          (action) => action.scope !== 'boundary' && !['F5', 'F9'].includes(action.key),
        ),
        `continuous ${fragment} dispatched a persistence input`,
      )
      report.state = await read()
      const { diagnosticHandoff, ...world } = await readCaptureWorld(page, engine, {
        includeSceneRuntime: fragment === '006' || fragment === '023',
        includeDiagnosticHandoff: retainHandoffs,
      })
      report.world = world
      if (diagnosticHandoff) {
        assert.equal(diagnosticHandoff.document, last.document, 'handoff snapshot changed pages')
        report.diagnosticHandoff = diagnosticHandoff
      }
      assert(
        report.endWorld?.controlReturned &&
          report.route?.status === 'passed' &&
          report.contextTraces?.length === 1,
        `continuous ${fragment} lacks native control or evidence`,
      )
      assertContinuousEndpoint(report)
      report.last = last
      report.session = last
      report.status = 'passed'
    } catch (failure) {
      report.status = 'failed'
      try {
        report.failure = failure?.stack ?? String(failure)
        await retainOpeningFailure(page, out, report)
        await publish()
      } catch (diagnostic) {
        console.error(`could not retain failed fragment ${fragment}`, diagnostic)
      }
      throw failure
    }
    const receipt = await publish()
    previous = report
    await arrive(report, receipt)
  }
}
