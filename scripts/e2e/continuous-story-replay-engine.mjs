import assert from 'node:assert/strict'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { boatLeaderAtPatrolRow } from './boat-contract.mjs'
import { runBrowserJourney } from './browser-journey.mjs'
import { readCaptureWorld } from './capture-local.mjs'
import {
  installCommittedRoutePlayback,
  replayCommittedRoute,
  replayFacingInput,
} from './committed-route.mjs'
import { assertContinuousAcceptance } from './continuous-acceptance.mjs'
import { continuousJourneyBudget, manualInteractionTarget } from './continuous-action-policy.mjs'
import {
  assertContinuousWorldCheckpoint,
  assertRecordedStoryEndpoint,
  readContinuousAttendantReturn,
  readContinuousKitchenHandoff,
} from './continuous-checkpoint.mjs'
import { continueLiveStory, liveStoryHandlers } from './continuous-live-story.mjs'
import { waitContinuousPreflightRelease } from './continuous-preflight-gate.mjs'
import {
  continuousRecordingScript,
  createContinuousRecording,
} from './continuous-story-recording.mjs'
import {
  assertContinuousCheckpoint,
  CHAPTER_SCENES,
  CONTINUOUS_STORY_FRAGMENTS,
  continuousPlaybackActions,
} from './continuous-story.mjs'
import { readBoatGame, readErrandReforge } from './errand-observer.mjs'
import { readEvidenceArchive } from './evidence-transport.mjs'
import { innCausalObserverScript, readInnGame, readInnReforge } from './inn-observer.mjs'
import { assertInputLedger, withRecordedInputSession } from './input-ledger.mjs'
import { ISLAND_SCENES, islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { kitchenHandoffReady, readKitchenContract } from './kitchen-contract.mjs'
import { decodeLongEvidence, writeLongEvidenceArtifact } from './long-evidence.mjs'
import { liveStoryObservation, waitLiveRouteObservation } from './story-journey.mjs'

const args = process.argv.slice(2),
  engine = args.includes('--reforge') ? 'reforge' : 'game',
  headless = args.includes('--headless'),
  hold = args.includes('--hold'),
  chapter = args.includes('--chapter'),
  record = args.includes('--record'),
  stopAt = args.includes('--stop-at') ? args[args.indexOf('--stop-at') + 1] : null,
  tapePath = args[args.indexOf('--tape') + 1]
assert(tapePath, 'continuous replay requires --tape')
const tape = JSON.parse(await readFile(resolve(tapePath), 'utf8'))
const acceptance = await assertContinuousAcceptance(tape)
assert.equal(tape.mode, 'story-only')
const entries = tape.actions[engine]
const live = [...liveStoryHandlers.keys()]
const liveEnd = live.indexOf(stopAt)
const livePlan = liveEnd >= 0 ? live.slice(0, liveEnd + 1) : chapter && !stopAt ? live : []
assert(
  stopAt === null || entries.some(({ fragment }) => fragment === stopAt) || livePlan.length,
  'unknown continuous story boundary',
)
const contract = await readKitchenContract()
const worldCheckpoints = new Map()
const titlePaths = ['/extracted/videos/1.mp4', '/extracted/videos/2.mp4']
let introPath = '/extracted/videos/3.mp4'
if (engine === 'reforge') {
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
assert.deepEqual(
  entries.map((entry) => entry.fragment),
  CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => id),
)

const read =
  engine === 'game' ? () => page.evaluate(readInnGame) : () => page.evaluate(readInnReforge)
let page
const rawBoundary = () =>
  page.evaluate(() => ({
    order: window.__readErrandDrive(Number.MAX_SAFE_INTEGER).order,
    document: performance.timeOrigin,
    address: location.href,
  }))

async function sealOpeningEvidence(fragment, next, out) {
  const observation = liveStoryObservation(next, [
    islandEntranceObserverScript(next === '007' ? ISLAND_SCENES : CHAPTER_SCENES),
  ])
  // Switch collectors in one browser task. Keep the old archive available for
  // transport while the next collector is already recording this same page.
  await page.evaluate(`(() => {
    globalThis.__closedContinuousArchive = globalThis.__readErrandArchive;
    ${observation};
  })()`)
  const trace = decodeLongEvidence(await readEvidenceArchive(page, '__closedContinuousArchive'))
  await page.evaluate(() => {
    delete window.__closedContinuousArchive
  })
  assert.deepEqual(
    [trace.gameRestores, trace.restoreCommits, trace.saveCaptures, trace.saveCompletions],
    [[], [], [], []],
    `continuous ${fragment} dispatched native persistence`,
  )
  assert.equal(trace.overflow, false, `continuous ${fragment} recorder overflow`)
  assert.deepEqual(trace.errors, [], `continuous ${fragment} recorder reported an error`)
  return writeLongEvidenceArtifact(out, `continuous-${fragment}-trace.json`, trace)
}

const report = {
  engine,
  mode: 'continuous',
  storyOnly: true,
  acceptance,
  fragments: [],
  actions: [],
  operations: [],
}
const stateKey = (state) =>
  JSON.stringify(
    engine === 'game'
      ? {
          scene: state.scene,
          mode: state.mode,
          frame: state.frame,
          dialog: state.dialog,
          menu: state.menu,
          event: state.event,
          loading: state.loading,
          fading: state.fading,
        }
      : {
          scene: state.scene,
          position: state.runtime?.position,
          facing: state.runtime?.facing,
          dialogue: state.runtime?.dialogue,
          scriptRunning: state.runtime?.scriptRunning,
          presentationBusy: state.runtime?.presentationBusy,
          menuActive: state.runtime?.menuActive,
        },
  )
const boatPatrolRows = new Map([
  ['006:miao-leader-approach', 75.75],
  ['006:miao-leader-contact', 72.25],
  ['006:s003/e44', 71.75],
])
const isDialogueWaiting = (state) =>
  engine === 'game'
    ? ['waiting-page-key', 'waiting-end-key'].includes(state.dialog?.phase)
    : state.runtime?.dialogue?.phase === 'waiting-input'
const isDialogueAction = (action) =>
  /dialogue|confirmation|interact|dialog|full-dialogue|rendered/iu.test(String(action.reason ?? ''))
const isMenuAction = (action) =>
  /menu navigation toward|selected wine use|menu cancel/iu.test(String(action.reason ?? ''))
const isContinuousBoundaryReady = (state) =>
  engine === 'game'
    ? state.ready &&
      state.mode === 'explore' &&
      !state.event &&
      !state.dialog &&
      !state.menu &&
      !state.loading &&
      !state.fading &&
      !state.video
    : !!state.runtime &&
      !state.runtime.scriptRunning &&
      !state.runtime.dialogue &&
      !state.runtime.presentationBusy &&
      !state.runtime.menuActive &&
      !state.runtime.battleActive &&
      state.runtime.fadeBlack === 0 &&
      !state.runtime.ditherActive
const waitForActionReady = async (action, until) => {
  if (action.key !== 'Enter' || !isDialogueAction(action)) return
  // Manual interaction is the input that opens the dialogue; waiting for a dialogue first
  // deadlocks on entities such as e62/e19. Only confirmation presses wait for an existing page.
  if (manualInteractionTarget(action)) return true
  const state = await until(
    read,
    (next) =>
      isDialogueWaiting(next) ||
      (engine === 'game' &&
        !next.dialog &&
        next.lastLine?.text &&
        String(action.reason).endsWith(String(next.lastLine.text))),
    `continuous dialogue ready: ${action.reason}`,
    90000,
  )
  return !(
    engine === 'game' &&
    !isDialogueWaiting(state) &&
    state.lastLine?.text &&
    String(action.reason).endsWith(String(state.lastLine.text))
  )
}
const waitForActionProgress = async (before, action, until) => {
  if (!isDialogueAction(action)) return
  await until(
    read,
    (next) => stateKey(next) !== before,
    `continuous dialogue consumed: ${action.reason}`,
    30000,
  )
}

const waitRelease = (fragment) =>
  new Promise((resolveRelease, reject) => {
    const timer = setTimeout(
      () => finish(new Error(`barrier release timeout ${fragment}`)),
      hold ? 12 * 60 * 60 * 1000 : 180000,
    )
    const interrupted = () => finish(new Error(`continuous runner interrupted at ${fragment}`))
    const onMessage = (message) =>
      finish(
        message?.release === fragment
          ? null
          : new Error(`unexpected barrier release ${message?.release}`),
      )
    const finish = (error) => {
      clearTimeout(timer)
      process.removeListener('message', onMessage)
      process.removeListener('disconnect', interrupted)
      process.removeListener('SIGTERM', interrupted)
      process.removeListener('SIGINT', interrupted)
      if (error) reject(error)
      else resolveRelease()
    }
    process.once('message', onMessage)
    process.once('disconnect', interrupted)
    process.once('SIGTERM', interrupted)
    process.once('SIGINT', interrupted)
  })

const LAYOUT_STYLE =
  'html,body{margin:0!important;width:100vw!important;height:100vh!important;overflow:hidden!important;background:#111!important;display:grid!important;place-items:center!important}' +
  '#screen{display:block!important;width:100vw!important;height:auto!important;max-width:100vw!important;max-height:100vh!important;aspect-ratio:8/5!important;object-fit:contain!important;image-rendering:pixelated!important}'

await waitContinuousPreflightRelease()

await runBrowserJourney({
  name: `continuous-${engine}`,
  packageName: `@type-pal/${engine}`,
  environment: {
    ...(engine === 'game' ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
    ...(livePlan.length
      ? {
          CONTINUOUS_CHAPTER_ENGINE: engine,
          Q2_DEFEAT_ENGINE: engine,
          Q2_BOSS_FOREGROUND: '0',
          SUZHOU_ARRIVAL_ENGINE: engine,
        }
      : {}),
  },
  arguments: [headless ? '--headless' : '--headed'],
  browserArgs: [
    ...(headless
      ? []
      : ['--window-size=756,982', `--window-position=${engine === 'game' ? 0 : 756},0`]),
    ...(record
      ? [
          '--mute-audio',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          '--disable-backgrounding-occluded-windows',
        ]
      : []),
  ],
  viewport: { width: 756, height: 900 },
  journeyTimeoutMs: continuousJourneyBudget(entries.length + livePlan.length, hold),
  traceConfig: livePlan.length
    ? 'scripts/e2e/continuous-chapter.config.mts'
    : engine === 'game'
      ? 'scripts/e2e/game-inn.config.mts'
      : 'scripts/e2e/reforge-inn.config.mts',
  initScripts: [
    ...(record ? [continuousRecordingScript()] : []),
    ...(livePlan.length
      ? [liveStoryObservation('001', [islandEntranceObserverScript(CHAPTER_SCENES)])]
      : [innCausalObserverScript(), installCommittedRoutePlayback]),
  ],
  sources: [
    'scripts/e2e/continuous-story.mjs',
    'scripts/e2e/continuous-story-replay-engine.mjs',
    'scripts/e2e/continuous-story-replay-both.mjs',
    'scripts/e2e/continuous-preflight-gate.mjs',
    'scripts/e2e/committed-route.mjs',
    'scripts/e2e/continuous-action-policy.mjs',
    'scripts/e2e/continuous-checkpoint.mjs',
    'scripts/e2e/inn-observer.mjs',
    'scripts/e2e/opening-trace-plugin.mjs',
    'scripts/e2e/scene-lifecycle-trace.mjs',
    'packages/game/src/shell/bootstrap.ts',
    'scripts/e2e/inn-trace-plugin.mjs',
    'scripts/e2e/reforge-render-evidence.mjs',
    'packages/reforge/src/world-scene-presentation.ts',
    'packages/reforge/src/render.ts',
  ],
  journey: async ({ newPage, baseURL, out, until, health }) => {
    page = await newPage(`continuous-${engine}`)
    const recording = record ? createContinuousRecording({ page, out, engine, health }) : null
    try {
      await withRecordedInputSession({
        keyboard: page.keyboard,
        record: (action) => report.actions.push(action),
        body: async (execute) => {
          // Install before navigation so the title menu, boot overlay, video handoff and scene all
          // share the same half-window geometry; a post-load style briefly exposes the 1280×800 RF
          // default (and the 960×600 game default) on the main menu.
          await page.addInitScript((css) => {
            const install = () => {
              if (!document.documentElement) return
              if (document.getElementById('continuous-layout')) return
              const style = document.createElement('style')
              style.id = 'continuous-layout'
              style.textContent = css
              document.head?.appendChild(style)
            }
            install()
            if (document.documentElement)
              new MutationObserver(install).observe(document.documentElement, { childList: true })
            else document.addEventListener('DOMContentLoaded', install, { once: true })
          }, LAYOUT_STYLE)
          await page.goto(engine === 'reforge' ? `${baseURL}/?menu` : baseURL)
          await page.addStyleTag({
            content: LAYOUT_STYLE,
          })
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
              if (video) {
                // A newly attached video can have a pending play() even when paused is false.
                if (!video.playing) return null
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
                return null
              }
              const state = await read()
              return engine === 'game'
                ? state.ready && state.menu?.kind === 'opening'
                : state.boot?.opening?.phase === 'menu' &&
                    state.boot.opening.selectedId === 'new-game'
            },
            Boolean,
            'continuous browser boot',
            60000,
          )
          await page.screenshot({ path: resolve(out, 'continuous-title.png') })
          await recording?.arm(introPath)
          for (const entry of entries) {
            const independent = tape.plan.fragments.find(
              (fragment) => fragment.id === entry.fragment,
            ).engines[engine]
            const fragmentReport = {
              fragment: entry.fragment,
              actions: entry.actions.length,
              startedAt: Date.now(),
              startState: await read(),
              ...(livePlan.length ? { first: await rawBoundary() } : {}),
            }
            report.fragments.push(fragmentReport)
            for (const action of continuousPlaybackActions(entry.actions)) {
              health()
              const actionIndex = entry.actions.indexOf(action)
              const actionState = await read(),
                progress = {
                  atMs: Date.now(),
                  engine,
                  fragment: entry.fragment,
                  actionIndex,
                  action,
                  state: actionState,
                }
              await writeFile(
                resolve(out, 'continuous-progress.json'),
                `${JSON.stringify(progress, null, 2)}\n`,
              )
              await appendFile(
                resolve(out, 'continuous-progress-history.jsonl'),
                `${JSON.stringify(progress)}\n`,
              )
              if (action.scene && action.kind === 'down') {
                await until(
                  read,
                  (next) =>
                    next.scene ===
                    (engine === 'game' ? Number(action.scene.slice(1)) + 1 : action.scene),
                  `continuous route scene ${action.scene}`,
                  30000,
                )
              }
              if (action.routeReplay) {
                const route = independent.route?.legs.find(
                  ({ replay }) => replay?.id === action.routeReplay.id,
                )
                const row = boatPatrolRows.get(route?.inputPlan?.id)
                try {
                  if (
                    livePlan.length &&
                    entry.fragment === '003' &&
                    route?.phase === 'kitchen-entry'
                  )
                    fragmentReport.auntHandoff = await until(
                      () => page.evaluate(readContinuousKitchenHandoff, engine),
                      kitchenHandoffReady,
                      '003 hall aunt finished before kitchen entry',
                    )
                  if (
                    livePlan.length &&
                    entry.fragment === '004' &&
                    route?.phase === 'guest-room-exit'
                  )
                    fragmentReport.attendantReturn = await until(
                      () =>
                        page.evaluate(readContinuousAttendantReturn, {
                          engine,
                          after: fragmentReport.first.order,
                        }),
                      Boolean,
                      '004 attendant returned and painted before guest room exit',
                    )
                  await replayCommittedRoute({
                    page,
                    route: action.routeReplay,
                    health,
                    beforeFirstInput:
                      row === undefined
                        ? undefined
                        : () =>
                            until(
                              () =>
                                page.evaluate(engine === 'game' ? readBoatGame : readErrandReforge),
                              (state) => boatLeaderAtPatrolRow(state, row),
                              '006 native patrol before route',
                            ),
                    onInput: (event) =>
                      report.actions.push({
                        ...event,
                        scope: action.scope,
                        fragment: entry.fragment,
                        sourceActionIndex: actionIndex,
                        routeId: action.routeReplay.id,
                      }),
                  })
                } catch (error) {
                  await writeFile(
                    resolve(out, 'continuous-route-failure.json'),
                    JSON.stringify(
                      {
                        fragment: entry.fragment,
                        actionIndex,
                        action,
                        error: String(error),
                        state: await read(),
                        evidence: await page.evaluate(
                          () =>
                            window.__readErrandRouteEvidence?.() ?? window.__readInnEvidence?.(),
                        ),
                      },
                      null,
                      2,
                    ),
                  )
                  throw error
                }
                report.operations.push({
                  fragment: entry.fragment,
                  sourceActionIndex: actionIndex,
                  mode: 'committed-route',
                })
                fragmentReport.actionsApplied = (fragmentReport.actionsApplied ?? 0) + 1
                continue
              }
              let shouldRun
              try {
                if (action.holdTarget) {
                  await replayFacingInput(page, action, (event) =>
                    report.actions.push({
                      ...event,
                      scope: action.scope,
                      fragment: entry.fragment,
                      sourceActionIndex: actionIndex,
                    }),
                  )
                  report.operations.push({
                    fragment: entry.fragment,
                    sourceActionIndex: actionIndex,
                    mode: 'facing-hold',
                  })
                  fragmentReport.actionsApplied = (fragmentReport.actionsApplied ?? 0) + 1
                  continue
                }
                shouldRun = await waitForActionReady(action, until)
              } catch (error) {
                await writeFile(
                  resolve(out, 'continuous-action-failure.json'),
                  `${JSON.stringify(
                    {
                      engine,
                      fragment: entry.fragment,
                      actionIndex,
                      action,
                      state: await read(),
                      innEvidence: await page.evaluate(() => window.__readInnEvidence?.() ?? null),
                      error: String(error),
                    },
                    null,
                    2,
                  )}\n`,
                )
                throw error
              }
              if (shouldRun === false) {
                report.operations.push({
                  fragment: entry.fragment,
                  sourceActionIndex: actionIndex,
                  skipped: 'already-consumed',
                })
                continue
              }
              const before = stateKey(await read())
              await execute({ ...action, fragment: entry.fragment, sourceActionIndex: actionIndex })
              fragmentReport.actionsApplied = (fragmentReport.actionsApplied ?? 0) + 1
              await waitForActionProgress(before, action, until)
              await delay(isMenuAction(action) ? 120 : action.key === 'Enter' ? 80 : 20)
            }
            const state = await until(
              read,
              (next) => {
                try {
                  assertContinuousCheckpoint(entry.fragment, engine, next)
                  return isContinuousBoundaryReady(next)
                } catch {
                  return false
                }
              },
              `continuous ${entry.fragment} semantic boundary`,
              90000,
            )
            const checkpoint = assertContinuousCheckpoint(entry.fragment, engine, state)
            const world = await readCaptureWorld(page, engine)
            await writeFile(
              resolve(out, `continuous-${entry.fragment}-checkpoint.json`),
              `${JSON.stringify({ engine, fragment: entry.fragment, state, world }, null, 2)}\n`,
            )
            assertRecordedStoryEndpoint(state, engine, independent)
            assertContinuousWorldCheckpoint({
              fragment: entry.fragment,
              engine,
              payload: world,
              predecessor: worldCheckpoints.get('002'),
              contract,
            })
            worldCheckpoints.set(entry.fragment, world)
            fragmentReport.state = state
            fragmentReport.checkpoint = checkpoint
            if (livePlan.length) {
              fragmentReport.last = await rawBoundary()
              assert.equal(
                fragmentReport.last.document,
                report.fragments[0].first.document,
                'opening continuation changed its document',
              )
              assert.equal(
                fragmentReport.last.address,
                report.fragments[0].first.address,
                'opening continuation navigated',
              )
            }
            fragmentReport.finishedAt = Date.now()
            await recording?.mark(entry.fragment)
            await page.screenshot({
              path: resolve(out, `continuous-${entry.fragment}-checkpoint.png`),
            })
            if (process.send) process.send({ checkpoint: entry.fragment, engine, state })
            if (stopAt === entry.fragment) {
              await writeFile(
                resolve(out, 'continuous-report.json'),
                `${JSON.stringify(report, null, 2)}\n`,
              )
              return
            }
            if (process.send && (entry.fragment !== '006' || livePlan.length))
              await waitRelease(entry.fragment)
            if (livePlan.length) {
              const next = String(Number(entry.fragment) + 1).padStart(3, '0')
              fragmentReport.contextTrace = await sealOpeningEvidence(entry.fragment, next, out)
              await waitLiveRouteObservation(page, until)
            }
          }
          if (livePlan.length) {
            const added = await continueLiveStory({
              page,
              baseURL,
              engine,
              read,
              until,
              health,
              out,
              plan: livePlan,
              arrive: async (fragment, state) => {
                await recording?.mark(fragment)
                if (!process.send) return
                process.send({ checkpoint: fragment, engine, state })
                if (fragment !== livePlan.at(-1)) await waitRelease(fragment)
              },
            })
            report.fragments.push(...added)
            report.actions.push(
              ...added.flatMap(({ fragment, actions }) =>
                actions.map((action) => ({ ...action, fragment })),
              ),
            )
          }
          if (hold) await waitRelease('finish')
        },
      })
      assertInputLedger(report.actions, { requireReceipts: true })
      await recording?.finish()
      report.status = 'passed'
    } catch (error) {
      report.status = 'failed'
      report.error = String(error)
      await recording?.abort().catch((cleanup) => {
        report.recordingCleanupError = String(cleanup)
      })
      throw error
    } finally {
      await writeFile(
        resolve(out, 'continuous-report.json'),
        `${JSON.stringify(report, null, 2)}\n`,
      )
    }
  },
})
