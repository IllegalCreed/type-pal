import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readCaptureWorld } from './capture-local.mjs'
import { installCommittedRoutePlayback, recordStandingPartyInput } from './committed-route.mjs'
import { assertErrandCollector, errandSaveView } from './errand-contract.mjs'
import { readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  fairyIslandPoolObserverScript,
  verifyFairyIslandPoolTrace,
} from './fairy-island-pool-reforge-trace.mjs'
import { fairyPoolRoutes } from './fairy-island-pool-route.mjs'
import { executeFixedRoute } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { captureItemGuardSeed } from './item-acquisition-guard-contract.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import {
  readLongEvidenceArchive,
  readLongEvidenceArtifact,
  writeLongEvidenceArtifact,
} from './long-evidence.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'
import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

/** Join the original glide activation to its native wake on the same live visit. */
export function linkLivePoolSlide(previous, trace) {
  const starts = previous.causes.filter(
    ({ phase, author }) =>
      phase === 'run-started' &&
      author?.scene === 's016' &&
      author.entity === 'e220' &&
      author.channel === 'auto',
  )
  assert.equal(starts.length, 1, '008 lacks one native activation of the Ling’er slide')
  const [start] = starts
  const sameOwner = (event) =>
    event.runId === start.runId &&
    event.activityId === start.activityId &&
    event.scene === start.scene &&
    event.lifecycle?.sceneSession === start.author.sceneSession
  const waiting = previous.causes.filter(
    (event) => sameOwner(event) && event.phase === 'gate-wait' && event.order > start.order,
  )
  assert.equal(waiting.length, 1, '008 glide lacks a pending native gate')
  assert(!previous.causes.some((event) => sameOwner(event) && event.phase === 'run-ended'))
  const [gate] = waiting
  const wakes = trace.causes.filter(
    (event) => sameOwner(event) && event.phase === 'gate-ready' && event.gateId === gate.gateId,
  )
  assert.equal(wakes.length, 1, '009 did not resume the same native glide gate')
  const [wake] = wakes
  assert(Number.isSafeInteger(gate.gateId) && Number.isSafeInteger(start.activityId))
  assert.equal(gate.signalActivityId, start.activityId)
  assert.equal(wake.signalActivityId, gate.signalActivityId)
  assert.deepEqual(wake.occurrence, gate.occurrence)
  assert(wake.clock.frameId > gate.clock.frameId, '009 glide clock did not continue from 008')
  assert(
    !previous.events.some(
      (event) =>
        event.id === 'e219' &&
        event.source === 'commit:e.pos' &&
        event.order > start.order &&
        JSON.stringify(event.before?.position) !== JSON.stringify(event.state.position),
    ),
    'the glide already moved Ling’er before the 009 boundary',
  )
  // Order is local to each recorder. Give the real preceding start a position
  // before 009's local order zero for this verifier view. The raw traces stay intact.
  const priorStart = { ...start, order: start.order - previous.order - 1 }
  assert(priorStart.order < 0)
  return {
    comparison: { ...trace, causes: [priorStart, ...trace.causes] },
    proof: {
      runId: start.runId,
      previousStart: start.order,
      previousWait: gate.order,
      wake: wake.order,
    },
  }
}

/** Verify a diagnostic restore against the original bound 008 receipt and its capture. */
async function readRestoredPoolEntry(previous, trace) {
  const { path, ...reference } = previous.checkpoint.source
  const directory = dirname(path)
  const donor = await readEvidenceArtifact(directory, { ...reference, path: basename(path) })
  assert.equal(
    donor.binding.status,
    'verified',
    '008 diagnostic source must bind its original bytes',
  )
  const { diagnosticHandoff, last, contextTraces } = donor.value
  assert.deepEqual(
    [
      donor.value.fragment,
      donor.value.engine,
      donor.value.status,
      donor.value.endWorld.controlReturned,
    ],
    ['008', 'reforge', 'passed', true],
    '008 diagnostic source did not release control',
  )
  assert.equal(diagnosticHandoff.status, 'captured')
  assert.equal(diagnosticHandoff.document, last.document)
  assert.equal(sha256(JSON.stringify(diagnosticHandoff.payload)), previous.checkpoint.sha256)
  const restore = assertReforgeRestoreInput(trace, diagnosticHandoff.payload)
  assert.deepEqual(trace.inputs, [], '009 input preceded the actual 008 restore check')
  return { directory, reference: contextTraces[0], restore }
}

