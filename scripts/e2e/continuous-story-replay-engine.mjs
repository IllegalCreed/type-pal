import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { repoRoot, runBrowserJourney } from './browser-journey.mjs'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'
import {
  chapterFrameParkingScript,
  installChapterFrameParking,
} from './continuous-frame-parking.mjs'
import { chapterStoryPlan, continueLiveStory } from './continuous-live-story.mjs'
import {
  waitContinuousFragmentRelease,
  waitContinuousPreflightRelease,
} from './continuous-preflight-gate.mjs'
import {
  continuousRecordingScript,
  createContinuousRecording,
} from './continuous-story-recording.mjs'
import { readInnGame, readInnReforge } from './inn-observer.mjs'
import { assertInputLedger, withRecordedInputSession } from './input-ledger.mjs'
import { shushanJourneyBudget } from './shushan-continuous.mjs'
import { installContinuousPersistence } from './story-journey.mjs'
import {
  chapterStorySources,
  dockPlan,
  playSuzhouChapter,
  requestedChapter,
  wholeChapter,
} from './suzhou-chapter.mjs'
import { hillsideVisualPaths } from './temple-return-battle-compare.mjs'
import { yangzhouJourneyBudget } from './yangzhou-chapter.mjs'

const { values } = parseArgs({
  options: {
    game: { type: 'boolean' },
    reforge: { type: 'boolean' },
    headless: { type: 'boolean' },
    headed: { type: 'boolean' },
    'review-hold': { type: 'boolean' },
    hold: { type: 'boolean' },
    record: { type: 'boolean' },
    from: { type: 'string' },
    baihe: { type: 'boolean' },
    guiyin: { type: 'boolean' },
    yangzhou: { type: 'boolean' },
    capital: { type: 'boolean' },
    shushan: { type: 'boolean' },
    chapter: { type: 'boolean' },
    'stop-at': { type: 'string' },
  },
})
assert(!(values.game && values.reforge) && !(values.headless && values.headed))
const engine = values.reforge ? 'reforge' : 'game'
const { headless, record, hold } = values
const fromDock = Boolean(values.from)
assert(
  !(values.baihe || values.guiyin || values.yangzhou || values.capital || values.shushan) ||
    fromDock,
  'chapter checkpoint required',
)
const chapter = requestedChapter(values)
const plan = fromDock ? dockPlan(chapter)(values['stop-at']) : chapterStoryPlan(values['stop-at'])
if (fromDock && wholeChapter(chapter, plan.at(-1)))
  assert(process.send, 'whole chapter requires the paired controller')
// Writing 005 evidence takes real time even without a paired controller.
// Hold Xianglan's departure until the 006 observer and input driver are ready.
const park005 = plan.includes('006')
const game = engine === 'game'
const sourceDirectories = ['data/extracted/data', 'data/extracted/events', 'projects/pal/content']
const dataSources = await Promise.all(
  sourceDirectories.map(async (directory) =>
    (await readdir(resolve(repoRoot, directory), { recursive: true }))
      .filter((entry) => entry.endsWith('.json'))
      .map((entry) => `${directory}/${entry}`),
  ),
)

const titlePaths = ['/extracted/videos/1.mp4', '/extracted/videos/2.mp4']
let introPath = '/extracted/videos/3.mp4'
if (!game) {
  const [manifest, catalog] = await Promise.all(
    ['manifest.json', 'assets/index.json'].map(async (file) =>
      JSON.parse(await readFile(new URL(`../../projects/pal/${file}`, import.meta.url), 'utf8')),
    ),
  )
  for (const role of ['video.startupTrademark', 'video.startupSplash'])
    titlePaths.push(`/projects/pal/${catalog.assets[manifest.assets.roles[role]].path}`)
  if (record) {
    const entry = manifest.entryPoints.find(({ id }) => id === 'new-game')
    assert(entry?.introVideo, 'PAL new-game entry video is missing')
    introPath = `/projects/pal/${catalog.assets[entry.introVideo].path}`
  }
}

