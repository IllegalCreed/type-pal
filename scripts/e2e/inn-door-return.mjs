import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs, isDeepStrictEqual as same } from 'node:util'
import { enemyEscapeObserver } from './battle-enemy-escape-observer.mjs'
import { sha256 } from './browser-journey.mjs'
import { committedRouteReceipt, installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { guardedEvidenceReader } from './evidence-diagnostics.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  INN_DOOR_RETURN_END,
  INN_DOOR_RETURN_FRESH,
  INN_DOOR_RETURN_LEGS,
  INN_DOOR_RETURN_SCENES,
  INN_DOOR_RETURN_START,
} from './inn-door-return-route.mjs'
import { pressRecordedKey, withRecordedKey } from './input-ledger.mjs'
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
import { createPalaceCauseProjection } from './palace-farewell-observer.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export function innDoorReturnObservation(engine) {
  const scenes = INN_DOOR_RETURN_SCENES
  const observer = islandEntranceObserverScript(scenes, {
    compactReforgeScenes: engine === 'game' ? [] : scenes,
  })
  const causalObserver = String(createScriptCausalObserver)
  assert.equal(observer.split(causalObserver).length, 2)
  const retainedObserver = observer.replace(
    causalObserver,
    () => `(options) => {
  const retain = (${createPalaceCauseProjection})();
  return (${causalObserver})({ ...options, append(list, row, limit) {
    const saved = retain(row);
    return saved ? options.append(list, saved, limit) : undefined;
  }});
}`,
  )
  return [
    enemyEscapeObserver({ engine, scene: 's015', owner: 'e206', seed: 1907 }),
    retainedObserver,
    palacePresentationObserver(engine, scenes, engine !== 'game'),
  ].join(';')
}