export async function runFairyPoolReforge(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: {
      from: { type: 'string' },
      verify: { type: 'boolean' },
      headed: { type: 'boolean' },
      headless: { type: 'boolean' },
      'visual-review': { type: 'boolean' },
    },
  })
  assert(live || options.from, '009 requires --from a formal Reforge 008 verify report')
  assert(!(options.headed && options.headless), 'choose one browser mode')

  const engine = 'reforge'
  const routes = fairyPoolRoutes(engine)
  const scene = 's016'
  const sceneSource = 'projects/pal/content/scenes/s016.json'
  const map = 'projects/pal/content/maps/map-119.json'
  const herb = '99'
  const herbStop = [44, -11]
  const turnBack = [97, 55]
  const end = [114, 48]
  const departure = [123, 1, 0]
  const hiddenAtEnd = ['e212', 'e213', 'e216', 'e217', 'e218', 'e219', 'e221', 'e233']
  const poolContent = JSON.parse(await readFile(resolve(repoRoot, sceneSource), 'utf8'))
  const returnScene = poolContent.entities.find(({ id }) => id === 'e213')
  const foregroundApproach = returnScene.behaviors.trigger.default.flow.stages[0].body.some(
    (command) =>
      command.kind === 'sceneTimeline' &&
      command.tracks.some(
        (track) =>
          track.id === 'linger-arrival' &&
          track.target?.scene === scene &&
          track.target.entity === 'e219',
      ),
  )
  const hasLegacyControl = poolContent.entities.some(({ id }) => id === 'e220')

  function assertRetiredControl(actors, label) {
    assert.equal(Boolean(actors.e220), hasLegacyControl, `unexpected legacy slide control ${label}`)
    if (hasLegacyControl)
      assert.equal(actors.e220.visible, false, `legacy slide control visible ${label}`)
  }

  function verifyApproachCaller(trace, expectedCaller) {
    const result = verifyFairyIslandPoolTrace(trace)
    assert.equal(result.approach.caller, expectedCaller)
    return result
  }

  const { reportPath, inputReport, input, inputBytes, payload } = live
    ? { payload: await readCaptureWorld(live.page, engine) }
    : await (async () => {
        const reportPath = resolve(options.from)
        const reportBytes = await readFile(reportPath)
        const predecessor = JSON.parse(reportBytes)
        assert.equal(predecessor.kind, 'verify')
        assert.equal(predecessor.profile, 'verify')
        assert.equal(predecessor.case, 'story')
        assert.equal(predecessor.checks?.terminalSave, 'passed')
        assert.equal(predecessor.checks?.terminalRestore, 'passed')
        assert.equal(predecessor.sourceHashesStable, true)
        const {
          payload,
          artifacts: [inputReport, input],
        } = await readCheckpointInput(
          { report: reportPath, sha256: predecessor.checkpoint?.sha256 },
          engine,
          '008',
        )
        assert.equal(inputReport.sha256, sha256(reportBytes), '008 report changed during preflight')
        assert.deepEqual(payload.position, {
          sceneId: scene,
          pos: { col: 61, row: 42, height: 0 },
          facing: 'up',
        })
        for (const path of [sceneSource, map]) {
          assert.equal(
            sha256(await readFile(resolve(repoRoot, path))),
            predecessor.hashes?.[path],
            `008 predecessor does not bind current ${path}`,
          )
        }
        const inputBytes = await readFile(input.path)
        assert.equal(sha256(inputBytes), input.sha256)
        return { reportPath, inputReport, input, inputBytes, payload }
      })()

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const at = (state, grid) => state.scene === scene && same(state.position, [...grid, 0])
  const ready = (state) => kitchenReady(state, engine) && state.runtime.dialogueSlots?.length === 0
  const readyAt = (state, grid) => at(state, grid) && ready(state)
  const herbCount = (inventory) => inventory.find(({ itemId }) => itemId === herb)?.count ?? 0
  assert.equal(herbCount(payload.world.inventory), 0)

  await runStoryJourney(
    {
      name: 'reforge-009',
      packageName: '@type-pal/reforge',
      environment: { VITE_PROJECT_ID: 'pal' },
      traceConfig: 'scripts/e2e/fairy-island-pool-reforge.config.mjs',
      arguments: [options.headed ? '--headed' : '--headless'],
      viewport: { width: 1280, height: 800 },
      initScripts: [fairyIslandPoolObserverScript(), installCommittedRoutePlayback],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((path) => path.startsWith('packages/reforge/')),
        sceneSource,
        map,
        'projects/pal/content/items.json',
        'projects/pal/content/locale.json',
        'projects/pal/content/sprites.json',
      ],
      journey: async ({ newPage, baseURL, out, report, until, health }) => {
        Object.assign(report, {
          fragment: '009',
          engine,
          case: 'story',
          kind: 'verify',
          ...(live
            ? {}
            : {
                predecessor: {
                  report: reportPath,
                  reportSha256: inputReport.sha256,
                  sha256: input.sha256,
                },
              }),
          route: { status: 'running', legs: [], inputs: [] },
          checks: {},
          traceScope:
            'Party and pool participants, actual draws and visible slots, native input and script causality. Per-frame clocks remain attached to actual paint and commands.',
        })
        const visual = options['visual-review'] ?? false
        let videoClock
        if (visual) report.visualReviewMarks = []
        const mark = (name) => {
          report.visualReviewMarks?.push({
            name,
            elapsedMs: Math.round(performance.now() - videoClock),
          })
        }
        let page = live?.page
        let phase = 'predecessor-restore'
        const snapshot = () => page.evaluate(readErrandReforge)
        const inventory = () => page.evaluate(() => window.__rfWorld.inventory)
        const order = () =>
          page.evaluate(() => window.__readErrandDrive(Number.MAX_SAFE_INTEGER).order)
        const press = (reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, scene, key: 'Enter', reason }),
            record: (action) => report.actions.push(action),
          })

        const restore = async (bytes, expected, label, visualReviewVideo = false) => {
          if (visualReviewVideo) videoClock = performance.now()
          page = await newPage(label, { visualReviewVideo })
          await page.route('**/__009-checkpoint.json', (route) =>
            route.fulfill({ contentType: 'application/json', body: bytes }),
          )
          await page.goto(`${baseURL}/?e2e-load=%2F__009-checkpoint.json`)
          const { pos, facing } = expected.position
          const current = await until(
            snapshot,
            (state) =>
              state.boot?.checkpointLoad === 'loaded' && readyAt(state, [pos.col, pos.row]),
            'formal checkpoint restored in the peach grove',
            60_000,
          )
          assert.equal(current.facing, facing)
          await waitForOpeningFrame(page, until)
          const trace = await readLongEvidenceArchive(page)
          assertErrandCollector(trace, '009 restore')
          const proof = assertReforgeRestoreInput(trace, expected)
          const [commit] = trace.restoreCommits
          const projected = errandSaveView(commit.payload, engine)
          assert.deepEqual(projected, errandSaveView(expected, engine))
          assert.equal(
            trace.pages.filter(({ page }) => page).length,
            0,
            'restore replayed dialogue',
          )
          return {
            current,
            trace,
            proof: {
              ...proof,
              source: commit.source,
              stateSha256: sha256(JSON.stringify(projected)),
            },
          }
        }

        const walk = (plan, beforeFirstInput) =>
          executeFixedRoute({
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
            evidence: () => page.evaluate(() => window.__readErrandRouteEvidence()),
            beforeFirstInput,
            finished: (state) =>
              state.scene === plan.completion.scene &&
              same(state.position, plan.completion.position) &&
              (plan.completion.mode === 'dialogue' ? !!state.runtime.dialogue : ready(state)),
          })

        // Only fully shown manual pages receive a key. Timed lightning cues advance
        // through the production dialogue/timer path without a runner key.
        const drive = async (finished) => {
          for (let i = 0; i < 30; i++) {
            const current = await until(
              snapshot,
              (state) => finished(state) || state.runtime?.dialogue?.phase === 'waiting-input',
              `${phase} next page or restored control`,
            )
            if (finished(current)) return current
            const dialogue = current.runtime.dialogue
            if (visual) {
              await delay(700)
              assert.deepEqual(
                (await snapshot()).runtime.dialogue,
                dialogue,
                'manual page changed during its review hold',
              )
            }
            await press(`confirm ${dialogue.pageTextIds.join(',')}`)
            await until(
              snapshot,
              (state) => finished(state) || !same(state.runtime?.dialogue, dialogue),
              `${phase} consumed its normal confirmation`,
              6000,
            )
          }
          throw new Error(`${phase} exceeded its manual page budget`)
        }

        try {
          const first = live
            ? {
                current: await until(
                  snapshot,
                  (s) =>
                    ready(s) && s.scene === scene && same(s.position, routes.herb.steps[0].from),
                  'live 009 starting position',
                ),
              }
            : await restore(inputBytes, payload, '009-formal-008-restore', visual)
          if (!live) report.checks.predecessorRestore = first.proof
          let diagnosticEntry
          if (live?.diagnosticStart) {
            assert(foregroundApproach, 'legacy slide requires its live preceding activation')
            diagnosticEntry = await readRestoredPoolEntry(
              live.previous,
              await readLongEvidenceArchive(page),
            )
            report.checks.predecessorRestore = diagnosticEntry.restore
          }
          assert.equal(first.current.actors.e233.visible, true)
          assert.equal(first.current.actors.e212.visible, true)
          assert.equal(first.current.actors.e213.visible, false)
          report.start = { scene, position: first.current.position, facing: first.current.facing }
          mark('start-ready')

          phase = 'herb-approach'
          await walk(routes.herb)
          assert.equal((await snapshot()).actors.e233.sprite, 'sprite-69')
          phase = 'pick-herb'
          await press('pick visible herb')
          await drive((state) => readyAt(state, herbStop) && !state.actors.e233.visible)
          assert.equal(herbCount(await inventory()), 1)
          mark('herb-picked')
          phase = 'repeat-herb'
          await press('try the same empty spot once more')
          await waitForOpeningFrame(page, until)
          const repeat = await snapshot()
          assert(readyAt(repeat, herbStop) && !repeat.actors.e233.visible)
          assert.equal(herbCount(await inventory()), 1)
          report.checks.herb = { entity: 'e233', item: herb, count: 1, repeat: 'passed' }
          if (!live) await captureItemGuardSeed(page, out, report, 'e233')

          phase = 'pool-approach'
          await walk(routes.pool)
          const beforeClothes = await snapshot()
          assert.equal(beforeClothes.actors.e212.visible, true)
          assert.equal(beforeClothes.actors.e213.visible, false)
          phase = 'pool-clothes'
          mark('pool-clothes-start')
          await press('examine the clothes at the bathing pool')
          const clothesReady = await drive(
            (state) => readyAt(state, turnBack) && state.actors.e213.visible,
          )
          assert.equal(clothesReady.facing, 'right')
          assert.equal(clothesReady.actors.e212.visible, false)
          assert.equal(clothesReady.actors.e217.visible, false)
          mark('pool-clothes-ready')

          phase = 'pool-return'
          report.checks.returnStartGait = await recordStandingPartyInput(
            page,
            engine,
            2,
            'ArrowRight',
            (beforeFirstInput) => walk(routes.return, beforeFirstInput),
          )
          phase = 'pool-lightning'
          mark('pool-lightning-start')
          const firstReady = await drive(
            (state) => readyAt(state, end) && !state.actors.e213.visible,
          )
          assert.equal(firstReady.facing, 'up')
          mark('pool-lightning-ready')

          phase = 'linger-departure'
          const terminal = await until(
            snapshot,
            (state) =>
              readyAt(state, end) &&
              !state.actors.e221.visible &&
              same(state.actors.e221.position, departure),
            'Ling’er finished leaving while the player stayed in the grove',
          )
          for (const id of hiddenAtEnd)
            assert.equal(terminal.actors[id].visible, false, `${id} visibility at end`)
          assertRetiredControl(terminal.actors, 'at the end')
          assert.equal(herbCount(await inventory()), 1)
          assert.equal(terminal.facing, 'up')
          await waitForOpeningFrame(page, until)
          mark('pool-ready')
          report.route.status = 'passed'
          report.endWorld = {
            scene,
            position: terminal.position,
            facing: terminal.facing,
            controlReturned: true,
          }
          report.storyEndOrder = await order()
          await page.screenshot({ path: resolve(out, '009-pool-end.png') })

          if (live) {
            const trace = await readLongEvidenceArchive(page)
            assert.equal(live.previous?.fragment, '008')
            assert.equal(live.previous.engine, engine)
            let directory = out
            let [reference] = live.previous.contextTraces
            if (diagnosticEntry) {
              directory = diagnosticEntry.directory
              reference = diagnosticEntry.reference
            } else {
              assert.equal(
                live.previous.session.document,
                await page.evaluate(() => performance.timeOrigin),
              )
            }
            const { value: previous, binding } = await readLongEvidenceArtifact(
              directory,
              reference,
            )
            assert.equal(
              binding.status,
              'verified',
              '008 live evidence lacks its original byte binding',
            )
            if (foregroundApproach) {
              assert(
                !previous.events.some(
                  (event) =>
                    event.id === 'e219' &&
                    event.source === 'commit:e.pos' &&
                    !same(event.before?.position, event.state.position),
                ),
                'Ling’er already moved before the native 009 boundary',
              )
              report.checks.causality = verifyApproachCaller(
                trace,
                's016/e213 foreground sceneTimeline',
              )
              report.checks.slideHandoff = {
                source: reference,
                caller: report.checks.causality.approach.caller,
              }
            } else {
              const linked = linkLivePoolSlide(previous, trace)
              report.checks.causality = verifyApproachCaller(
                linked.comparison,
                's016/e220 recorded auto behavior',
              )
              report.checks.slideHandoff = { source: reference, ...linked.proof }
            }
            await recordLiveStory({
              report,
              out,
              point: report.endWorld,
              archive: () => trace,
              diagnosticRestore: diagnosticEntry?.restore,
            })
            return
          }
          phase = 'terminal-save'
          const save = await page.evaluate(() => window.__tpE2e.dumpSave())
          assert.deepEqual(save.position, {
            sceneId: scene,
            pos: { col: 114, row: 48, height: 0 },
            facing: 'up',
          })
          assert.equal(herbCount(save.world.inventory), 1)
          for (const id of hiddenAtEnd)
            assert.equal(save.world.script.entityState[scene][id], 0, `${id} saved state`)
          const oldSlideState = save.world.script.entityState[scene].e220
          if (!foregroundApproach) assert.equal(oldSlideState, 0, 'e220 legacy saved state')
          else if (hasLegacyControl) assert(oldSlideState === undefined || oldSlideState === 0)
          else assert.equal(oldSlideState, undefined, 'retired e220 retained world state')
          assert.deepEqual(save.world.script.entityPos[scene].e221, { col: 123, row: 1, height: 0 })
          const trace = await readLongEvidenceArchive(page)
          assertErrandCollector(trace, '009 story and save')
          report.contextTraces = [await writeLongEvidenceArtifact(out, '009-trace.json', trace)]
          report.checks.causality = verifyApproachCaller(
            trace,
            foregroundApproach
              ? 's016/e213 foreground sceneTimeline'
              : 's016/e220 recorded auto behavior',
          )
          const bytes = Buffer.from(JSON.stringify(save))
          await writeFile(resolve(out, '009.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '009.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          await page.close()

          phase = 'terminal-restore'
          const fresh = await restore(bytes, JSON.parse(bytes), '009-fresh-pool-restore')
          assert.equal(herbCount(await inventory()), 1)
          for (const id of hiddenAtEnd)
            assert.equal(fresh.current.actors[id].visible, false, `${id} restored visibility`)
          assertRetiredControl(fresh.current.actors, 'after reload')
          assert.deepEqual(fresh.current.actors.e221.position, departure)
          await page.screenshot({ path: resolve(out, '009-pool-restored.png') })
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '009-fresh-trace.json', fresh.trace),
          )
          report.checks.terminalSave = 'passed'
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...fresh.proof, freshContext: true }
          for (const [path, expected] of Object.entries(report.hashes)) {
            assert.equal(
              sha256(await readFile(resolve(repoRoot, path))),
              expected,
              `009 source changed: ${path}`,
            )
          }
          report.sourceHashesStable = true
        } catch (error) {
          report.failurePhase = phase
          if (page && !page.isClosed() && !report.contextTraces?.length) {
            const trace = await readLongEvidenceArchive(page).catch(() => null)
            if (trace)
              report.contextTraces = [
                await writeLongEvidenceArtifact(out, '009-partial-trace.json', trace),
              ]
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runFairyPoolReforge()
