import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { runBaiheArrival } from './baihe-arrival.mjs'
import { readBaiheStart } from './baihe-arrival-route.mjs'
import { runBead } from './baihe-bead.mjs'
import { runBridges } from './baihe-bridges.mjs'
import { runCrypt } from './baihe-crypt.mjs'
import { runGeneral } from './baihe-general.mjs'
import { runBaiheIngredients } from './baihe-ingredients.mjs'
import { runPassage } from './baihe-passage.mjs'
import { runPool } from './baihe-pool.mjs'
import { runBaihePrescription } from './baihe-prescription.mjs'
import { runBaiheRecovery } from './baihe-recovery.mjs'
import { runRedKing } from './baihe-red-king.mjs'
import { runReturn } from './baihe-return.mjs'
import { RETURN_END } from './baihe-return-route.mjs'
import { runTomb } from './baihe-tomb.mjs'
import { capitalDrivers, capitalEntry, capitalPlan, summitGoal } from './capital-chapter.mjs'
import { readableMs, readCaptureWorld } from './capture-local.mjs'
import { census } from './continuous-live-story.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { guiyinDrivers, guiyinEntry, guiyinGoal, guiyinPlan } from './guiyin-chapter.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { runAbbot } from './jade-abbot.mjs'
import { runCourtyard } from './jade-courtyard.mjs'
import { runJadeGate } from './jade-gate.mjs'
import { miaoDrivers, miaoEntry, miaoGoal, miaoPlan } from './miao-chapter.mjs'
import { bedsideGoal, shushanDrivers, shushanEntry, shushanPlan } from './shushan-chapter.mjs'
import { runSuzhouAlarm } from './suzhou-alarm.mjs'
import { runSuzhouArena } from './suzhou-arena.mjs'
import { runSuzhouCave } from './suzhou-cave.mjs'
import { runSuzhouEncounter } from './suzhou-encounter.mjs'
import { readSuzhouStart } from './suzhou-encounter-route.mjs'
import { runSuzhouFox } from './suzhou-fox.mjs'
import { runSuzhouGate } from './suzhou-gate.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'
import { runSuzhouGuardian } from './suzhou-guardian.mjs'
import { observeRouteRelease } from './suzhou-input-turn.mjs'
import { runSuzhouJinyuan } from './suzhou-jinyuan.mjs'
import { runSuzhouRescue } from './suzhou-rescue.mjs'
import { runSuzhouSerpent } from './suzhou-serpent.mjs'
import { describeStorySources } from './suzhou-story.mjs'
import { runSuzhouTournament } from './suzhou-tournament.mjs'
import { runSuzhouXiaohui } from './suzhou-xiaohui.mjs'
import { capitalGoal, yangzhouDrivers, yangzhouEntry, yangzhouPlan } from './yangzhou-chapter.mjs'

