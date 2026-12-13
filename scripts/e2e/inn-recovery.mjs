import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  PURPLE_PILL,
  RECOVERY_END,
  RECOVERY_FRESH_WALK,
  RECOVERY_SCENES,
  RECOVERY_WALK,
} from './inn-recovery-route.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import {
  readLongEvidenceArchive,
  readLongEvidenceArtifact,
  writeLongEvidenceArtifact,
} from './long-evidence.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export async function runInnRecovery(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: {
      engine: { type: 'string' },
      from: { type: 'string' },
      capture: { type: 'boolean' },
    },
  })
  const { engine } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '013 requires its own formal 012 report')
  const game = engine === 'game'
  const scene = RECOVERY_WALK.scene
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
        } = await readCheckpointInput(predecessor, engine, '012')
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

  function readGameUseMenu() {
    const top = window.__tpgs?.menuStack.at(-1)
    if (top?.kind !== 'inventory') return { active: !!top }
    return {
      active: true,
      panel: 'use',
      phase: top.state.phase,
      cursor: top.state.cursor,
      items: top.state.inventory.map(({ itemId }) => String(itemId)),
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-013-inn-recovery${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/inn-recovery-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        `${islandEntranceObserverScript(RECOVERY_SCENES)};${palacePresentationObserver(engine, RECOVERY_SCENES)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'data/extracted/events/all.json',
        'data/extracted/data/event-objects.json',
        'data/extracted/data/tilemap/12.json',
        'projects/pal/content/items.json',
        'projects/pal/content/maps/map-012.json',
        'projects/pal/content/scenes/s001.json',
        'projects/pal/content/scenes/s002.json',
        'projects/pal/content/locale.json',
        'projects/pal/content/sprites.json',
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '013',
          kind: report.profile,
          case: 'story',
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
            await page.route('**/__013-checkpoint.json', (route) =>
              route.fulfill({ contentType: 'application/json', body: bytes }),
            )
            await page.goto(`${baseURL}/?e2e-load=%2F__013-checkpoint.json`)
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
        const walk = (leg) =>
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
            finished: (state) => ready(state) && at(state, leg.completion),
          })

        const count = () =>
          page.evaluate(
            ({ game, id }) => {
              const inventory = game ? window.__tpgs.inventory : window.__rfWorld.inventory
              return inventory.find(({ itemId }) => String(itemId) === id)?.count ?? 0
            },
            { game, id: PURPLE_PILL },
          )
        const menu = () =>
          page.evaluate(game ? readGameUseMenu : () => window.__observeRecoveryMenu())
        async function selectPurplePill() {
          for (let i = 0; i < 60; i++) {
            const current = await menu()
            let key = game ? 'e' : 'Escape'
            if (current.panel === 'use') {
              assert.equal(current.phase, game ? 'list' : 'pick-item')
              const index = current.items.indexOf(PURPLE_PILL)
              assert(index >= 0, 'purple pill missing from native use menu')
              if (current.cursor === index) return current
              key = current.cursor < index ? 'ArrowRight' : 'ArrowLeft'
            } else if (current.active) {
              assert(!game, 'unexpected Game menu opened before purple pill selection')
              const level = current.levels.at(-1)
              assert(level)
              const target = level.ids.includes('item') ? 'item' : 'use'
              assert(level.ids.includes(target))
              key = level.ids[level.cursor] === target ? 'Enter' : 'ArrowDown'
            }
            await press(key, 'navigate the native use menu')
            await until(menu, (next) => !equal(next, current), 'native menu accepts input', 4000)
          }
          throw new Error('purple pill selection did not reach the native use menu')
        }

        const readPage = async (state) => {
          if (game) return page.evaluate(readNativePage)
          if (state.runtime?.dialogue?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify(state.runtime.dialogue),
            text: state.runtime.dialogueSlots.find(({ active }) => active)?.visibleText,
          }
        }
        async function playStory() {
          let lastKey
          for (let turn = 0; turn < 60; turn++) {
            const step = await until(
              async () => {
                const state = await snapshot()
                if (ready(state) && sceneOf(state) === RECOVERY_END.scene) return { end: state }
                const dialogue = await readPage(state)
                return dialogue?.key !== lastKey && dialogue && { dialogue, scene: sceneOf(state) }
              },
              Boolean,
              'next native dialogue or bedroom control',
              25_000,
            )
            if (step.end) return step.end
            const { dialogue, scene: currentScene } = step
            assert(dialogue.text)
            report.pages.push({ ...dialogue, scene: currentScene })
            if (capture.enabled)
              assert(
                await capture.readable(
                  dialogue.text,
                  dialogue.key,
                  async () => (await readPage(await snapshot()))?.key,
                ),
              )
            lastKey = dialogue.key
            await press('Enter', 'confirm the currently displayed story page', currentScene)
          }
          throw new Error('bedroom did not return native control')
        }

        try {
          const point = { scene, position: RECOVERY_WALK.start }
          const start = live
            ? { restored: await until(snapshot, (s) => ready(s) && at(s, point), 'live aunt room') }
            : await restore(input, point, 'formal 012 aunt room restored')
          assert.equal(start.restored.facing, 'up')
          assert.equal(await count(), 1)
          if (!live) report.checks.predecessorRestore = start.proof
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'first native aunt room field paint',
          )
          await capture.arm(page, { event: 'aunt-room-start', scene, grid: RECOVERY_WALK.start })
          const startAtMs = await page.evaluate(() => performance.now())
          phase = 'walk-to-aunt'
          const atAunt = await walk(RECOVERY_WALK)
          assert.equal(atAunt.facing, 'right')
          phase = 'select-pill'
          const selected = await selectPurplePill()
          assert.equal(selected.items[selected.cursor], PURPLE_PILL)
          report.item = {
            id: PURPLE_PILL,
            countBefore: await count(),
            position: grid(atAunt),
            facing: atAunt.facing,
            selected,
            dispatchedAtMs: await page.evaluate(() => performance.now()),
          }
          phase = 'use-pill'
          await press('Enter', 'use the actually selected purple pill on aunt li')
          console.log(
            `[013/${engine}] selected and confirmed item ${PURPLE_PILL} at ${grid(atAunt)}`,
          )
          phase = 'native-story'
          const end = await playStory()
          assert(at(end, RECOVERY_END), `unexpected first bedroom control position ${grid(end)}`)
          assert.equal(end.facing, 'down')
          report.item.countAfter = await count()
          assert.equal(report.item.countAfter, 0)
          assert(report.pages.length > 0)
          report.endWorld = {
            scene: RECOVERY_END.scene,
            position: end.position,
            facing: end.facing,
            controlReturned: true,
          }
          await waitForOpeningFrame(page, until)
          await page.screenshot({ path: resolve(out, '013-bedroom.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, {
            event: 'bedroom-control',
            scene: RECOVERY_END.scene,
            grid: RECOVERY_END.position,
          })
          const rendered = await presentation()
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          assert(
            rendered.frames.length > 0 &&
              rendered.worlds.length > 0 &&
              rendered.dialogues.length > 0,
          )
          if (capture.enabled) assert(rendered.media.length > 0)
          report.presentation = await writeEvidenceArtifact(out, '013-presentation.json', rendered)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }

          if (live) {
            await recordLiveStory({ report, out, point: RECOVERY_END, archive })
            return
          }
          phase = 'save'
          let bytes
          if (game) {
            const initial = await page.evaluate(() => window.__readErrandStatus().saveCompletions)
            await press('F5', 'save the first free-control state after waking', RECOVERY_END.scene)
            await until(
              () => page.evaluate(() => window.__readErrandStatus().saveCompletions),
              (completions) => completions === initial + 1,
              'native bedroom save committed',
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
          report.contextTraces = [await writeLongEvidenceArtifact(out, '013-trace.json', trace)]
          await writeFile(resolve(out, '013.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '013.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
            ...(captureProof && { captureProof }),
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'restore'
          const fresh = await restore(bytes, RECOVERY_END, 'fresh bedroom checkpoint')
          assert.equal(fresh.restored.facing, end.facing)
          assert.equal(await count(), 0)
          phase = 'fresh-bedroom-control'
          await walk(RECOVERY_FRESH_WALK)
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '013-fresh-trace.json', await archive()),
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
                '013-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '013-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runInnRecovery()
