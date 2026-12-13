import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { enemyEscapeObserver } from './battle-enemy-escape-observer.mjs'
import { sha256 } from './browser-journey.mjs'
import { committedRouteReceipt, installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey, withRecordedKey } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import {
  ISLAND_RETURN_END,
  ISLAND_RETURN_FRESH,
  ISLAND_RETURN_LEGS,
  ISLAND_RETURN_SCENES,
  ISLAND_RETURN_START,
} from './island-return-route.mjs'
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
import { createScriptCausalObserver } from './script-causal-observer.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

/** The compact collector still associates the voyage's effect receipts with native actor commits. */
function recordVoyageActorCommits(install, options) {
  let voyageRun
  return install({
    ...options,
    append(list, event, limit) {
      if (event.engine === 'reforge' && event.scene === 's005') {
        if (
          event.phase === 'run-started' &&
          event.author?.kind === 'entity-behavior' &&
          event.author.entity === 'e116' &&
          event.author.channel === 'trigger' &&
          event.author.behavior === 'legacy-001'
        )
          voyageRun = event.runId
        if (
          voyageRun !== undefined &&
          voyageRun === event.runId &&
          ['command', 'leaf-completed', 'motion-slot-settled'].includes(event.phase)
        ) {
          const { poses } = options.context(true)
          const { party, e116, e117 } = poses
          return options.append(list, { ...event, poses: { party, e116, e117 } }, limit)
        }
      }
      return options.append(list, event, limit)
    },
  })
}

export function islandReturnObservation(engine) {
  const grassObserver = enemyEscapeObserver({ engine, scene: 's015', owner: 'e207', seed: 1907 })
  const scenes = ISLAND_RETURN_SCENES
  const compactObserver = islandEntranceObserverScript(scenes, { compactReforgeScenes: scenes })
  const causalObserver = String(createScriptCausalObserver)
  assert.equal(
    compactObserver.split(causalObserver).length,
    2,
    '019 causal observer anchor changed',
  )
  const storyObserver =
    engine === 'game'
      ? compactObserver
      : compactObserver.replace(
          causalObserver,
          () => `(options) => (${recordVoyageActorCommits})(${causalObserver}, options)`,
        )
  return [
    grassObserver,
    storyObserver,
    palacePresentationObserver(engine, scenes, engine !== 'game'),
  ].join(';')
}