const layout =
  'html,body{margin:0!important;width:100vw!important;height:100vh!important;overflow:hidden!important;background:#111!important;display:grid!important;place-items:center!important}' +
  '#screen{display:block!important;width:100vw!important;height:auto!important;max-width:100vw!important;max-height:100vh!important;aspect-ratio:8/5!important;object-fit:contain!important;image-rendering:pixelated!important}'

async function openTitle({ page, baseURL, read, until, execute }) {
  if (!record)
    await page.addInitScript((css) => {
      const install = () => {
        if (!document.head || document.getElementById('continuous-layout')) return
        const style = document.createElement('style')
        style.id = 'continuous-layout'
        style.textContent = css
        document.head.appendChild(style)
      }
      if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', install, { once: true })
      else install()
    }, layout)
  await page.goto(game ? baseURL : `${baseURL}/?menu`)
  await until(
    async () => {
      const optOut = page.getByRole('button', { name: '拒绝', exact: true })
      if (await optOut.isVisible()) await optOut.click()
      const enter = page.locator('#boot-loading-enter-btn')
      if (await enter.isVisible()) await enter.click()
      const overlay = page.getByText('点击屏幕开始 / Click to start', { exact: true })
      if (await overlay.isVisible()) await overlay.click()
      const video = await page.evaluate(() => {
        const player = document.querySelector('video')
        return (
          player && {
            path: player.currentSrc || player.src,
            playing: !player.paused && player.currentTime > 0,
          }
        )
      })
      if (!video) {
        const state = await read()
        return game
          ? state.ready && state.menu?.kind === 'opening'
          : state.boot?.opening?.phase === 'menu' && state.boot.opening.selectedId === 'new-game'
      }
      if (!video.playing) return false
      assert(titlePaths.includes(new URL(video.path).pathname), 'unexpected title video')
      await execute({
        key: 'Enter',
        scope: 'boundary',
        phase: 'bootstrap',
        reason: 'close continuous title prelude',
      })
      await until(
        () =>
          page.evaluate(() => {
            const player = document.querySelector('video')
            return player && (player.currentSrc || player.src)
          }),
        (next) => next !== video.path,
        'continuous title prelude closes',
        60000,
      )
      return false
    },
    Boolean,
    'continuous browser boot',
    60000,
  )
}

