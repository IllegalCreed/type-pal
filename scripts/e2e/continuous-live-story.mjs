import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createLocalCapture, readCaptureWorld } from './capture-local.mjs'
import { runFairyMazeGame } from './fairy-island-maze-game.mjs'
import { runFairyMazeReforge } from './fairy-island-maze-reforge.mjs'
import { runFairyPoolGame } from './fairy-island-pool-game.mjs'
import { runFairyPoolReforge } from './fairy-island-pool-reforge.mjs'
import { runInnAmbush } from './inn-ambush.mjs'
import { runInnDeparture } from './inn-departure.mjs'
import { runInnDoorReturn } from './inn-door-return.mjs'
import { runInnRecovery } from './inn-recovery.mjs'
import { runInnRescue } from './inn-rescue.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { playIslandEntrance } from './island-entrance-play.mjs'
import { runIslandReturn } from './island-return.mjs'
import { runJiuJianxianTeaching } from './jiu-jianxian-teaching.mjs'
import { readLongEvidenceArchive } from './long-evidence.mjs'
import { runMountainTemple } from './mountain-temple.mjs'
import { runNightExit } from './night-exit.mjs'
import { runPalaceFarewell } from './palace-farewell.mjs'
import { runPalaceOvernight } from './palace-overnight.mjs'
import { runReturnToInn } from './return-to-inn.mjs'
import { recordLiveStory, waitLiveRouteObservation } from './story-journey.mjs'
import { runSuzhouArrival } from './suzhou-arrival.mjs'
import { runTempleReturn } from './temple-return.mjs'
import { runWaterMoonPalaceGame } from './water-moon-palace-game.mjs'
import { runWaterMoonPalaceReforge } from './water-moon-palace-reforge.mjs'

const engineDriver = (game, reforge) => (session) =>
  (session.engine === 'game' ? game : reforge)([], session)
const sharedDriver = (run) => (session) => run(['--engine', session.engine], session)
export const liveStoryHandlers = new Map([
  [
    '007',
    async (session) => {
      await waitLiveRouteObservation(session.page, session.until)
      await playIslandEntrance(session)
      await recordLiveStory({
        ...session,
        archive: () => readLongEvidenceArchive(session.page),
        point: session.report.endWorld,
      })
    },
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

async function census(page) {
  const result = await page.evaluate(() => {
    const status = window.__readErrandStatus?.()
    return {
      document: performance.timeOrigin,
      address: location.href,
      saveCaptures: status?.saveCaptures ?? 0,
      saveCompletions: status?.saveCompletions ?? 0,
      errors: [...(status?.errors ?? []), ...(window.__liveCausality?.errors ?? [])],
      overflow: status?.overflow ?? false,
    }
  })
  assert.equal(result.overflow, false, 'continuous collector overflow')
  assert.deepEqual(result.errors, [], 'continuous collector reported an error')
  return result
}

/** A single live page drives the story. Detached boundary observations never restore it. */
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
}) {
  const source = await census(page)
  assert.deepEqual(
    [source.saveCaptures, source.saveCompletions],
    [0, 0],
    'continuous route wrote a save at an earlier story boundary',
  )
  const receipts = []
  for (const fragment of plan) {
    const handler = liveStoryHandlers.get(fragment)
    assert(handler, `missing live story driver ${fragment}`)
    const report = { fragment, engine, profile: 'continuous', actions: [] }
    report.startState = await read()
    report.startedAt = Date.now()
    const capture = createLocalCapture({ enabled: false, report, out, health })
    await handler({
      page,
      baseURL,
      engine,
      report,
      until,
      health,
      out,
      capture,
      previous: receipts.at(-1),
    })
    const end = await census(page)
    for (const field of ['document', 'address', 'saveCaptures', 'saveCompletions'])
      assert.equal(end[field], source[field], `continuous ${fragment} changed live ${field}`)
    assertInputLedger(report.actions, { requireReceipts: true })
    assert(
      report.actions.every(
        (action) => action.scope !== 'boundary' && !['F5', 'F9'].includes(action.key),
      ),
      `continuous ${fragment} dispatched a persistence input`,
    )
    report.state = await read()
    report.world = await readCaptureWorld(page, engine)
    assert(
      report.endWorld?.controlReturned &&
        report.route?.status === 'passed' &&
        report.contextTraces?.length === 1,
      `continuous ${fragment} lacks native control or evidence`,
    )
    report.session = end
    report.finishedAt = Date.now()
    report.status = 'passed'
    await writeFile(
      resolve(out, `continuous-${fragment}-live.json`),
      `${JSON.stringify(report, null, 2)}\n`,
      { flag: 'wx' },
    )
    receipts.push(report)
    await arrive(fragment, report.state)
  }
  return receipts
}