export async function runIslandReturn(args = process.argv.slice(2), live) {
  const { values } = parseArgs({
    args,
    options: {
      engine: { type: 'string' },
      from: { type: 'string' },
      capture: { type: 'boolean' },
    },
  })
  const engine = values.engine
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || values.from, '019 requires the same-engine 018 formal main-story report')
  const game = engine === 'game'
  const { predecessor, original } = live
    ? {}
    : await (async () => {
        const priorPath = resolve(values.from)
        const priorBytes = await readFile(priorPath)
        const prior = JSON.parse(priorBytes)
        assert.deepEqual(
          [
            prior.status,
            prior.profile,
            prior.case,
            prior.route.status,
            prior.checks.terminalRestore,
          ],
          ['passed', 'verify', 'story', 'passed', 'passed'],
        )
        assert.deepEqual(prior.checkpointWorld, { ...ISLAND_RETURN_START, controlReturned: true })
        assert(prior.persistence.freshContext)
        const predecessor = {
          report: priorPath,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '018')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), save.sha256)
        const { value: priorFresh } = await readLongEvidenceArtifact(
          dirname(priorPath),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, priorFresh, payload)
        return { predecessor, original }
      })()
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, target) =>
    continuousScene(state, engine) === target.scene &&
    equal(continuousGrid(state.position, engine), target.position)

  function gamePage() {
    const gs = window.__tpgs
    const box = gs.dialogBox
    if (!box || !['waiting-page-key', 'waiting-end-key'].includes(box.phase)) return null
    const text = [...box.shownLines, box.currentLineText].filter(Boolean).join('\n')
    return {
      text,
      key: JSON.stringify([gs.eventCursor?.ip, box.style, box.titleText, box.lineStartMs, text]),
      caller: gs.eventCursor?.ip,
      owner: gs.eventCursor?.triggerOwnerId,
      style: box.style,
      portrait: box.portraitIcon ?? null,
    }
  }

  async function waitForRouteOrEncounter(game) {
    let timer
    const battle = new Promise((resolve) => {
      const sample = () => {
        const active = game
          ? window.__tpgs.mode === 'battle'
          : window.__tpObserve.readRuntime().battleActive
        if (active) resolve({ battle: true })
        else timer = setTimeout(sample, 12)
      }
      sample()
    })
    try {
      return await Promise.race([window.__routeWait(), battle])
    } finally {
      clearTimeout(timer)
    }
  }

  function grassWorld(game) {
    const state = window.__enemyEscape.read()
    const entity = game
      ? window.__tpgs.allEventObjects.find(({ id }) => id === 207)
      : window.__rfScene.entities.find(({ id }) => id === 'e207')
    return {
      party: state.party,
      cash: state.cash,
      items: state.items,
      hidden: game ? entity.sState < 0 : entity == null || entity.hidden === true,
      cooldown: game ? entity.sVanishTime : null,
    }
  }

  const scenes = ISLAND_RETURN_SCENES
  const maps = [12, 10, 1, 2, 3, 7, 25, 119, 8]

  await runStoryJourney(
    {
      name: `${engine}-019-island-return${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        ISLAND_RETURN_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/island-return.config.mts',
      journeyTimeoutMs: 360_000,
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [installCommittedRoutePlayback, islandReturnObservation(engine)],
      sources: [
        'data/extracted/events/all.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        ...maps.flatMap((n) => [
          `data/extracted/data/tilemap/${n}.json`,
          `projects/pal/content/maps/map-${String(n).padStart(3, '0')}.json`,
        ]),
        ...['enemy-teams', 'enemy-objects', 'enemies', 'event-objects', 'battle-fields'].map(
          (name) => `data/extracted/data/${name}.json`,
        ),
        ...[
          'ambiences',
          'enemy-teams',
          'enemies',
          'battle-fields',
          'locale',
          'sprites',
          'shared-scripts',
        ].map((name) => `projects/pal/content/${name}.json`),
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          fragment: '019',
          engine,
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          pages: [],
          encounters: [],
          checks: {},
        })
        let page = live?.page
        let phase = 'restore'
        let scene = ISLAND_RETURN_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const clock = () => page.evaluate(() => performance.now())
        const archive = () => readLongEvidenceArchive(page)
        const evidence = (afterOrder) =>
          page.evaluate((order) => window.__readErrandRouteInterval(order), afterOrder)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const battleTrace = () => page.evaluate(() => window.__enemyEscape.trace())
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: { phase, key, reason, scene },
            record: (input) => report.actions.push(input),
          })
        const control = (point) =>
          until(snapshot, (state) => ready(state) && at(state, point), phase, 35_000)
        const arm = async () => {
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'world drawn',
          )
        }
        const restore = async (bytes, point, label) => {
          phase = 'restore'
          scene = point.scene
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await control(point)
          assert.equal(state.facing, point.facing)
          await waitForOpeningFrame(page, until)
          return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
        }
        const readPage = async () => {
          if (game) return page.evaluate(gamePage)
          const { runtime } = await snapshot()
          const cue = runtime?.dialogueSlots?.find(({ active }) => active)
          if (cue?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify([cue.pageStartedAtMs, cue.slot, cue.pageTextIds, cue.visibleText]),
            text: cue.visibleText,
            textIds: cue.pageTextIds,
            style: cue.slot,
            portrait: cue.portraitAsset ?? null,
          }
        }
        const recordPage = async (id, pageState) => {
          report.pages.push({ ...pageState, id, scene, atMs: await clock() })
          if (capture.enabled)
            assert(
              await capture.readable(
                pageState.text,
                pageState.key,
                async () => (await readPage())?.key,
              ),
            )
          await press('Enter', 'confirm fully shown dialogue')
        }
        const advance = async (id, count, owner) => {
          phase = id
          let lastKey
          for (let i = 0; i < count; i++) {
            const shown = await until(
              async () => {
                const next = await readPage()
                return next?.text && next.key !== lastKey && next
              },
              Boolean,
              `${id} page ${i + 1}/${count}`,
            )
            if (game) assert.equal(shown.owner, owner)
            await recordPage(id, shown)
            lastKey = shown.key
          }
        }
        const inDialogue = (state) => Boolean(game ? state.dialog : state.runtime?.dialogue)
        const walk = async (leg, context = 'story') => {
          phase = leg.id
          scene = leg.scene
          const end = await executeFixedRoute({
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
            evidence,
            health,
            finished: (state) =>
              at(state, leg.completion) &&
              (leg.completion.mode === 'dialogue' ? inDialogue(state) : ready(state)),
          })
          scene = leg.completion.scene
          console.log(`[019/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
          return end
        }
        const settleGrass = async () => {
          phase = 'grass-flee'
          assert.equal(report.encounters.length, 0, 'unexpected repeated island battle')
          const launch = await snapshot()
          const position = continuousGrid(launch.position, engine)
          assert.equal(continuousScene(launch, engine), 's015')
          const before = await page.evaluate(grassWorld, game)
          assert.deepEqual(
            before.party.map(([id]) => id),
            [game ? '1' : 'zhao-linger', 'li-xiaoyao'],
          )
          const started = (await battleTrace()).events.find(({ kind }) => kind === 'battle-start')
          assert(started, 'missing actual native battle start')
          assert.equal(started.team, game ? 15 : 'team-15')
          const encounter = {
            owner: 'e207',
            scene,
            team: 'team-15',
            position,
            startAtMs: started.atMs,
            before,
          }
          report.encounters.push(encounter)
          let lastKey
          let returned
          for (let i = 0; i < 9; i++) {
            const next = await until(
              async () => {
                const state = await snapshot()
                if (ready(state)) return { returned: state }
                const cue = await readPage()
                return cue?.text && cue.key !== lastKey && { cue }
              },
              Boolean,
              'enemy hook dialogue or actual return',
              30_000,
            )
            if (next.returned) {
              returned = next.returned
              break
            }
            await recordPage('grass-flee', next.cue)
            lastKey = next.cue.key
          }
          assert(returned, 'the authored escape did not return control')
          const trace = await battleTrace()
          assert.equal(trace.overflow, false)
          assert.deepEqual(trace.errors, [])
          const finals = trace.events.filter(({ kind }) => kind === 'finalize')
          assert.equal(finals.length, 1, 'enemy-escape caller did not finalize exactly once')
          const final = finals[0]
          assert.equal(final.outcome, game ? 'terminated' : 'enemyFled')
          assert(at(returned, { scene, position }), 'enemy flight displaced the world party')
          const after = await page.evaluate(grassWorld, game)
          assert.deepEqual(
            [after.party, after.items, after.cash],
            [before.party, before.items, before.cash],
          )
          Object.assign(encounter, {
            after,
            outcome: final.outcome,
            endAtMs: final.atMs,
            readyAtMs: await clock(),
          })
          console.log(`[019/${engine}] enemy flight → ${scene} ${position} hidden=${after.hidden}`)
          return returned
        }
        const crossEntrance = async (leg) => {
          scene = leg.scene
          const plan = fixedRoutePlan(engine, leg)
          const { throughOrder: startOrder } = await evidence()
          const firstInput = report.route.inputs.length
          let progressed = 0
          for (;;) {
            phase = leg.id
            const left = plan.steps.slice(progressed)
            assert(left.length > 0, 'island corridor exhausted before the maze entrance')
            await page.evaluate((steps) => window.__routeArm({ kind: 'moves', steps }), left)
            let result
            try {
              await withRecordedKey({
                keyboard: page.keyboard,
                key: 'ArrowUp',
                onInput: (input) => {
                  const action = canonicalInput({
                    phase,
                    scene,
                    routeId: leg.id,
                    context: 'story',
                    ...input,
                  })
                  report.route.inputs.push(action)
                  report.actions.push(action)
                },
                body: async () => {
                  result = await page.evaluate(waitForRouteOrEncounter, game)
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
            const end = result.battle ? await settleGrass() : await control(leg.completion)
            const trace = await evidence(startOrder)
            const endOrder = trace.throughOrder
            const replay = committedRouteReceipt({
              id: leg.id,
              engine,
              trace,
              startOrder,
              endOrder,
              scene,
              end,
              ready: ready(end),
              inputCount: report.route.inputs.length - firstInput,
            })
            progressed = replay.steps.length
            assert.deepEqual(
              replay.steps.map(({ order: _order, ...step }) => step),
              plan.steps.slice(0, progressed),
            )
            if (result.battle) {
              assert.deepEqual(end.position, plan.steps[progressed]?.from)
              continue
            }
            assert.equal(progressed, plan.steps.length)
            assert.deepEqual(replay.completion, plan.completion)
            report.route.legs.push({
              phase: leg.id,
              scene,
              context: 'story',
              inputPlan: plan,
              startOrder,
              endOrder,
              replay,
              moveSources: [game ? 'commit:tickSceneInput' : 'commit:player.input'],
            })
            scene = leg.completion.scene
            console.log(`[019/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
            return
          }
        }

        try {
          let diagnosticRestore
          if (live) {
            const start = await control(ISLAND_RETURN_START)
            assert.equal(start.facing, ISLAND_RETURN_START.facing)
            if (live.diagnosticStart && !game) {
              const handoff = live.previous.diagnosticHandoff
              const payload = handoff.sceneRuntimeRef
                ? { ...handoff.payload, sceneRuntime: live.previous.world.sceneRuntime }
                : handoff.payload
              diagnosticRestore = verifyTempleRestore(engine, await archive(), payload)
              report.checks.predecessorRestore = diagnosticRestore
            }
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              ISLAND_RETURN_START,
              '018-predecessor',
            )
          }
          await arm()
          await capture.arm(page, {
            event: '018-bedroom-control',
            scene,
            grid: ISLAND_RETURN_START.position,
          })
          const startAtMs = await clock()
          for (const leg of ISLAND_RETURN_LEGS) {
            if (leg.id === 'cross-island-entrance') await crossEntrance(leg)
            else await walk(leg)
            if (leg.id === 'aunt-after-rescue') {
              await advance('aunt', 5, 56)
              await control(leg.completion)
            } else if (leg.id === 'meet-wang-xiaohu') {
              await advance('wang-xiaohu', 4, 76)
              await control(leg.completion)
            } else if (leg.id === 'approach-zhang') {
              phase = 'request-second-voyage'
              await press('Enter', 'ask Zhang Si to take both travelers to the island')
              await advance('zhang', 6, 123)
              await control(leg.completion)
            }
          }
          assert.equal(
            report.encounters.length,
            1,
            'expected one real script-driven green leaf encounter',
          )
          const end = await control(ISLAND_RETURN_END)
          assert.equal(end.facing, ISLAND_RETURN_END.facing)
          const terminalAtMs = await until(
            () =>
              page.evaluate(({ scene, position: [col, row], facing }) => {
                const { frames, worlds } = window.__palacePresentation.read()
                const frame = frames.at(-1)
                const world = frame?.painted && worlds[frame.world]
                if (world?.scene !== scene || frame.effects.held || frame.effects.battle)
                  return null
                const leader = world.cast.find(({ id }) => id === 'party')
                const follower = world.cast.find(({ id }) => id === 'party-member-1')
                return leader?.position[0] === 16 * (col - row) &&
                  leader.position[1] === 8 * (col + row) &&
                  leader.facing === facing &&
                  leader.frame === 6 &&
                  follower?.facing === facing &&
                  follower.frame === 6
                  ? frame.atMs
                  : null
              }, ISLAND_RETURN_END),
            Number.isFinite,
            'palace gate standing pose drawn',
          )
          if (capture.enabled) {
            // Leave submitted frames after the story endpoint so encoder shutdown cannot omit it.
            await until(
              () =>
                page.evaluate(
                  (end) => window.__palacePresentation.read().media.at(-1)?.atMs - end >= 450,
                  terminalAtMs,
                ),
              Boolean,
              'palace gate pose retained on the recording',
            )
          }
          await page.screenshot({ path: resolve(out, '019-stop.png') })
          const recordTerminal = async (stopped) => {
            await page.evaluate(() => window.__palacePresentation.seal())
            const rendered = await presentation()
            assert.equal(rendered.overflow, false)
            assert.deepEqual(rendered.errors, [])
            const stopAtMs = stopped ? stopped.startedAt + stopped.durationMs : Infinity
            assert(terminalAtMs <= stopAtMs, 'palace gate draw occurs after the recording stopped')
            report.storyBounds = { startAtMs, endAtMs: terminalAtMs }
            report.presentation = await writeEvidenceArtifact(
              out,
              '019-presentation.json',
              rendered,
            )
            report.escapeTrace = await writeEvidenceArtifact(
              out,
              '019-escape.json',
              await battleTrace(),
            )
            if (live) {
              await recordLiveStory({
                report,
                out,
                point: ISLAND_RETURN_END,
                archive,
                diagnosticRestore,
              })
              return
            }
            phase = 'terminal-save'
            const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
            await writeFile(resolve(out, '019.end.save.json'), bytes, { flag: 'wx' })
            report.checkpoint = {
              path: '019.end.save.json',
              sha256: sha256(bytes),
              byteLength: bytes.length,
            }
            report.checkpointWorld = { ...ISLAND_RETURN_END, controlReturned: true }
            report.checks.terminalSave = 'passed'
            report.contextTraces = [await writeLongEvidenceArtifact(out, '019-trace.json', trace)]
            return bytes
          }
          const bytes = capture.enabled
            ? await capture.finish(
                page,
                { event: 'palace-gate-control', scene, grid: ISLAND_RETURN_END.position },
                recordTerminal,
              )
            : await recordTerminal()
          if (live) return
          await page.close()
          const proof = await restore(bytes, ISLAND_RETURN_END, '019-fresh-context')
          await arm()
          await walk(ISLAND_RETURN_FRESH, 'terminal-restore')
          // The movement receipt can precede the draw that settles the party after releasing the key.
          const [col, row] = ISLAND_RETURN_FRESH.completion.position
          await until(
            () =>
              page.evaluate(() => {
                const { frames, worlds } = window.__palacePresentation.read()
                const rendered = frames.findLast(({ painted }) => painted)
                const world = rendered && worlds[rendered.world]
                return {
                  scene: world?.scene,
                  pose: world?.cast.find(({ id }) => id === 'party'),
                }
              }),
            ({ scene, pose }) =>
              scene === ISLAND_RETURN_FRESH.completion.scene &&
              pose?.facing === 'down' &&
              pose.frame === 0 &&
              equal(pose.position, [16 * (col - row), 8 * (col + row)]),
            'restored movement settled on the canvas',
          )
          await page.screenshot({ path: resolve(out, '019-restored.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          report.freshPresentation = await writeEvidenceArtifact(
            out,
            '019-fresh-presentation.json',
            await presentation(),
          )
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '019-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const trace = await archive().catch(() => null)
            if (trace && !report.contextTraces)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '019-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '019-rejected-presentation.json',
                rendered,
              )
            const battle = await battleTrace().catch(() => null)
            if (battle?.events.length && !report.escapeTrace)
              report.escapeTrace = await writeEvidenceArtifact(
                out,
                '019-rejected-escape.json',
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

if (directStoryCommand(import.meta.url)) await runIslandReturn()
