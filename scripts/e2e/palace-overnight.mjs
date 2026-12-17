import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback, recordStandingPartyInput } from './committed-route.mjs'
import { readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import {
  readCheckpointInput,
  readEvidenceArtifact,
  writeEvidenceArtifact,
} from './evidence-artifact.mjs'
import { readEvidenceArchive } from './evidence-transport.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { islandGameObserverScript } from './island-game-observer.mjs'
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
import {
  assertWaterMoonPalaceGameTrace,
  installWaterMoonPalaceGameObserver,
} from './water-moon-palace-game-observer.mjs'
import { waterMoonPalaceObserverScript } from './water-moon-palace-reforge-trace.mjs'

export async function runPalaceOvernight(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: {
      engine: { type: 'string' },
      from: { type: 'string' },
      capture: { type: 'boolean' },
    },
  })
  const engine = options.engine
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '011 requires its own formal 010 report')
  const game = engine === 'game'
  const scene = 's020'
  const verifyRestore = (archive, expected) => {
    if (game) {
      assertWaterMoonPalaceGameTrace(archive)
      assert.equal(archive.gameRestores.length, 1)
      assert.equal(archive.gameRestores[0].source, 'commit:loadGameFromSlot')
      return assertBoatGameRestore(expected, archive.gameRestores[0].payload)
    }
    assert.equal(archive.overflow, false)
    assert.deepEqual(archive.errors, [])
    return assertReforgeRestoreInput(archive, expected)
  }
  const { predecessor, input } = live
    ? {}
    : await (async () => {
        const reportPath = resolve(options.from)
        const reportBytes = await readFile(reportPath)
        const previous = JSON.parse(reportBytes)
        for (const key of ['profile', 'kind']) assert.equal(previous[key], 'verify')
        assert.equal(previous.case, 'story')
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
        } = await readCheckpointInput(predecessor, engine, '010')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        assert.equal(terminal.binding.status, 'verified')
        const input = await readFile(terminal.path)
        assert.equal(sha256(input), terminal.sha256)

        const readFresh = game ? readEvidenceArtifact : readLongEvidenceArtifact
        const { value: archivedFresh, binding } = await readFresh(
          dirname(reportPath),
          previous.contextTraces[1],
        )
        assert.equal(binding.status, 'verified')

        verifyRestore(archivedFresh, payload)
        return { predecessor, input }
      })()

  const grid = ([col, row]) => (game ? [16 * (col - row), 8 * (col + row)] : [col, row, 0])
  const start = [96, 24]
  const end = [111, 78]
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const ready = (state) =>
    game ? state?.ready : kitchenReady(state, engine) && state.runtime.dialogueSlots?.length === 0
  const at = (state, position) =>
    (game ? state?.scene === 21 : state?.scene === scene) && same(state.position, grid(position))
  const pageKey = (state) => {
    const dialog = game ? state?.dialog : state?.runtime?.dialogue
    if (
      !dialog ||
      !(game
        ? ['waiting-page-key', 'waiting-end-key'].includes(dialog.phase)
        : dialog.phase === 'waiting-input')
    )
      return null
    return JSON.stringify(game ? [state.cursor?.ip, dialog] : dialog)
  }

  const approach = fixedRoutePlan(engine, {
    id: 'medicine-to-palace-door',
    scene,
    start,
    holds: [
      ['ArrowRight', 9],
      ['ArrowDown', 18],
      ['ArrowRight', 6],
      ['ArrowDown', 37],
    ],
    completion: { scene, position: [111, 76], mode: 'dialogue' },
  })
  const walkingProof = fixedRoutePlan(engine, {
    id: 'morning-control',
    scene,
    start: end,
    holds: [['ArrowDown', 1]],
    completion: { scene, position: [111, 79], mode: 'ready' },
  })

  await runStoryJourney(
    {
      name: `${engine}-011-palace-overnight${options.capture ? '-capture' : ''}`,
      packageName: game ? '@type-pal/game' : '@type-pal/reforge',
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/palace-overnight-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 240_000,
      initScripts: [
        installCommittedRoutePlayback,
        `${game ? islandGameObserverScript(installWaterMoonPalaceGameObserver) : waterMoonPalaceObserverScript()};
${palacePresentationObserver(engine)}`,
      ],
      sources: game
        ? [
            ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith('packages/game/')),
            ...PALACE_RENDER_SOURCES,
            ...[
              'data/event-objects.json',
              'data/scene/20.json',
              'data/tilemap/9.json',
              'events/all.json',
              'events/scene-020.json',
              'lookup/strings.json',
              'lookup/words.json',
            ].map((name) => `data/extracted/${name}`),
          ]
        : [
            ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith('packages/reforge/')),
            'projects/pal/manifest.json',
            'projects/pal/content/scenes/s020.json',
            'projects/pal/content/maps/map-009.json',
            'projects/pal/content/items.json',
            'projects/pal/content/locale.json',
            'projects/pal/content/sprites.json',
            'projects/pal/assets/index.json',
          ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '011',
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
        })
        let page = live?.page,
          phase = 'start'
        const snapshot = () =>
          game
            ? page.evaluate(() => window.__waterMoonGameRead())
            : page.evaluate(readErrandReforge)
        const archive = () =>
          game ? readEvidenceArchive(page, '__waterMoonGameArchive') : readLongEvidenceArchive(page)
        const persist = game ? writeEvidenceArtifact : writeLongEvidenceArtifact
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, key, reason, scene }),
            record: (action) => report.actions.push(action),
          })
        const waitAt = (position, name) =>
          until(snapshot, (state) => ready(state) && at(state, position), name, 60_000)

        const restore = async (bytes, position, label) => {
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
            await page.route('**/__011-checkpoint.json', (route) =>
              route.fulfill({ contentType: 'application/json', body: bytes }),
            )
            await page.goto(`${baseURL}/?e2e-load=%2F__011-checkpoint.json`)
            await until(
              snapshot,
              (s) => s.boot?.checkpointLoad === 'loaded',
              'native Reforge checkpoint loaded',
              60_000,
            )
          }
          const restored = await waitAt(position, label)
          await waitForOpeningFrame(page, until)
          return { restored, proof: verifyRestore(await archive(), JSON.parse(bytes)) }
        }
        const walk = (plan, mode, beforeFirstInput) =>
          executeFixedRoute({
            beforeFirstInput,
            page,
            engine,
            plan,
            scene,
            id: plan.id,
            phase,
            report,
            snapshot,
            ready,
            health,
            evidence: () =>
              game
                ? page.evaluate(() => window.__waterMoonGameRouteEvidence())
                : page.evaluate(() => window.__readErrandRouteEvidence()),
            finished: (state) =>
              same(state.position, plan.completion.position) &&
              (mode === 'ready' ? ready(state) : game ? !!state.dialog : !!state.runtime?.dialogue),
          })
        try {
          const restored = live
            ? { restored: await waitAt(start, 'live palace start') }
            : await restore(input, start, 'recovered 010 checkpoint')
          assert.equal(restored.restored.facing, 'left')
          assert(
            game
              ? restored.restored.objects[348].state === 2
              : restored.restored.actors.e348.visible,
          )
          if (!live) report.checks.predecessorRestore = restored.proof
          console.log(`[011/${engine}] ${live ? 'continued from live 010' : 'restored formal 010'}`)
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'same 010 terminal pose has appeared before 011 input',
          )
          await capture.arm(page, { event: 'before-palace-door-route', scene, grid: start })
          phase = 'approach'
          const firstDirection = approach.steps[0].key
          report.approachGait = await recordStandingPartyInput(
            page,
            engine,
            0,
            firstDirection,
            (beforeFirstInput) => walk(approach, 'dialogue', beforeFirstInput),
          )
          console.log(`[011/${engine}] reached the door dialogue by the frozen input plan`)
          phase = 'door-through-morning'
          let previousKey = null
          const finished = (state) =>
            ready(state) &&
            at(state, end) &&
            state.facing === 'up' &&
            (game ? state.objects[348]?.state === 0 : !state.actors.e348?.visible)
          for (let n = 0; n < 100; n++) {
            const state = await until(
              snapshot,
              (s) => finished(s) || (pageKey(s) && pageKey(s) !== previousKey),
              'actual next manual page or morning control',
              30_000,
            )
            if (finished(state)) break
            if (game) assert.equal(state.cursor?.owner, 348)
            const dialog = game ? state.dialog : state.runtime.dialogue
            const key = pageKey(state)
            report.pages.push({
              atMs: Date.now(),
              key: dialog.pageTextIds ?? state.cursor?.ip,
              phase: dialog.phase,
            })
            const rendered = game
              ? [...(dialog.lines ?? []), dialog.text].filter(Boolean).join('\n')
              : state.runtime.dialogueSlots.find(({ active }) => active)?.visibleText
            if (capture.enabled)
              assert(
                await capture.readable(rendered, key, async () => pageKey(await snapshot())),
                'manual page changed during readable hold',
              )
            previousKey = key
            await press('Enter', 'advance an observed native manual page')
          }
          const morning = await snapshot()
          assert(finished(morning), 'the post-overnight scene did not return control')
          report.endWorld = {
            scene,
            position: morning.position,
            facing: morning.facing,
            controlReturned: true,
          }
          console.log(
            `[011/${engine}] morning control after ${report.pages.length} native confirmations`,
          )
          await waitForOpeningFrame(page, until)
          await page.screenshot({ path: resolve(out, '011-morning.png') })
          await capture.finish(page, { event: 'morning-control-returned', scene, grid: end })
          await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await presentation()
          report.presentation = await writeEvidenceArtifact(out, '011-presentation.json', rendered)
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          assert(
            rendered.frames.length > 0 &&
              rendered.worlds.length > 0 &&
              rendered.dialogues.length > 1,
          )
          if (capture.enabled) assert(rendered.media.length > 0)
          if (live) {
            const trace = await archive()
            const triggers = game
              ? trace.events.filter(
                  ({ kind, channel, actor, ip }) =>
                    kind === 'command' && channel === 'trigger' && actor === 348 && ip === 4415,
                )
              : trace.causes.filter(
                  ({ phase, author }) =>
                    phase === 'run-started' &&
                    author?.entity === 'e348' &&
                    author.channel === 'trigger',
                )
            assert.equal(triggers.length, 1, 'one native palace door trigger required')
            report.storyBounds = {
              startAtMs: triggers[0].atMs,
              startOrder: triggers[0].order,
              endAtMs: rendered.frames.at(-1).atMs,
            }
            await recordLiveStory({
              report,
              out,
              point: { scene, position: end, facing: 'up' },
              archive,
              persist,
            })
            return
          }
          phase = 'save'
          let bytes
          if (game) {
            await press('F5', 'save the first post-overnight free-control state')
            await until(
              () => page.evaluate(() => window.__waterMoonGameSaveStatus()),
              (s) => s.completions === 2,
              'native morning save',
            )
            bytes = Buffer.from(
              await page.evaluate(async () => {
                const { Save } = await import('/src/core/save/api.ts')
                const { serializeSave } = await import('/src/tools/save-io.ts')
                return serializeSave(await Save.loadSlot(1))
              }),
            )
          } else
            bytes = Buffer.from(
              JSON.stringify(await page.evaluate(() => window.__tpE2e.dumpSave())),
            )
          const saved = JSON.parse(bytes)
          const trace = await archive()
          const triggers = game
            ? trace.events.filter(
                ({ kind, channel, actor, ip }) =>
                  kind === 'command' && channel === 'trigger' && actor === 348 && ip === 4415,
              )
            : trace.causes.filter(
                ({ phase, author }) =>
                  phase === 'run-started' &&
                  author?.entity === 'e348' &&
                  author.channel === 'trigger',
              )
          assert.equal(triggers.length, 1, 'one native palace door trigger required')
          report.storyBounds = {
            startAtMs: triggers[0].atMs,
            startOrder: triggers[0].order,
            endAtMs: rendered.frames.at(-1).atMs,
          }
          let captureProof
          if (game) {
            assertWaterMoonPalaceGameTrace(trace)
            const save = trace.saveCaptures.at(-1)
            const completion = trace.saveCompletions.at(-1)
            assert.equal(completion.captureSeq, save.seq)
            assert(save.order < completion.order)
            assertBoatGameSaveCapture(saved, save.payload)
            captureProof = { inputOrder: save.order, acknowledgementOrder: completion.order }
          } else {
            assert.equal(trace.overflow, false)
            assert.deepEqual(trace.errors, [])
          }
          report.contextTraces = [await persist(out, '011-trace.json', trace)]
          await writeFile(resolve(out, '011.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '011.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
            ...(captureProof && { captureProof }),
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'fresh-morning-control'
          const fresh = await restore(bytes, end, 'fresh post-overnight checkpoint')
          assert(finished(fresh.restored))
          await walk(walkingProof, 'ready')
          report.contextTraces.push(await persist(out, '011-fresh-trace.json', await archive()))
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...fresh.proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            const trace = await archive().catch(() => null)
            if (trace) report.rejectedTrace = await persist(out, '011-rejected-trace.json', trace)
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '011-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runPalaceOvernight()