const handlers = new Map([
  ['025', runSuzhouEncounter],
  ['026', runSuzhouRescue],
  ['027', runSuzhouJinyuan],
  ['028', runSuzhouArena],
  ['029', runSuzhouTournament],
  ['030', runSuzhouAlarm],
  ['031', runSuzhouSerpent],
  ['032', runSuzhouXiaohui],
  ['033', runSuzhouCave],
  ['034', runSuzhouGuardian],
  ['035', runSuzhouFox],
  ['036', runSuzhouGate],
])
const baihe = new Map([
  ['037', runBaiheArrival],
  ['038', runBaihePrescription],
  ['039', runBaiheIngredients],
  ['040', runBaiheRecovery],
  ['041', runJadeGate],
  ['042', runCourtyard],
  ['043', runAbbot],
  ['044', runPassage],
  ['045', runBead],
  ['046', runTomb],
  ['047', runCrypt],
  ['048', runGeneral],
  ['049', runBridges],
  ['050', runPool],
  ['051', runRedKing],
  ['052', runReturn],
])
export const BAIHE_TERMINAL = '052'
export function baihePlan(last = BAIHE_TERMINAL) {
  const keys = [...baihe.keys()]
  assert(baihe.has(last), 'unregistered Baihe terminal')
  const plan = keys.slice(0, keys.indexOf(last) + 1)
  assert.deepEqual(
    plan,
    Array.from({ length: Number(last) - 36 }, (_, i) => String(i + 37).padStart(3, '0')),
  )
  return plan
}
// One registration drives the CLI, prefix validation, dispatch, terminal
// and final image check. Chapters 5 and 6 deliberately share one native run.
const journeys = [
  {
    chapter: 2,
    option: 'suzhou',
    first: '025',
    route: suzhouPlan,
    drivers: handlers,
    readStart: readSuzhouStart,
    goal: { fragment: '036', end: GATE_END },
  },
  {
    chapter: 3,
    option: 'baihe',
    first: '037',
    route: baihePlan,
    drivers: baihe,
    readStart: readBaiheStart,
    goal: { fragment: BAIHE_TERMINAL, end: RETURN_END },
  },
  {
    chapter: 4,
    option: 'guiyin',
    first: guiyinEntry.fragment,
    route: guiyinPlan,
    drivers: guiyinDrivers,
    readStart: guiyinEntry.readStart,
    goal: guiyinGoal,
  },
  {
    chapter: 5,
    option: 'yangzhou',
    first: yangzhouEntry.fragment,
    route: yangzhouPlan,
    drivers: yangzhouDrivers,
    readStart: yangzhouEntry.readStart,
    goal: capitalGoal,
  },
  {
    chapter: 7,
    option: 'capital',
    first: capitalEntry.fragment,
    route: capitalPlan,
    drivers: capitalDrivers,
    readStart: capitalEntry.readStart,
    goal: summitGoal,
  },
  {
    chapter: 8,
    option: 'shushan',
    first: shushanEntry.fragment,
    route: shushanPlan,
    drivers: shushanDrivers,
    readStart: shushanEntry.readStart,
    goal: bedsideGoal,
  },
  {
    chapter: 9,
    option: 'miao',
    first: miaoEntry.fragment,
    route: miaoPlan,
    drivers: miaoDrivers,
    readStart: miaoEntry.readStart,
    goal: miaoGoal,
  },
]

function journey(chapter) {
  const selected = journeys.find((q) => q.chapter === chapter)
  assert(selected, `unknown chapter ${chapter}`)
  return selected
}
export const checkpointOptions = Object.fromEntries(
  journeys.filter((q) => q.chapter > 2).map((q) => [q.option, { type: 'boolean' }]),
)
export function checkpointArgs(chapter) {
  return chapter <= 2 ? [] : [`--${journey(chapter).option}`]
}
export function requestedChapter(values) {
  const selected = journeys.filter((q) => values[q.option])
  assert(selected.length <= 1, 'choose one chapter')
  return selected[0]?.chapter ?? (values.from ? 2 : 1)
}
export function wholeChapter(chapter, terminal) {
  if (chapter === 1) return terminal === '024'
  return journeys.some((q) => q.chapter === chapter && q.goal.fragment === terminal)
}
export function dockPlan(chapter) {
  return journey(chapter).route
}
export function dockEnd(chapter) {
  return journey(chapter).goal.end
}
export function suzhouPlan(last = '036', first = '025') {
  const keys = [...handlers.keys()]
  assert(handlers.has(first) && handlers.has(last) && first <= last, 'invalid Suzhou range')
  return keys.slice(keys.indexOf(first), keys.indexOf(last) + 1)
}

// One uninterrupted recorder. Suspend its own clock and sound together only
// while both game loops are parked for proof collection and comparison.
function playback(page, recording, health, report, start) {
  return {
    enabled: Boolean(recording),
    async arm(subject, semantic) {
      assert.equal(subject, page)
      await page.evaluate(observeRouteRelease)
      if (!recording) return
      if (start) await recording.arm()
      report.media = { semanticStart: semantic }
    },
    async readable(text, key, readKey) {
      assert(recording && text.trim())
      const end = performance.now() + readableMs(text)
      do {
        health()
        if ((await readKey()) !== key) return false
        await delay(50)
      } while (performance.now() < end)
      return (await readKey()) === key
    },
    async finish(subject, semantic, seal) {
      assert(recording && subject === page)
      report.media.semanticEnd = semantic
      return seal()
    },
  }
}

