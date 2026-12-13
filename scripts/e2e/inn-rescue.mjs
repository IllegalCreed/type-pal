import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { innBattleObserver, winInnBattle } from './inn-rescue-battle.mjs'
import {
  INN_RESCUE_END,
  INN_RESCUE_FRESH,
  INN_RESCUE_GUARD,
  INN_RESCUE_ROUTES,
  INN_RESCUE_SCENES,
  INN_RESCUE_START,
} from './inn-rescue-route.mjs'
import { pressRecordedKey, withRecordedInputSession } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import {
  readLongEvidenceArchive,
  readLongEvidenceArtifact,
  writeLongEvidenceArtifact,
} from './long-evidence.mjs'
import {
  restoreTempleSave,
  saveTemple,
  verifyTempleRestore,
} from './mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export async function runInnRescue(args = process.argv.slice(2), live) {
  const { values } = parseArgs({
    args,
    options: {
      engine: { type: 'string' },
      case: { type: 'string', default: 'story' },
      from: { type: 'string' },
      capture: { type: 'boolean' },
    },
  })
  const engine = values.engine
  const mode = values.case
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(mode === 'story' || mode === 'stairs', 'choose --case story or stairs')
  assert(live || values.from, '018 requires the engine-owned formal 017 report')
  const game = engine === 'game'
  const story = mode === 'story'
  assert(!live || story, 'live chapter only admits the main inn rescue route')
  const { predecessor, original } = live
    ? {}
    : await (async () => {
        const previous = resolve(values.from)
        const priorBytes = await readFile(previous)
        const prior = JSON.parse(priorBytes)
        assert.deepEqual(
          [
            prior.status,
            prior.profile,
            prior.route.status,
            prior.case,
            prior.checks.terminalRestore,
          ],
          ['passed', 'verify', 'passed', 'story', 'passed'],
        )
        assert.deepEqual(prior.checkpointWorld, { ...INN_RESCUE_START, controlReturned: true })
        const predecessor = {
          report: previous,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '017')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), save.sha256)
        const { value: priorFresh } = await readLongEvidenceArtifact(
          dirname(previous),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, priorFresh, payload)
        return { predecessor, original }
      })()
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)

  function paintedGamePage() {
    const gs = window.__tpgs
    const box = gs.dialogBox
    if (!box || !['waiting-page-key', 'waiting-end-key'].includes(box.phase)) return null
    const lines = [...box.shownLines, box.currentLineText].filter(Boolean)
    return {
      key: JSON.stringify([gs.eventCursor?.ip, box.style, box.titleText, lines]),
      text: lines.join('\n'),
      caller: gs.eventCursor?.ip,
      owner: gs.eventCursor?.triggerOwnerId,
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-018-inn-rescue-${mode}${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        Q2_DEFEAT_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: story
        ? 'scripts/e2e/inn-rescue.config.mts'
        : `scripts/e2e/night-exit-${engine}.config.mts`,
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        [
          ...(story ? [innBattleObserver(engine)] : []),
          islandEntranceObserverScript(INN_RESCUE_SCENES, {
            compactReforgeScenes: INN_RESCUE_SCENES,
          }),
          palacePresentationObserver(engine, INN_RESCUE_SCENES, !game),
        ].join(';'),
      ],
      sources: [
        'data/extracted/events/all.json',
        ...INN_RESCUE_SCENES.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        ...[1, 10, 12].flatMap((id) => [
          `data/extracted/data/tilemap/${id}.json`,
          `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
        ]),
        'projects/pal/content/ambiences.json',
        'projects/pal/content/locale.json',
        'projects/pal/content/sprites.json',
        'projects/pal/content/shared-scripts.json',
        'projects/pal/content/enemy-teams.json',
        'projects/pal/content/enemies.json',
        'projects/pal/content/battle-fields.json',
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          fragment: '018',
          engine,
          kind: report.profile,
          case: mode,
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          pages: [],
          checks: {},
        })
        let page = live?.page
        let phase = 'restore'
        let scene = INN_RESCUE_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const evidence = () => page.evaluate(() => window.__readErrandRouteEvidence())
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const clock = () => page.evaluate(() => performance.now())
        const record = (input) => report.actions.push(input)
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: { phase, key, reason, scene },
            record,
          })
        const controlAt = (point) =>
          until(snapshot, (state) => ready(state) && at(state, point), phase, 30_000)
        const restore = async (bytes, point, label) => {
          phase = 'restore'
          scene = point.scene
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await controlAt(point)
          assert.equal(state.facing, point.facing)
          await waitForOpeningFrame(page, until)
          return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
        }
        const walk = async (leg, context = 'story') => {
          phase = leg.id
          scene = leg.scene
          await executeFixedRoute({
            page,
            engine,
            plan: fixedRoutePlan(engine, leg),
            scene,
            id: leg.id,
            phase,
            context,
            report,
            snapshot,
            ready,
            health,
            evidence,
            releaseOnCommit: game && story,
            finished: (state) =>
              at(state, leg.completion) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? state.dialog : state.runtime?.dialogue)
                : ready(state)),
          })
          scene = leg.completion.scene
          console.log(`[018/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
        }
        const readPage = async () => {
          if (game) return page.evaluate(paintedGamePage)
          const { runtime } = await snapshot()
          const cue = runtime?.dialogue
          if (cue?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify(cue),
            text: runtime.dialogueSlots.find(({ active }) => active)?.visibleText,
            textIds: cue.pageTextIds,
          }
        }
        const advance = async (id, count, owner) => {
          phase = id
          let priorKey = report.pages.at(-1)?.key
          for (let i = 0; i < count; i++) {
            const next = await until(
              async () => {
                const current = await readPage()
                return current?.text && current.key !== priorKey && current
              },
              Boolean,
              `${id}: a new fully drawn page ${i + 1}/${count}`,
            )
            if (game) assert.equal(next.owner, owner)
            report.pages.push({ ...next, id, scene, atMs: await clock() })
            if (capture.enabled)
              assert(
                await capture.readable(next.text, next.key, async () => (await readPage())?.key),
              )
            await press('Enter', 'confirm the fully drawn story dialogue')
            priorKey = next.key
          }
        }
        const attemptGuardedTile = async () => {
          phase = 'guard-blocked-input'
          const point = INN_RESCUE_GUARD
          const state = await controlAt(point)
          assert(state.routeActors.some(({ col, row }) => col === 142 && row === 45))
          const worldTick = () =>
            page.evaluate(
              (classic) =>
                classic ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick,
              game,
            )
          const startTick = await worldTick()
          const beforeAtMs = await clock()
          const action = { phase, scene, key: 'ArrowRight', holdId: 'blocked-bedroom-step' }
          let endTick
          await withRecordedInputSession({
            keyboard: page.keyboard,
            record,
            body: async (input) => {
              await input({ ...action, kind: 'down', reason: 'attempt to walk past the guard' })
              endTick = await until(
                async () => {
                  const state = await snapshot()
                  assert(
                    ready(state) && at(state, point),
                    'guarded route unexpectedly admitted the player',
                  )
                  return worldTick()
                },
                (tick) => tick >= startTick + 3,
                'the real movement clock consumed the blocked input',
              )
              await input({ ...action, kind: 'up', reason: 'release after the attempted step' })
            },
          })
          const end = await controlAt(point)
          assert.equal(end.facing, point.facing)
          report.guardAttempt = { beforeAtMs, atMs: await clock(), startTick, endTick, point }
        }
        const arm = () => page.evaluate(() => window.__palacePresentation.arm())
        const seal = () => page.evaluate(() => window.__palacePresentation.seal())
        const renderReady = () =>
          until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'world painted',
          )
        const stop = story ? INN_RESCUE_END : INN_RESCUE_GUARD
        try {
          if (live) {
            const start = await controlAt(INN_RESCUE_START)
            assert.equal(start.facing, INN_RESCUE_START.facing)
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              INN_RESCUE_START,
              '017-predecessor',
            )
          }
          await arm()
          await renderReady()
          await capture.arm(page, {
            event: '017-controllable-inn-door',
            scene,
            grid: INN_RESCUE_START.position,
          })
          const startAtMs = await clock()
          const [enterInn, second, third, fourth] = INN_RESCUE_ROUTES[mode]
          await walk(enterInn)
          await advance('aunt', 11, 56)
          await controlAt(enterInn.completion)
          await walk(second)
          await walk(third)
          if (story) {
            phase = 'climb-secret-passage'
            await press('Enter', 'interact with the reachable woodshed ladder')
            await controlAt({ scene, position: [60, -24] })
            await walk(fourth)
            phase = 'interact-with-sack'
            assert.equal(await page.evaluate(() => window.__innVictory.request()), false)
            await press('Enter', 'interact with the sack from the adjacent tile')
            await advance('sack', 9, 27)
            phase = 'guard-battle'
            report.battle = await winInnBattle({ page, engine, press, until, health })
            await advance('after-battle', 6, 27)
          } else {
            await advance('guard', 1, 60)
            await controlAt(third.completion)
            await walk(fourth)
            await attemptGuardedTile()
          }
          phase = 'end-control'
          const end = await controlAt(stop)
          assert.equal(end.facing, stop.facing)
          report.endWorld = {
            scene,
            position: end.position,
            facing: end.facing,
            controlReturned: true,
          }
          await page.screenshot({ path: resolve(out, '018-stop.png') })
          await seal()
          await capture.finish(page, {
            event: story ? 'after-battle-control' : 'guard-refusal',
            scene,
            grid: stop.position,
          })
          const rendered = await presentation()
          assert(rendered.worlds.length && rendered.frames.length)
          assert.deepEqual(rendered.errors, [])
          assert.equal(rendered.overflow, false)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }
          report.presentation = await writeEvidenceArtifact(out, '018-presentation.json', rendered)
          if (story) {
            const battle = await page.evaluate(() => window.__defeat.trace())
            assert.equal(battle.overflow, false)
            assert.deepEqual(battle.errors, [])
            report.battleTrace = await writeEvidenceArtifact(out, '018-battle.json', battle)
            if (live) {
              await recordLiveStory({ report, out, point: stop, archive })
              return
            }
            phase = 'end-save'
            const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
            await writeFile(resolve(out, '018.end.save.json'), bytes, { flag: 'wx' })
            report.checkpoint = {
              path: '018.end.save.json',
              sha256: sha256(bytes),
              byteLength: bytes.length,
            }
            report.checkpointWorld = { ...stop, controlReturned: true }
            report.checks.terminalSave = 'passed'
            report.contextTraces = [await writeLongEvidenceArtifact(out, '018-trace.json', trace)]
            await page.close()
            const proof = await restore(bytes, stop, '018-fresh-context')
            await arm()
            await renderReady()
            await walk(INN_RESCUE_FRESH, 'terminal-restore')
            await page.screenshot({ path: resolve(out, '018-restored.png') })
            await seal()
            report.freshPresentation = await writeEvidenceArtifact(
              out,
              '018-fresh-presentation.json',
              await presentation(),
            )
            report.contextTraces.push(
              await writeLongEvidenceArtifact(out, '018-fresh-trace.json', await archive()),
            )
            report.checks.terminalRestore = 'passed'
            report.persistence = { ...proof, freshContext: true }
          } else {
            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '018-trace.json', await archive()),
            ]
          }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const trace = await archive().catch(() => null)
            if (trace && !report.contextTraces)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '018-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '018-rejected-presentation.json',
                rendered,
              )
            const battle = story
              ? await page.evaluate(() => window.__defeat?.trace()).catch(() => null)
              : null
            if (battle?.events.length && !report.battleTrace)
              report.battleTrace = await writeEvidenceArtifact(
                out,
                '018-rejected-battle.json',
                battle,
              )
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runInnRescue()
