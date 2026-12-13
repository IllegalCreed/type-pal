import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback, recordStandingPartyInput } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import {
  readLongEvidenceArchive,
  readLongEvidenceArtifact,
  writeLongEvidenceArtifact,
} from './long-evidence.mjs'
import { NIGHT_CASES, NIGHT_SCENES, NIGHT_START } from './night-exit-route.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export async function runNightExit(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: {
      engine: { type: 'string' },
      from: { type: 'string' },
      case: { type: 'string', default: 'story' },
      capture: { type: 'boolean' },
    },
  })
  const { engine, case: mode } = options
  assert(Object.hasOwn(NIGHT_CASES, mode), '014 case must be story or stairs')
  const journey = NIGHT_CASES[mode]
  assert(!live || mode === 'story', 'live chapter only admits the main nighttime escape route')
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '014 requires its own formal 013 report')
  const game = engine === 'game'
  const scene = NIGHT_START.scene
  function verifyRestore(archive, expected) {
    assert.equal(archive.overflow, false)
    assert.deepEqual(archive.errors, [])
    if (!game) return assertReforgeRestoreInput(archive, expected)
    assert.equal(archive.gameRestores.length, 1)
    assert.equal(archive.gameRestores[0].source, 'commit:loadGameFromSlot')
    return assertBoatGameRestore(expected, archive.gameRestores[0].payload)
  }
  const { predecessor, input } = live
    ? {}
    : await (async () => {
        const reportPath = resolve(options.from)
        const reportBytes = await readFile(reportPath)
        const previous = JSON.parse(reportBytes)
        assert.equal(previous.profile, 'verify')
        assert.equal(previous.kind, 'verify')
        assert.equal(previous.case, 'story')
        assert.equal(previous.route.status, 'passed')
        assert.equal(previous.checks.terminalSave, 'passed')
        assert.equal(previous.checks.terminalRestore, 'passed')
        assert.equal(previous.persistence.freshContext, true)
        const predecessor = {
          report: reportPath,
          reportSha256: sha256(reportBytes),
          sha256: previous.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, terminal],
        } = await readCheckpointInput(predecessor, engine, '013')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        assert.equal(terminal.binding.status, 'verified')
        const input = await readFile(terminal.path)
        assert.equal(sha256(input), terminal.sha256)

        const { value: archivedFresh, binding } = await readLongEvidenceArtifact(
          dirname(reportPath),
          previous.contextTraces[1],
        )
        assert.equal(binding.status, 'verified')
        verifyRestore(archivedFresh, payload)
        return { predecessor, input }
      })()

  const sceneOf = (state) => continuousScene(state, engine)
  const grid = (state) => continuousGrid(state.position, engine)
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, completion) =>
    sceneOf(state) === completion.scene && equal(grid(state), completion.position)

  function readNativePage() {
    const gs = window.__tpgs
    const dialog = gs.dialogBox
    if (!dialog || !['waiting-page-key', 'waiting-end-key'].includes(dialog.phase)) return null
    return {
      key: JSON.stringify([
        gs.eventCursor?.ip,
        dialog.style,
        dialog.titleText,
        dialog.shownLines,
        dialog.currentLineText,
      ]),
      text: [...dialog.shownLines, dialog.currentLineText].filter(Boolean).join('\n'),
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-014-night-exit-${mode}${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/night-exit-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        `${islandEntranceObserverScript(NIGHT_SCENES, { compactReforgeScenes: options.capture ? ['s004'] : [] })};${palacePresentationObserver(engine, NIGHT_SCENES, !game)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'data/extracted/events/all.json',
        'data/extracted/data/event-objects.json',
        'data/extracted/data/tilemap/12.json',
        ...[12, 10, 1, 4].flatMap((id) => [
          `data/extracted/data/tilemap/${id}.json`,
          `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
        ]),
        ...NIGHT_SCENES.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        'projects/pal/content/locale.json',
        'projects/pal/content/ambiences.json',
        'projects/pal/content/sprites.json',
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '014',
          kind: report.profile,
          case: mode,
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
        })
        let page = live?.page,
          phase = 'bootstrap'
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const evidence = () => page.evaluate(() => window.__readErrandRouteEvidence())
        const archive = () => readLongEvidenceArchive(page)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const press = (key, reason, currentScene = scene) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, key, reason, scene: currentScene }),
            record: (action) => report.actions.push(action),
          })
        const waitAt = (completion, name) =>
          until(snapshot, (state) => ready(state) && at(state, completion), name, 22_000)

        const restore = async (bytes, completion, label) => {
          page = await newPage(label)
          if (game) {
            await page.goto(baseURL)
            await until(
              async () => {
                const reject = page.getByRole('button', { name: '拒绝', exact: true })
                if (await reject.isVisible()) await reject.click()
                const enter = page.locator('#boot-loading-enter-btn')
                if (await enter.isVisible()) await enter.click()
                const prompt = page.getByText('点击屏幕开始 / Click to start', { exact: true })
                if (await prompt.isVisible()) await prompt.click()
                const movie = await page.evaluate(() => document.querySelector('video')?.currentSrc)
                if (movie) {
                  await press('Enter', 'close title prelude')
                  await until(
                    () => page.evaluate(() => document.querySelector('video')?.currentSrc),
                    (next) => next !== movie,
                    'title prelude closed',
                  )
                  return false
                }
                return (await snapshot())?.menu?.kind === 'opening'
              },
              Boolean,
              'native title menu',
              60_000,
            )
            const staged = await page.evaluate(async (text) => {
              const { Save } = await import('/src/core/save/api.ts')
              const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
              if ((await Save.listSlots()).length)
                throw new Error('new Game context inherited a slot')
              await Save.saveSlot(1, parseImportedSave(text))
              return serializeSave(await Save.loadSlot(1))
            }, bytes.toString('utf8'))
            assert.equal(sha256(staged), sha256(bytes))
            await press('ArrowDown', 'select continue')
            await until(
              snapshot,
              (s) => s.menu?.kind === 'opening' && s.menu.cursor === 1,
              'continue selected',
            )
            await press('Enter', 'open save selection')
            await until(
              snapshot,
              (s) => s.menu?.kind === 'save-slot' && s.menu.cursor === 0,
              'formal slot selected',
            )
            await press('Enter', 'load formal Game slot')
          } else {
            await page.route('**/__014-checkpoint.json', (route) =>
              route.fulfill({ contentType: 'application/json', body: bytes }),
            )
            await page.goto(`${baseURL}/?e2e-load=%2F__014-checkpoint.json`)
            await until(
              snapshot,
              (s) => s.boot?.checkpointLoad === 'loaded',
              'native Reforge checkpoint loaded',
              60_000,
            )
          }
          const restored = await waitAt(completion, label)
          await waitForOpeningFrame(page, until)
          return { restored, proof: verifyRestore(await archive(), JSON.parse(bytes)) }
        }
        const walk = (leg, beforeFirstInput) =>
          executeFixedRoute({
            page,
            engine,
            plan: fixedRoutePlan(engine, leg),
            scene: leg.scene,
            id: leg.id,
            phase,
            report,
            snapshot,
            ready,
            health,
            evidence,
            beforeFirstInput,
            finished: (state) =>
              at(state, leg.completion) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? state.dialog : state.runtime?.dialogue)
                : ready(state)),
          })

        const readPage = async (state) => {
          if (game) return page.evaluate(readNativePage)
          if (state.runtime?.dialogue?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify(state.runtime.dialogue),
            text: state.runtime.dialogueSlots.find(({ active }) => active)?.visibleText,
          }
        }
        async function confirmDialogue(id, number, end) {
          let lastKey
          let count = 0
          for (;;) {
            const step = await until(
              async () => {
                const state = await snapshot()
                if (count >= number && ready(state) && at(state, end)) return { end: state }
                const dialogue = await readPage(state)
                return dialogue?.key !== lastKey && dialogue
              },
              Boolean,
              `${id} dialogue or control`,
              24_000,
            )
            if (step.end) return step.end
            assert(count++ < number, `unexpected extra page in ${id}`)
            assert(step.text)
            report.pages.push({ ...step, scene: end.scene, id })
            if (capture.enabled)
              assert(
                await capture.readable(
                  step.text,
                  step.key,
                  async () => (await readPage(await snapshot()))?.key,
                ),
              )
            lastKey = step.key
            await press('Enter', 'confirm the currently displayed story page', end.scene)
          }
        }

        const coverPosition = () =>
          page.evaluate((original) => {
            if (original) {
              const cover = window.__tpgs.allEventObjects.find(({ id }) => id === 8)
              return [cover.x, cover.y]
            }
            const cover = window.__rfScene.entities.find(({ id }) => id === 'e8')
            return [16 * (cover.pos.col - cover.pos.row), 8 * (cover.pos.col + cover.pos.row)]
          }, game)

        try {
          const start = live
            ? {
                restored: await until(
                  snapshot,
                  (s) => ready(s) && at(s, NIGHT_START),
                  'live bedroom',
                ),
              }
            : await restore(input, NIGHT_START, 'formal 013 bedroom restored')
          assert.equal(start.restored.facing, 'down')
          if (!live) report.checks.predecessorRestore = start.proof
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'first native bedroom paint',
          )
          await capture.arm(page, { event: 'bedroom-start', scene, grid: NIGHT_START.position })
          const startAtMs = await page.evaluate(() => performance.now())
          for (const leg of journey.route) {
            phase = leg.id
            if (leg.id === journey.stairApproach) {
              const key = leg.holds[0][0]
              report.checks.stairApproachGait = await recordStandingPartyInput(
                page,
                engine,
                0,
                key,
                (beforeFirstInput) => walk(leg, beforeFirstInput),
              )
            } else await walk(leg)
            console.log(`[014/${engine}] ${leg.id} reached`)
            if (leg.id === 'downstairs-to-aunt') {
              phase = 'aunt-sends-party-upstairs'
              await confirmDialogue('aunt', 3, journey.end)
            }
            if (leg.id === 'approach-secret-passage') {
              phase = 'open-secret-passage'
              assert.deepEqual(await coverPosition(), [1376, 288])
              const before = await snapshot()
              assert.equal(before.facing, 'up')
              await press('Enter', 'open the actual secret-passage cover')
              await until(coverPosition, (pos) => equal(pos, [1392, 296]), 'real cover open')
              await waitAt(leg.completion, 'opened passage returns control')
            }
            if (leg.id === 'meet-miao-leader') {
              phase = 'miao-leader-leaves'
              await confirmDialogue('miao-leader', 11, { scene: 's003', position: [140, 69] })
            }
          }
          const end = await snapshot()
          assert(ready(end) && at(end, journey.end))
          report.endWorld = {
            scene: journey.end.scene,
            position: end.position,
            facing: end.facing,
            controlReturned: true,
          }
          await waitForOpeningFrame(page, until)
          await page.screenshot({ path: resolve(out, '014-stop.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, {
            event: journey.captureEnd,
            scene: journey.end.scene,
            grid: journey.end.position,
          })
          const rendered = await presentation()
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          assert(rendered.frames.length && rendered.worlds.length && rendered.dialogues.length)
          if (capture.enabled) assert(rendered.media.length)
          report.presentation = await writeEvidenceArtifact(out, '014-presentation.json', rendered)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }

          if (live) {
            await recordLiveStory({ report, out, point: journey.end, archive })
            return
          }
          phase = 'save'
          let bytes
          if (game) {
            const initial = await page.evaluate(() => window.__readErrandStatus().saveCompletions)
            await press(
              'F5',
              'save the first free-control state at the case boundary',
              journey.end.scene,
            )
            await until(
              () => page.evaluate(() => window.__readErrandStatus().saveCompletions),
              (completions) => completions === initial + 1,
              'native end save committed',
            )
            bytes = Buffer.from(
              await page.evaluate(async () => {
                const { Save } = await import('/src/core/save/api.ts')
                const { serializeSave } = await import('/src/tools/save-io.ts')
                return serializeSave(await Save.loadSlot(1))
              }),
            )
          } else {
            bytes = Buffer.from(
              JSON.stringify(await page.evaluate(() => window.__tpE2e.dumpSave())),
            )
          }
          const trace = await archive()
          assert.equal(trace.overflow, false)
          assert.deepEqual(trace.errors, [])
          let captureProof
          if (game) {
            const saved = trace.saveCaptures.at(-1)
            const completion = trace.saveCompletions.at(-1)
            assert.equal(completion.captureSeq, saved.seq)
            assert(saved.order < completion.order)
            assertBoatGameSaveCapture(JSON.parse(bytes), saved.payload)
            captureProof = { inputOrder: saved.order, acknowledgementOrder: completion.order }
          }
          report.contextTraces = [await writeLongEvidenceArtifact(out, '014-trace.json', trace)]
          await writeFile(resolve(out, '014.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '014.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
            ...(captureProof && { captureProof }),
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'restore'
          const fresh = await restore(bytes, journey.end, 'fresh end checkpoint')
          assert.equal(fresh.restored.facing, end.facing)
          phase = 'fresh-control'
          await walk(journey.fresh)
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '014-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...fresh.proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const trace = await archive().catch(() => null)
            if (trace)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '014-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '014-rejected-presentation.json',
                rendered,
              )
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runNightExit()