export async function runInnDoorReturn(args = process.argv.slice(2), live) {
  const { values } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const engine = values.engine
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || values.from, '021 needs a same-engine 020 formal report')
  const game = engine === 'game'
  const { predecessor, original } = live
    ? {}
    : await (async () => {
        const priorPath = resolve(values.from)
        const inputs = await readFile(priorPath)
        const prior = JSON.parse(inputs)
        assert.deepEqual(
          [
            prior.status,
            prior.profile,
            prior.case,
            prior.route.status,
            prior.checks.terminalSave,
            prior.checks.terminalRestore,
            prior.persistence.freshContext,
          ],
          ['passed', 'verify', 'story', 'passed', 'passed', 'passed', true],
        )
        assert.deepEqual(prior.checkpointWorld, { ...INN_DOOR_RETURN_START, controlReturned: true })
        const predecessor = {
          report: priorPath,
          reportSha256: sha256(inputs),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '020')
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
  const scenes = INN_DOOR_RETURN_SCENES

  function readGamePage() {
    const gs = window.__tpgs
    const dialog = gs.dialogBox
    if (!dialog || !['waiting-page-key', 'waiting-end-key'].includes(dialog.phase)) return null
    const text = [...dialog.shownLines, dialog.currentLineText].filter(Boolean).join('\n')
    return {
      text,
      key: JSON.stringify([gs.eventCursor?.ip, dialog.lineStartMs, dialog.style, text]),
      caller: gs.eventCursor?.ip,
      owner: gs.eventCursor?.triggerOwnerId ?? null,
      style: dialog.style,
      portrait: dialog.portraitIcon ?? null,
      speaker: dialog.titleText ?? null,
    }
  }

  function readReforgePage() {
    const cue = window.__tpObserve.readRuntime().dialogueSlots?.find(({ active }) => active)
    if (cue?.phase !== 'waiting-input') return null
    return {
      text: cue.visibleText,
      key: JSON.stringify([cue.pageStartedAtMs, cue.slot, cue.pageTextIds, cue.visibleText]),
      textIds: cue.pageTextIds,
      style: cue.slot,
      portrait: cue.portraitAsset ?? null,
      speaker: cue.speaker ?? null,
    }
  }

  function readStandingFrame({ scene, position: [col, row], facing, after, settled }) {
    const { frames, worlds, dialogues } = window.__palacePresentation.read()
    const frame = frames.at(-1)
    const world = frame?.painted && worlds[frame.world]
    if (
      world?.scene !== scene ||
      (after !== undefined && frame.atMs <= after) ||
      frame.effects.held ||
      frame.effects.blackHold ||
      frame.effects.battle ||
      dialogues[frame.dialogue].length !== 0
    )
      return null
    const pose = world.cast.find(({ id }) => id === 'party')
    const follower = world.cast.find(({ id }) => id === 'party-member-1')
    if (settled && (pose?.frame % 3 !== 0 || follower?.frame % 3 !== 0)) return null
    return pose?.position[0] === 16 * (col - row) &&
      pose.position[1] === 8 * (col + row) &&
      (facing === undefined || pose.facing === facing)
      ? { frameId: frame.id, atMs: frame.atMs, position: pose.position, facing: pose.facing }
      : null
  }

  async function waitForRouteOrEncounter(game) {
    let timer
    const encounter = new Promise((resolve) => {
      const check = () => {
        const active = game
          ? window.__tpgs.mode === 'battle'
          : window.__tpObserve.readRuntime().battleActive
        if (active) resolve({ battle: true })
        else timer = setTimeout(check, 12)
      }
      check()
    })
    try {
      return await Promise.race([window.__routeWait(), encounter])
    } finally {
      clearTimeout(timer)
    }
  }

  function encounterWorld(game) {
    const state = window.__enemyEscape.read()
    const npc = game
      ? window.__tpgs.allEventObjects.find(({ id }) => id === 206)
      : window.__rfScene.entities.find(({ id }) => id === 'e206')
    return {
      party: state.party,
      cash: state.cash,
      items: state.items,
      hidden: game ? npc.sState < 0 : npc == null || !!npc.hidden,
      cooldown: game ? npc.sVanishTime : null,
      sampledAtMs: performance.now(),
    }
  }

  const grid = (state) => continuousGrid(state.position, engine)
  const sceneOf = (state) => continuousScene(state, engine)
  const ready = (state) =>
    kitchenReady(state, engine) && (game || !state.runtime.dialogueSlots?.length)
  const at = (state, point) => sceneOf(state) === point.scene && same(grid(state), point.position)

  await runStoryJourney(
    {
      name: `${engine}-021-inn-door-return${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        INN_DOOR_RETURN_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/inn-door-return.config.mts',
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 300_000,
      initScripts: [installCommittedRoutePlayback, innDoorReturnObservation(engine)],
      sources: [
        'data/extracted/data/event-objects.json',
        'data/extracted/events/all.json',
        'data/extracted/lookup/strings.json',
        'data/extracted/lookup/words.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        ...[1, 2, 3, 7, 8, 25, 119].flatMap((map) => [
          `data/extracted/data/tilemap/${map}.json`,
          `projects/pal/content/maps/map-${String(map).padStart(3, '0')}.json`,
        ]),
        ...[
          'ambiences',
          'locale',
          'sprites',
          'shared-scripts',
          'enemy-teams',
          'enemies',
          'battle-sprites',
        ].map((name) => `projects/pal/content/${name}.json`),
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '021',
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
          markers: {},
          encounters: [],
          secondaryDiagnostics: [],
        })

        let page = live?.page
        let phase = 'restore'
        let scene = INN_DOOR_RETURN_START.scene
        let previousPage
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const {
          read: archive,
          diagnose,
          diagnoseStatus,
        } = guardedEvidenceReader({
          page: () => page,
          read: readLongEvidenceArchive,
          diagnostics: report.secondaryDiagnostics,
        })
        const evidence = (afterOrder) =>
          page.evaluate((order) => window.__readErrandRouteInterval(order), afterOrder)
        const clock = () => page.evaluate(() => performance.now())
        const readPage = () => page.evaluate(game ? readGamePage : readReforgePage)
        const standing = (point, after) =>
          until(
            () => page.evaluate(readStandingFrame, { ...point, after }),
            Boolean,
            `${phase} actual field paint`,
          )
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: { phase, key, reason, scene },
            record: (input) => report.actions.push(input),
          })
        const control = async (point) => {
          const state = await until(
            snapshot,
            (s) => ready(s) && at(s, point),
            `${phase} control`,
            30_000,
          )
          if (point.facing) assert.equal(state.facing, point.facing)
          return state
        }
        const restore = async (bytes, point, label) => {
          phase = 'restore'
          scene = point.scene
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          await control(point)
          await waitForOpeningFrame(page, until)
          const proof = verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
          await page.evaluate(() => window.__palacePresentation.arm())
          return proof
        }
        const dialogue = async (id, target, facing, owner, pages) => {
          phase = id
          scene = target.scene
          await control({ ...target, facing })
          report.markers[`${id}-before`] = await standing({ ...target, facing, settled: true })
          await press('Enter', 'interact with the visible story actor')
          for (let i = 0; i < pages; i++) {
            const shown = await until(
              async () => {
                const value = await readPage()
                return value?.text &&
                  value.key !== previousPage &&
                  sceneOf(await snapshot()) === scene
                  ? value
                  : null
              },
              Boolean,
              `${id} complete page ${i + 1}/${pages}`,
            )
            if (game) assert.equal(shown.owner, owner)
            report.pages.push({ ...shown, id, scene, atMs: await clock() })
            if (capture.enabled)
              assert(
                await capture.readable(shown.text, shown.key, async () => (await readPage())?.key),
              )
            await press('Enter', 'confirm fully shown dialogue')
            previousPage = shown.key
          }
        }
        const walk = async (leg, context = 'story') => {
          phase = leg.id
          scene = leg.scene
          await executeFixedRoute({
            page,
            engine,
            plan: fixedRoutePlan(engine, leg),
            scene,
            phase,
            id: leg.id,
            context,
            report,
            snapshot,
            ready,
            evidence,
            health,
            finished: (state) => ready(state) && at(state, leg.completion),
          })
          scene = leg.completion.scene
        }

        const battleTrace = () => page.evaluate(() => window.__enemyEscape.trace())
        const settleEscape = async () => {
          phase = 'grass-flee'
          assert.equal(report.encounters.length, 0, 'unexpected repeated island battle')
          const launch = await snapshot()
          const position = grid(launch)
          assert.equal(sceneOf(launch), 's015')
          const before = await page.evaluate(encounterWorld, game)
          assert.equal(before.hidden, false)
          assert.deepEqual(
            before.party.map(([id]) => id),
            ['li-xiaoyao', game ? '1' : 'zhao-linger'],
          )
          const started = await until(
            async () => (await battleTrace()).events.find(({ kind }) => kind === 'battle-start'),
            Boolean,
            'actual native grass encounter start',
          )
          assert.equal(started.team, game ? 16 : 'team-16')
          const encounter = {
            owner: 'e206',
            scene,
            team: 'team-16',
            position,
            startAtMs: started.atMs,
            before,
            pages: [],
          }
          report.encounters.push(encounter)
          let lastKey
          let returned
          for (let pageCount = 0; pageCount < 6; pageCount++) {
            const next = await until(
              async () => {
                const state = await snapshot()
                if (ready(state)) return { returned: state }
                const cue = await readPage()
                return cue?.text && cue.key !== lastKey && { cue }
              },
              Boolean,
              'actual enemy flight dialogue or return',
            )
            if (next.returned) {
              returned = next.returned
              break
            }
            const shown = next.cue
            encounter.pages.push({ ...shown, id: phase, scene, atMs: await clock() })
            if (capture.enabled)
              assert(
                await capture.readable(shown.text, shown.key, async () => (await readPage())?.key),
              )
            await press('Enter', 'confirm fully shown battle dialogue')
            lastKey = shown.key
          }
          assert(returned && encounter.pages.length, 'missing authored grass escape or late return')
          const trace = await battleTrace()
          assert.equal(trace.overflow, false)
          assert.deepEqual(trace.errors, [])
          const finals = trace.events.filter(({ kind }) => kind === 'finalize')
          assert.equal(finals.length, 1, 'grass escape must finalize exactly once')
          const [final] = finals
          assert.equal(final.outcome, game ? 'terminated' : 'enemyFled')
          assert(at(returned, { scene, position }), 'enemy flight displaced the world party')
          const after = await page.evaluate(encounterWorld, game)
          assert.deepEqual(
            [after.party, after.items, after.cash],
            [before.party, before.items, before.cash],
          )
          assert.equal(after.hidden, true)
          Object.assign(encounter, {
            after,
            outcome: final.outcome,
            endAtMs: final.atMs,
            readyAtMs: await clock(),
          })
          console.log(`[021/${engine}] grass flight → ${scene} ${position}`)
        }

        const crossEntrance = async (leg) => {
          phase = leg.id
          scene = leg.scene
          const plan = fixedRoutePlan(engine, leg)
          const startOrder = (await evidence()).throughOrder
          const firstInput = report.route.inputs.length
          const fold = async () => {
            const trace = await evidence(startOrder)
            const end = await snapshot()
            return {
              endOrder: trace.throughOrder,
              replay: committedRouteReceipt({
                id: leg.id,
                engine,
                trace,
                startOrder,
                endOrder: trace.throughOrder,
                scene,
                end,
                ready: ready(end),
                inputCount: report.route.inputs.length - firstInput,
              }),
            }
          }
          let index = 0
          while (index < plan.steps.length) {
            phase = leg.id
            health()
            const key = plan.steps[index].key
            const nextTurn = plan.steps.findIndex((step, i) => i > index && step.key !== key)
            const steps = plan.steps.slice(index, nextTurn === -1 ? undefined : nextTurn)
            await page.evaluate((steps) => window.__routeArm({ kind: 'moves', steps }), steps)
            let outcome
            try {
              await withRecordedKey({
                keyboard: page.keyboard,
                key,
                onInput: (input) => {
                  const record = {
                    ...input,
                    phase,
                    scene,
                    routeId: leg.id,
                    context: 'story',
                    scope: 'story',
                  }
                  report.actions.push(record)
                  report.route.inputs.push(record)
                },
                body: async () => {
                  outcome = await page.evaluate(waitForRouteOrEncounter, game)
                  assert(!outcome.error, outcome.error)
                },
              })
              if (!outcome.battle) {
                const finalized = await page.evaluate(() => window.__routeFinalize())
                assert(!finalized.error, finalized.error)
              }
            } finally {
              await page.evaluate(() => window.__routeCancel())
            }
            if (outcome.battle) {
              await settleEscape()
              const { replay } = await fold()
              assert.deepEqual(
                replay.steps.map(({ order: _order, ...step }) => step),
                plan.steps.slice(0, replay.steps.length),
              )
              index = replay.steps.length
              phase = leg.id
            } else index += steps.length
          }
          await control(leg.completion)
          const { endOrder, replay } = await fold()
          assert.deepEqual(
            replay.steps.map(({ order: _order, ...step }) => step),
            plan.steps,
          )
          assert.deepEqual(replay.completion, plan.completion)
          report.route.legs.push({
            phase,
            scene,
            context: 'story',
            inputPlan: plan,
            startOrder,
            endOrder,
            replay,
          })
          scene = leg.completion.scene
        }

        const savePresentation = async (name) => {
          await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await page.evaluate(() => window.__palacePresentation.read())
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          return writeEvidenceArtifact(out, name, rendered)
        }

        try {
          let diagnosticRestore
          if (live) {
            await control(INN_DOOR_RETURN_START)
            if (live.diagnosticStart && !game) {
              const handoff = live.previous.diagnosticHandoff
              const payload = handoff.sceneRuntimeRef
                ? { ...handoff.payload, sceneRuntime: live.previous.world.sceneRuntime }
                : handoff.payload
              diagnosticRestore = verifyTempleRestore(engine, await archive(), payload)
              report.checks.predecessorRestore = diagnosticRestore
            }
            await page.evaluate(() => window.__palacePresentation.arm())
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              INN_DOOR_RETURN_START,
              '020-predecessor',
            )
          }
          await standing(INN_DOOR_RETURN_START)
          await capture.arm(page, {
            event: 'graveyard-control',
            scene,
            grid: INN_DOOR_RETURN_START.position,
          })
          report.markers.start = await standing(INN_DOOR_RETURN_START, await clock())
          for (const leg of INN_DOOR_RETURN_LEGS) {
            if (leg.scene === 's015') await crossEntrance(leg)
            else await walk(leg)
            console.log(`[021/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
            if (leg.scene === 's014') {
              await dialogue('return-ferry', leg.completion, 'down', 201, 1)
              const arrival = INN_DOOR_RETURN_LEGS.find(({ scene }) => scene === 's005')
              scene = arrival.scene
              await control({ scene, position: arrival.start })
              report.markers.pier = await standing({ scene, position: arrival.start })
            }
          }
          await dialogue('wang-warning', INN_DOOR_RETURN_END, 'up', 76, 7)
          await control(INN_DOOR_RETURN_END)
          // The first clear paint can precede Enter keyup. Keep it for the clearance check,
          // but end the input window on a fresh paint after release and return of control.
          report.markers.end = await standing(INN_DOOR_RETURN_END, await clock())
          report.storyBounds = {
            startAtMs: report.markers.start.atMs,
            endAtMs: report.markers.end.atMs,
          }
          if (capture.enabled)
            await until(
              () =>
                page.evaluate(
                  (end) => window.__palacePresentation.read().media.at(-1)?.atMs - end >= 450,
                  report.storyBounds.endAtMs,
                ),
              Boolean,
              'terminal inn pose submitted after the last page',
            )
          await page.screenshot({ path: resolve(out, '021-stop.png') })
          const recordTerminal = async () => {
            report.presentation = await savePresentation('021-presentation.json')
            report.escapeTrace = await writeEvidenceArtifact(
              out,
              '021-escape.json',
              await battleTrace(),
            )
            if (live) {
              await recordLiveStory({
                report,
                out,
                point: INN_DOOR_RETURN_END,
                archive,
                diagnosticRestore,
              })
              return
            }
            phase = 'terminal-save'
            const { bytes, trace } = await saveTemple({
              page,
              engine,
              until,
              archive,
              press: (key) => press(key, 'save outside the inn after the warning'),
            })
            await writeFile(resolve(out, '021.end.save.json'), bytes, { flag: 'wx' })
            report.checkpoint = {
              path: '021.end.save.json',
              byteLength: bytes.length,
              sha256: sha256(bytes),
            }
            report.checkpointWorld = { ...INN_DOOR_RETURN_END, controlReturned: true }
            report.checks.terminalSave = 'passed'
            report.contextTraces = [await writeLongEvidenceArtifact(out, '021-trace.json', trace)]
            return bytes
          }
          const bytes = capture.enabled
            ? await capture.finish(
                page,
                { event: 'inn-door-control', scene, grid: INN_DOOR_RETURN_END.position },
                recordTerminal,
              )
            : await recordTerminal()
          if (live) return
          await page.close()
          const restored = await restore(bytes, INN_DOOR_RETURN_END, '021-fresh-context')
          report.markers.freshStart = await standing(INN_DOOR_RETURN_END)
          await walk(INN_DOOR_RETURN_FRESH, 'terminal-restore')
          report.markers.freshStep = await standing({
            ...INN_DOOR_RETURN_FRESH.completion,
            facing: 'down',
          })
          await page.screenshot({ path: resolve(out, '021-restored.png') })
          report.freshPresentation = await savePresentation('021-fresh-presentation.json')
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '021-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...restored, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          await diagnoseStatus(async () => {
            report.rejectedWorld = await snapshot()
          })
          if (!report.escapeTrace)
            await diagnoseStatus(async () => {
              const battle = await battleTrace()
              if (battle.events.length)
                report.escapeTrace = await writeEvidenceArtifact(
                  out,
                  '021-rejected-escape.json',
                  battle,
                )
            })
          if (!report.contextTraces)
            await diagnose(async () => {
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '021-rejected-trace.json',
                await archive(),
              )
            })
          if (!report.presentation)
            await diagnoseStatus(async () => {
              const rendered = await page.evaluate(() => window.__palacePresentation.read())
              if (rendered.frames.length)
                report.rejectedPresentation = await writeEvidenceArtifact(
                  out,
                  '021-rejected-presentation.json',
                  rendered,
                )
            })
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runInnDoorReturn()