async function park(page, report, end, holdMedia) {
  report.keyReleases = await page.evaluate(() => globalThis.__chapterInputTurn.close())
  const boundary = {
    fragment: report.fragment,
    scene: end.scene,
    renderId: report.markers.end.frameId,
  }
  report.framePark = await page.evaluate(
    ({ boundary, media }) => {
      const controller = window.__chapterFrameParking
      return controller.atFrameBoundary(async () => {
        const native = controller.park(boundary)
        const audio = media ? await window.__localCapture.parkChapterBoundary(native.id) : null
        return { native, media: audio }
      })
    },
    { boundary, media: holdMedia },
  )
}
async function resume(page, previous, recording, until) {
  const id = previous.framePark.native.id
  // The old collector has been replaced. Reclaim its exported trace while
  // both playback and the media clock are still parked, never during a draw.
  let heap
  if (recording) {
    const client = await page.context().newCDPSession(page)
    try {
      const used = async () => (await client.send('Runtime.getHeapUsage')).usedSize
      const before = await used()
      await client.send('HeapProfiler.collectGarbage')
      heap = { before, after: await used() }
    } finally {
      await client.detach()
    }
  }
  const release = await page.evaluate(
    async ({ id, media }) => {
      const audio = media ? await window.__localCapture.releaseChapterBoundary(id) : null
      return { media: audio, releasedAt: window.__chapterFrameParking.release(id) }
    },
    { id, media: Boolean(recording) },
  )
  await until(
    () => page.evaluate(() => window.__chapterFrameParking.read()),
    (r) => r?.firstOrdinary?.frameId > r?.epoch?.frameId,
    'chapter world resume',
  )
  const native = await page.evaluate((id) => window.__chapterFrameParking.takeResume(id), id)
  assert.deepEqual(native.park, previous.framePark.native)
  return { native, release, heap }
}

function chapterDrivers(plan) {
  const selected = journeys.find((q) => q.first === plan[0])
  assert(selected, 'unregistered chapter start')
  const { route, drivers, readStart } = selected
  assert.deepEqual(plan, route(plan.at(-1)))
  return { drivers, readStart }
}

export async function chapterStorySources(engine, plan) {
  const { drivers } = chapterDrivers(plan)
  const sources = new Set()
  for (const fragment of plan) {
    const declared = await drivers.get(fragment)(['--engine', engine], describeStorySources)
    assert.equal(declared.fragment, fragment, 'mismatched story driver')
    for (const path of declared.sources) sources.add(path)
  }
  return [...sources].sort()
}

export function verifyChapterSources(required, { dependencies, hashes }) {
  const declared = new Set(dependencies.definition.declared)
  for (const [path, hash] of Object.entries(required)) {
    assert(declared.has(path), `undeclared chapter source: ${path}`)
    assert(
      hashes[path] === hash && dependencies.hashes[path] === hash,
      `unbound chapter source: ${path}`,
    )
  }
}

export async function playSuzhouChapter(session) {
  const { engine, from, out, page, plan, arrive, recording, health, until } = session
  const counts = engine === 'game' ? [1, 0, 1, 1] : [0, 1, 0, 0]
  const read = () => census(page, counts)
  const { drivers, readStart } = chapterDrivers(plan)
  const dock = await readStart(engine, from)
  let previous
  for (const fragment of plan) {
    health()
    const terminal = fragment === plan.at(-1)
    const report = {
      fragment,
      engine,
      mode: 'continuous',
      profile: recording ? 'capture' : 'verify',
      startedAt: Date.now(),
      actions: [],
      events: [],
      errors: [],
    }
    const publish = () => writeEvidenceArtifact(out, `continuous-${fragment}-live.json`, report)
    try {
      if (previous) report.first = await read()
      await drivers.get(fragment)(['--engine', engine], {
        ...session,
        report,
        terminal,
        capture: playback(page, recording, health, report, !previous),
        ...(!previous
          ? {
              chapterEntry: fragment,
              dock,
              onLoaded: async () => {
                report.first = await read()
              },
            }
          : {
              resumeChapter: async () => {
                report.frameResume = await resume(page, previous, recording, until)
              },
            }),
        parkChapter: (end) => park(page, report, end, Boolean(recording && !terminal)),
      })
      assertInputLedger(report.actions, { requireReceipts: true })
      const { diagnosticHandoff, ...world } = await readCaptureWorld(page, engine, {
        includeDiagnosticHandoff: true,
      })
      if (engine === 'reforge')
        assert.equal(
          diagnosticHandoff?.status,
          'captured',
          JSON.stringify(diagnosticHandoff?.error),
        )
      report.world = world
      report.diagnosticHandoff = diagnosticHandoff
      report.last = await read()
      for (const sample of [report.first, report.last]) {
        const first = previous?.last ?? report.first
        assert.deepEqual([sample.document, sample.address], [first.document, first.address])
      }
      report.finishedAt = Date.now()
      report.status = 'passed'
    } catch (error) {
      report.status = 'failed'
      report.failure = error.stack
      await publish()
      throw error
    }
    await arrive(report, await publish())
    previous = report
  }
}
