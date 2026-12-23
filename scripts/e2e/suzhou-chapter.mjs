import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { readableMs, readCaptureWorld } from './capture-local.mjs'
import { census } from './continuous-live-story.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { runSuzhouAlarm } from './suzhou-alarm.mjs'
import { runSuzhouArena } from './suzhou-arena.mjs'
import { runSuzhouCave } from './suzhou-cave.mjs'
import { runSuzhouEncounter } from './suzhou-encounter.mjs'
import { readSuzhouStart } from './suzhou-encounter-route.mjs'
import { runSuzhouFox } from './suzhou-fox.mjs'
import { runSuzhouGate } from './suzhou-gate.mjs'
import { runSuzhouGuardian } from './suzhou-guardian.mjs'
import { observeRouteRelease } from './suzhou-input-turn.mjs'
import { runSuzhouJinyuan } from './suzhou-jinyuan.mjs'
import { runSuzhouRescue } from './suzhou-rescue.mjs'
import { runSuzhouSerpent } from './suzhou-serpent.mjs'
import { runSuzhouTournament } from './suzhou-tournament.mjs'
import { runSuzhouXiaohui } from './suzhou-xiaohui.mjs'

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

export async function playSuzhouChapter(session) {
  const { engine, from, out, page, plan, arrive, recording, health, until } = session
  const counts = engine === 'game' ? [1, 0, 1, 1] : [0, 1, 0, 0]
  const read = () => census(page, counts)
  const dock = await readSuzhouStart(engine, from)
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
      await handlers.get(fragment)(['--engine', engine], {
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
