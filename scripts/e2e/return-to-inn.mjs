import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'
import { committedRouteReceipt, installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import {
  readCheckpointInput,
  readEvidenceArtifact,
  writeEvidenceArtifact,
} from './evidence-artifact.mjs'
import {
  executeFixedRoute,
  executeFixedRouteHandoff,
  fixedRoutePlan,
  recordFixedRouteLeg,
} from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey, withRecordedKey } from './input-ledger.mjs'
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
import { RETURN_ROUTE, RETURN_SCENES, returnLegCompletion } from './return-to-inn-route.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export async function runReturnToInn(args = process.argv.slice(2), live) {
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
  assert(live || options.from, '012 requires its own formal 011 report')
  const game = engine === 'game'
  const [first, ...throughRoom] = RETURN_ROUTE
  const room = throughRoom.at(-1)
  const scene = first.scene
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
        } = await readCheckpointInput(predecessor, engine, '011')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        assert.equal(terminal.binding.status, 'verified')
        const input = await readFile(terminal.path)
        assert.equal(sha256(input), terminal.sha256)

        const readPriorTrace = game ? readEvidenceArtifact : readLongEvidenceArtifact
        const { value: archivedFresh, binding } = await readPriorTrace(
          dirname(reportPath),
          previous.contextTraces[1],
        )
        assert.equal(binding.status, 'verified')

        verifyRestore(archivedFresh, payload)
        return { predecessor, input }
      })()

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const grid = (state) => continuousGrid(state.position, engine)
  const sceneOf = (state) => continuousScene(state, engine)
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, completion) =>
    sceneOf(state) === completion.scene && same(grid(state), completion.position)
  const settledExp = { e206: 2, e207: 1, e208: 4, e209: 5 }

  async function waitForRouteOrEncounter() {
    let timer
    const encounter = new Promise((resolve) => {
      const observe = () => {
        const battle = window.__islandBattle?.read()
        if (battle) resolve({ battle })
        else timer = setTimeout(observe, 12)
      }
      observe()
    })
    try {
      return await Promise.race([window.__routeWait(), encounter])
    } finally {
      clearTimeout(timer)
    }
  }

  function observeBattleWorld({ game, entityId }) {
    if (game) {
      const gs = window.__tpgs
      const entity = gs.allEventObjects.find(({ id }) => `e${id}` === entityId)
      return {
        party: gs.partyMembers,
        level: gs.Exp.rgPrimaryExp[0].wLevel,
        exp: gs.Exp.rgPrimaryExp[0].wExp,
        cash: gs.dwCash,
        hidden: entity ? entity.sState < 0 && entity.sVanishTime > 0 : null,
      }
    }
    const world = window.__rfWorld
    const entity = window.__rfScene.entities.find(({ id }) => id === entityId)
    return {
      party: world.party.map(({ id }) => id),
      level: world.party[0].level,
      exp: world.party[0].exp,
      cash: world.money,
      hidden: entity ? !!entity.hidden : null,
    }
  }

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
      caller: gs.eventCursor?.triggerOwnerId,
      text: [...dialog.shownLines, dialog.currentLineText].filter(Boolean).join('\n'),
    }
  }

  // Keep actual actor commits and paints in capture; formal verify also keeps each
  // causal event's full duplicate actor and world snapshot.
  const compactReforgeScenes = !game && options.capture ? ['s019', 's005', 's004'] : []

  await runStoryJourney(
    {
      name: `${engine}-012-return-to-inn${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/return-to-inn-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 240_000,
      initScripts: [
        installCommittedRoutePlayback,
        `${islandEntranceObserverScript(RETURN_SCENES, { compactReforgeScenes })};${palacePresentationObserver(engine, RETURN_SCENES)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'scripts/e2e/return-to-inn-route.json',
        ...RETURN_SCENES.map((id) => `projects/pal/content/scenes/${id}.json`),
        ...[9, 8, 119, 25, 7, 3, 2, 1, 10, 12].map((id) =>
          game
            ? `data/extracted/data/tilemap/${id}.json`
            : `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
        ),
        ...(game
          ? [
              ...PALACE_RENDER_SOURCES,
              'data/extracted/data/event-objects.json',
              'data/extracted/events/all.json',
            ]
          : [
              'projects/pal/manifest.json',
              'projects/pal/content/locale.json',
              'projects/pal/content/sprites.json',
              'projects/pal/assets/index.json',
            ]),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '012',
          kind: report.profile,
          case: 'story',
          compactReforgeScenes,
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
          encounters: [],
        })
        let page = live?.page,
          phase = 'start'
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const evidence = (afterOrder) =>
          page.evaluate((order) => window.__readErrandRouteInterval(order), afterOrder)
        const archive = () => readLongEvidenceArchive(page)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const press = (key, reason, currentScene) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, key, reason, scene: currentScene ?? scene }),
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
            await page.route('**/__012-checkpoint.json', (route) =>
              route.fulfill({ contentType: 'application/json', body: bytes }),
            )
            await page.goto(`${baseURL}/?e2e-load=%2F__012-checkpoint.json`)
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
        const planFor = (leg, completion) =>
          fixedRoutePlan(engine, { id: leg.actor, ...leg, completion })
        const walk = (leg, completion) =>
          executeFixedRoute({
            page,
            engine,
            plan: planFor(leg, completion),
            scene: leg.scene,
            id: leg.actor,
            phase,
            report,
            snapshot,
            ready,
            health,
            evidence,
            finished: (state) => ready(state) && at(state, completion),
          })
        const readBattle = () => page.evaluate(() => window.__islandBattle?.read() ?? null)

        async function settle({ entityId, teamId, allowed }) {
          assert(allowed && Object.hasOwn(settledExp, entityId), 'unexpected return encounter')
          assert(
            !report.encounters.some((entry) => entry.entityId === entityId),
            'encounter repeated',
          )
          const encounter = { entityId, teamId, screens: [], status: 'entered' }
          report.encounters.push(encounter)
          const launch = await snapshot()
          assert.equal(sceneOf(launch), 's015')
          encounter.position = grid(launch)
          encounter.before = await page.evaluate(observeBattleWorld, { game, entityId })
          assert.deepEqual(encounter.before.party, game ? [0] : ['li-xiaoyao'])
          assert.equal(encounter.before.hidden, false)
          const sameEncounter = (battle) => {
            assert(battle?.allowed && battle.entityId === entityId && battle.teamId === teamId)
            return battle
          }
          await until(readBattle, (battle) => sameEncounter(battle).ready, 'actual first command')
          assert.deepEqual(
            await page.evaluate(() => [
              window.__islandBattle.request(),
              window.__islandBattle.request(),
            ]),
            [true, false],
            'exactly one admitted win request',
          )
          for (;;) {
            const next = await until(
              readBattle,
              (battle) =>
                !battle ||
                (sameEncounter(battle).settlement != null &&
                  !encounter.screens.includes(battle.settlement)),
              'actual victory settlement or field return',
            )
            if (!next) break
            assert(next.requested)
            encounter.screens.push(next.settlement)
            await press('Enter', 'confirm native victory settlement', 's015')
          }
          assert(encounter.screens.length > 0)
          await waitAt(
            { scene: 's015', position: encounter.position },
            'original return-route footpoint',
          )
          encounter.after = await page.evaluate(observeBattleWorld, { game, entityId })
          assert.deepEqual(encounter.after, {
            ...encounter.before,
            exp: encounter.before.exp + settledExp[entityId],
            hidden: true,
          })
          assert.equal(await page.evaluate(() => window.__islandBattle.request()), false)
          encounter.status = 'passed'
          console.log(`[012/${engine}] ${entityId} settled at ${encounter.position}`)
        }

        const returnAcrossEntrance = async (leg, completion) => {
          const plan = planFor(leg, completion)
          const { throughOrder: startOrder } = await evidence()
          const firstInput = report.route.inputs.length
          let index = 0
          while (index < plan.steps.length) {
            health()
            const key = plan.steps[index].key
            const nextTurn = plan.steps.findIndex((step, i) => i > index && step.key !== key)
            const steps = plan.steps.slice(index, nextTurn === -1 ? undefined : nextTurn)
            await page.evaluate((steps) => window.__routeArm({ kind: 'moves', steps }), steps)
            let result
            try {
              await withRecordedKey({
                keyboard: page.keyboard,
                key,
                onInput: (input) => {
                  const action = canonicalInput({ phase, scene: leg.scene, ...input })
                  report.actions.push(action)
                  report.route.inputs.push(action)
                },
                body: async () => {
                  result = await page.evaluate(waitForRouteOrEncounter)
                  assert(!result.error, result.error)
                },
              })
              if (!result.battle) {
                const finalized = await page.evaluate(() => window.__routeFinalize())
                assert(!finalized.error, finalized.error)
              }
            } finally {
              await page.evaluate(() => window.__routeCancel())
            }
            if (result.battle) {
              await settle(result.battle)
              const trace = await evidence(startOrder)
              const end = await snapshot()
              const receipt = committedRouteReceipt({
                id: leg.actor,
                engine,
                trace,
                startOrder,
                endOrder: trace.throughOrder,
                scene: leg.scene,
                end,
                ready: ready(end),
                inputCount: report.route.inputs.length - firstInput,
              })
              assert.deepEqual(
                receipt.steps.map(({ order: _order, ...step }) => step),
                plan.steps.slice(0, receipt.steps.length),
              )
              index = receipt.steps.length
            } else index += steps.length
          }
          const end = await waitAt(completion, 'island entrance return to the ferry')
          const trace = await evidence(startOrder)
          const endOrder = trace.throughOrder
          const replay = committedRouteReceipt({
            id: leg.actor,
            engine,
            trace,
            startOrder,
            endOrder,
            scene: leg.scene,
            end,
            ready: ready(end),
            inputCount: report.route.inputs.length - firstInput,
          })
          recordFixedRouteLeg(
            report,
            { phase, scene: leg.scene, startOrder, endOrder, replay },
            plan,
          )
        }

        async function sail() {
          await press('Enter', 'speak to Zhang Si for the return voyage', 's014')
          let previousKey = null
          for (;;) {
            health()
            const step = await until(
              async () => {
                const state = await snapshot()
                if (ready(state) && sceneOf(state) === 's005') return { arrival: state }
                const dialogue = game
                  ? await page.evaluate(readNativePage)
                  : state.runtime?.dialogue?.phase === 'waiting-input'
                    ? {
                        key: JSON.stringify(state.runtime.dialogue),
                        text: state.runtime.dialogueSlots.find(({ active }) => active)?.visibleText,
                      }
                    : null
                return dialogue?.key !== previousKey && dialogue
              },
              Boolean,
              'next actual return-ferry dialogue or dock arrival',
              20_000,
            )
            if (step.arrival) {
              assert.deepEqual(
                grid(step.arrival),
                RETURN_ROUTE.find(({ scene }) => scene === 's005').start,
              )
              assert(report.pages.length > 0)
              return
            }
            if (game) assert.equal(step.caller, 201)
            assert(step.text)
            report.pages.push({ key: step.key, text: step.text })
            if (capture.enabled)
              assert(
                await capture.readable(step.text, step.key, async () => {
                  if (game) return (await page.evaluate(readNativePage))?.key
                  return JSON.stringify((await snapshot()).runtime?.dialogue)
                }),
              )
            previousKey = step.key
            await press('Enter', 'confirm the currently displayed ferry dialogue page', 's014')
          }
        }

        try {
          const point = { scene, position: first.start }
          const start = live
            ? {
                restored: await until(
                  snapshot,
                  (s) => ready(s) && at(s, point),
                  'live palace departure',
                ),
              }
            : await restore(input, point, '011 terminal restored')
          assert.equal(start.restored.facing, 'up')
          if (!live) report.checks.predecessorRestore = start.proof
          console.log(`[012/${engine}] ${live ? 'continued from live 011' : 'restored formal 011'}`)
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'first native field paint',
          )
          await capture.arm(page, { event: 'palace-return-start', scene, grid: first.start })
          const startAtMs = await page.evaluate(() => performance.now())
          const fieldRoute = RETURN_ROUTE.slice(0, -1)
          const routePhase = ({ scene, actor }) => `walk-${scene}-${actor}`
          for (let index = 0; index < fieldRoute.length; index++) {
            const leg = fieldRoute[index]
            phase = routePhase(leg)
            const completion = returnLegCompletion(index)
            if (leg.scene === 's015') await returnAcrossEntrance(leg, completion)
            else if (leg.scene === 's005' && leg.actor === 'e115') {
              const next = fieldRoute[++index]
              assert(
                next?.scene === 's004' && next.actor === 'e94',
                'missing village route after the dock exit',
              )
              const nextCompletion = returnLegCompletion(index)
              await executeFixedRouteHandoff({
                page,
                engine,
                entering: planFor(leg, completion),
                departing: planFor(next, nextCompletion),
                phase,
                routeIdentities: [leg, next].map((route) => ({
                  id: route.actor,
                  phase: routePhase(route),
                })),
                report,
                snapshot,
                evidence,
                ready,
                health,
                finished: (state) => ready(state) && at(state, nextCompletion),
              })
              console.log(`[012/${engine}] ${leg.scene}/${leg.actor} completed`)
              console.log(`[012/${engine}] ${next.scene}/${next.actor} completed`)
              continue
            } else await walk(leg, completion)
            if (leg.actor === 'e201') {
              phase = 'return-ferry'
              await sail()
            }
            console.log(`[012/${engine}] ${leg.scene}/${leg.actor} completed`)
          }

          const end = await snapshot()
          assert(ready(end) && at(end, { scene: room.scene, position: room.start }))
          report.endWorld = {
            scene: room.scene,
            position: end.position,
            facing: end.facing,
            controlReturned: true,
          }
          await waitForOpeningFrame(page, until)
          await page.screenshot({ path: resolve(out, '012-room.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, {
            event: 'aunt-room-control',
            scene: room.scene,
            grid: room.start,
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
          report.presentation = await writeEvidenceArtifact(out, '012-presentation.json', rendered)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }

          if (live) {
            await recordLiveStory({
              report,
              out,
              point: { scene: room.scene, position: room.start, facing: end.facing },
              archive,
            })
            return
          }
          phase = 'save'
          let bytes
          if (game) {
            const initial = await page.evaluate(() => window.__readErrandStatus().saveCompletions)
            await press('F5', 'save the first free-control state inside the room', room.scene)
            await until(
              () => page.evaluate(() => window.__readErrandStatus().saveCompletions),
              (completions) => completions === initial + 1,
              'native room save committed',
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
          const trace = await archive()
          assert.equal(trace.overflow, false)
          assert.deepEqual(trace.errors, [])
          const saved = JSON.parse(bytes)
          let captureProof
          if (game) {
            const save = trace.saveCaptures.at(-1)
            const completion = trace.saveCompletions.at(-1)
            assert.equal(completion.captureSeq, save.seq)
            assert(save.order < completion.order)
            assertBoatGameSaveCapture(saved, save.payload)
            captureProof = { inputOrder: save.order, acknowledgementOrder: completion.order }
          }
          report.contextTraces = [await writeLongEvidenceArtifact(out, '012-trace.json', trace)]
          await writeFile(resolve(out, '012.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '012.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
            ...(captureProof && { captureProof }),
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'restore'
          const fresh = await restore(
            bytes,
            { scene: room.scene, position: room.start },
            'fresh room checkpoint',
          )
          assert.equal(fresh.restored.facing, end.facing)
          phase = 'fresh-room-control'
          await walk(room, returnLegCompletion(RETURN_ROUTE.length - 1))
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '012-fresh-trace.json', await archive()),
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
                '012-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '012-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runReturnToInn()