await runBrowserJourney({
  name: `continuous-${engine}`,
  packageName: `@type-pal/${engine}`,
  environment: {
    ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
    CONTINUOUS_CHAPTER_ENGINE: engine,
    CONTINUOUS_CHAPTER: String(chapter),
    Q2_DEFEAT_ENGINE: engine,
    Q2_BOSS_FOREGROUND: '0',
    SUZHOU_ARRIVAL_ENGINE: engine,
  },
  arguments: [headless ? '--headless' : '--headed'],
  browserArgs: [
    ...(headless ? [] : ['--window-size=756,982', `--window-position=${game ? 0 : 756},0`]),
    // Chapter two reads the native canvas, backdrop, tint and captured surface
    // synchronously on every presentation. Keep those 2D surfaces CPU-side.
    ...(fromDock && record && headless ? ['--disable-accelerated-2d-canvas'] : []),
    ...(record
      ? [
          '--mute-audio',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          '--disable-backgrounding-occluded-windows',
        ]
      : []),
  ],
  viewport: { width: record ? 1360 : 756, height: 900 },
  journeyTimeoutMs:
    chapter === 8
      ? shushanJourneyBudget(plan, hold || values['review-hold'])
      : chapter === 5
        ? yangzhouJourneyBudget(plan, hold || values['review-hold'])
        : continuousJourneyBudget(plan.length, hold || values['review-hold']),
  traceConfig: fromDock
    ? 'scripts/e2e/suzhou-chapter.config.mts'
    : 'scripts/e2e/continuous-chapter.config.mts',
  initScripts: [
    ...(fromDock
      ? [
          `(${installContinuousPersistence})({recordRestore:true});${chapterFrameParkingScript(chapter, plan)}`,
        ]
      : [installContinuousPersistence]),
    ...(park005 ? [installChapterFrameParking] : []),
    ...(record ? [continuousRecordingScript(chapter, plan)] : []),
  ],
  sources: [
    'projects/pal/manifest.json',
    'projects/pal/assets/index.json',
    ...dataSources.flat(),
    ...(fromDock ? await chapterStorySources(engine, plan) : []),
    ...hillsideVisualPaths,
  ],
  journey: async ({ newPage, baseURL, out, until, health, report: browser }) => {
    health()
    await waitContinuousPreflightRelease(process, {
      directory: out,
      revision: browser.revision,
      hashes: browser.hashes,
      dependencies: browser.dependencies,
    })
    const page = await newPage(`continuous-${engine}`)
    const read = () => page.evaluate(game ? readInnGame : readInnReforge)
    const recording = record
      ? createContinuousRecording({ page, out, engine, health, chapter })
      : null
    const report = {
      engine,
      mode: 'continuous',
      storyOnly: true,
      execution: 'fragment-drivers',
      fragments: [],
      actions: [],
    }
    const publish = () =>
      writeFile(resolve(out, 'continuous-report.json'), `${JSON.stringify(report, null, 2)}\n`)
    try {
      if (!fromDock) {
        await withRecordedInputSession({
          keyboard: page.keyboard,
          record: (action) => report.actions.push(action),
          body: (execute) => openTitle({ page, baseURL, read, until, execute }),
        })
        await page.screenshot({ path: resolve(out, 'continuous-title.png') })
        await recording?.arm(introPath)
      }
      const run = fromDock ? playSuzhouChapter : continueLiveStory
      await run({
        from: values.from,
        recording,
        page,
        baseURL,
        engine,
        read,
        until,
        health,
        out,
        plan,
        park005,
        arrive: async (fragment, receipt) => {
          if (park005 && fragment.fragment === '005')
            assert(
              fragment.framePark && fragment.frameParkId,
              '005 reached gate without a native frame park',
            )
          if (park005 && fragment.fragment === '006')
            assert(fragment.frameResume, '006 reached gate without a native frame release')
          report.fragments.push({ fragment: fragment.fragment, receipt })
          report.actions.push(
            ...fragment.actions.map((action) => ({
              ...action,
              fragment: fragment.fragment,
            })),
          )
          if (recording) {
            report.frameTiming ??= {}
            report.frameTiming[fragment.fragment] = await recording.mark(fragment.fragment)
            // Once both last-stage receipts are sent the controller can reject
            // the comparison and close the pages. Preserve each complete raw
            // take first. Publishing still requires the paired verdict.
            if (fragment.fragment === plan.at(-1)) await recording.finish()
          }
          await waitContinuousFragmentRelease(process, {
            fragment: fragment.fragment,
            receipt,
            hold,
            reviewHold: values['review-hold'],
            terminal: fragment.fragment === plan.at(-1),
          })
        },
      })
      assert.equal(
        report.actions.filter(({ reason }) => reason === '新的故事').length,
        fromDock ? 0 : 1,
      )
      assertInputLedger(report.actions, { requireReceipts: true })
      report.sceneAutosaves = await page.evaluate(
        () => window.__readContinuousPersistence().sceneAutosaves,
      )
      report.status = 'passed'
    } catch (error) {
      report.status = 'failed'
      report.error = String(error)
      await recording?.abort().catch((cleanup) => {
        report.recordingCleanupError = String(cleanup)
      })
      try {
        await publish()
      } catch (diagnostic) {
        // Preserve the original error for the outer browser report.
        console.error('could not retain failed continuous report', diagnostic)
      }
      throw error
    }
    await publish()
  },
})
