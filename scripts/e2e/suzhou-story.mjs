import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback, recordStandingPartyInput } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { writeLongEvidenceArtifact } from './long-evidence.mjs'
import {
  restoreTempleSave,
  saveTemple,
  verifyTempleRestore,
} from './mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import { PALACE_RENDER_SOURCES } from './palace-overnight-presentation.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import {
  playStoryBattle,
  readPresentedPage,
  STORY_PAGE_WAITING,
  storyPageKey,
  waitForAftermath,
} from './story-battle-playback.mjs'
import { storyEvidenceReader } from './story-failure-evidence.mjs'
import { recordLiveStory, runStoryJourney } from './story-journey.mjs'
export function observeSuzhouBattle(
  engine,
  scenes,
  owner,
  watched,
  contacts,
  battleScene = scenes[0],
  { longDialogue = false } = {},
) {
  return observeStoryBattle(scenes, {
    engine,
    scene: battleScene,
    gameScene: Number(battleScene.slice(1)) + 1,
    ...(battleScene !== scenes[0] && { visitScenes: scenes }),
    owner,
    longDialogue,
    seed: 4,
    watched,
    routeContacts: contacts.map((id) =>
      typeof id === 'string' ? { scene: scenes[0], owner: id } : id,
    ),
  })
}

// A long scripted pan can outlast the normal landing guard. Require an
// actual painted waypoint after the last committed move before arming it.
// A late poll can still see a one-frame turn, never an earlier visit.
export function paintedWaypoint({ after, scene, x, y }) {
  const { frames, worlds, overflow } = globalThis.__palacePresentation.read()
  if (overflow) throw new Error('incomplete camera recording')
  for (let i = frames.length - 1; i >= 0 && frames[i].atMs > after; i--) {
    const { world, painted } = frames[i]
    const view = worlds[world]
    if (painted && view?.scene === scene && view.camera[0] === x && view.camera[1] === y)
      return true
  }
  return false
}

function beforeLanding(page, leg, plan, game) {
  if (leg.cameraCheckpoint) {
    assert(!leg.pressurePlate && plan.steps.length)
    return async (afterOrder) => {
      const after = await page.evaluate(
        (n) => window.__readErrandRouteInterval(n).events.at(-1).atMs,
        afterOrder,
      )
      const reached = await page.waitForFunction(
        paintedWaypoint,
        { ...leg.cameraCheckpoint, after },
        { polling: 100, timeout: 15_000 },
      )
      await reached.dispose()
    }
  }
  if (game && leg.pressurePlate)
    return async (afterOrder) => {
      const { scene, position } = plan.completion
      const released = await page.waitForFunction(
        plateReleased,
        { afterOrder, scene, position },
        { timeout: 2500 },
      )
      await released.dispose()
    }
}

// A same-map pressure plate runs one world beat after Game commits
// the landing. Do not arm the final ready guard during that free beat.
// The ordinary completion and the independent snapshot still run after it.
export function plateReleased({ afterOrder, scene, position }) {
  const { events } = globalThis.__readErrandRouteInterval(afterOrder, true)
  const last = events.findLast((q) => q.id === 'party' && q.source === 'commit:tickSceneInput')
  if (!last || last.scene !== scene || position.some((v, i) => v !== last.state.position[i]))
    throw new Error('pressure plate landing moved')
  const edges = events.filter((e) => e.kind === 'control' && e.order > last.order)
  if (
    edges.length > 2 ||
    edges.some(
      (e, i) =>
        e.sceneVisit !== last.sceneVisit ||
        e.scene !== scene ||
        e.state !== (i === 1) ||
        e.tick !== last.tick + i + 1,
    )
  )
    throw new Error('pressure plate control interval')
  return edges.length === 2
}

// A floor switch can take control one world tick after the player
// lands. The route already released its last key and witnessed the target.
// Recheck the independent snapshot at that same cell. Never feed another
// input, wait through a dialogue, or follow the party to another tile.
export async function arrivalSnapshot({ snapshot, until, at, ready }, leg) {
  const point = leg.completion
  const initial = await snapshot()
  const pending = (s) =>
    at(s, point) &&
    !ready(s) &&
    !s.dialog &&
    !s.runtime?.dialogue &&
    !s.runtime?.dialogueSlots?.length
  if (point.mode !== 'ready' || leg.scene !== point.scene || !pending(initial)) return initial
  return until(snapshot, (s) => !pending(s), `${leg.id} landing control`)
}

// The chapter runner asks each real driver for its complete source manifest
// before opening a page. The symbol cannot be supplied via CLI options.
export const describeStorySources = Symbol('describe story sources')
export async function runSuzhouStory({
  args,
  live,
  fragment,
  name,
  start,
  end,
  fresh: FRESH,
  freshFacing,
  scenes,
  maps,
  extraSources = [],
  observation,
  beats,
  startEvent,
  endEvent,
  readStart,
  verifyStart,
  traceConfig = 'scripts/e2e/suzhou-encounter.config.mts',
  quickVictory,
  playBattle = playStoryBattle,
  beforeConfirm,
  exitActor,
  waitForRemoval = false,
  terminalFrames,
  story,
}) {
  const { values } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine, from } = values
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || from, `${fragment} requires a same-engine readback`)
  const game = engine === 'game'
  const sources = [
    ...extraSources,
    'data/extracted/events/all.json',
    'data/extracted/lookup/strings.json',
    'data/extracted/lookup/words.json',
    'data/extracted/data/event-objects.json',
    ...scenes.flatMap((id) => [
      `data/extracted/data/scene/${Number(id.slice(1))}.json`,
      `projects/pal/content/scenes/${id}.json`,
    ]),
    ...maps.flatMap((map) => [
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
      'battle-fields',
      'items',
      'skills',
    ].map((name) => `projects/pal/content/${name}.json`),
    ...(game
      ? PALACE_RENDER_SOURCES
      : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
  ]
  if (live === describeStorySources) return { fragment, sources }
  const START = typeof start === 'function' ? start(engine) : start
  const END = end(engine)
  const { predecessor, original } = live ? (live.dock ?? {}) : await readStart(engine, from)
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)

  await runStoryJourney(
    {
      name: `${engine}-${fragment}-${name}${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        Q2_DEFEAT_ENGINE: engine,
        Q2_BOSS_FOREGROUND: '0',
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig,
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 450_000,
      initScripts: [installCommittedRoutePlayback, observation(engine)],
      sources,
      async journey({ newPage, baseURL, report, out, health, until, capture }) {
        Object.assign(report, {
          engine,
          fragment,
          kind: report.profile,
          secondaryDiagnostics: [],
          case: 'story',
          predecessor,
          route: { status: 'running', legs: [], inputs: [] },
          checks: {},
          markers: {},
          pages: [],
          battlePages: [],
          battlePlan: [],
          settlement: [],
        })
        let page = live?.page
        let phase = 'restore'
        let scene = START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const { archive, collectFailure } = storyEvidenceReader({ page: () => page, report, out })
        const evidence = (order) =>
          page.evaluate((n) => window.__readErrandRouteInterval(n, true), order)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const battleTrace = () => page.evaluate(() => window.__defeat.trace())
        const press = (key, reason, { beforeRelease } = {}) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            beforeRelease,
            action: { phase, key, reason, scene },
            record: (entry) => report.actions.push(entry),
          })
        const control = async (point) => {
          const state = await until(snapshot, (s) => ready(s) && at(s, point), `${phase} control`)
          if (point.facing) assert.equal(state.facing, point.facing)
          return state
        }
        const painted = () =>
          until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'actual world paint',
          )
        const restore = async (bytes, point, label) => {
          phase = 'restore'
          scene = point.scene
          if (!live?.chapterEntry) page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          await control(point)
          await waitForOpeningFrame(page, until)
          const proof =
            point === START
              ? verifyStart(engine, await archive(), bytes)
              : verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
          await page.evaluate(() => window.__palacePresentation.arm())
          await painted()
          return proof
        }
        const walk = async (leg, context = 'story', battles) => {
          phase = leg.id
          scene = leg.scene
          const plan = fixedRoutePlan(engine, leg)
          const run = (beforeFirstInput) =>
            executeFixedRoute({
              page,
              engine,
              plan,
              beforeFirstInput,
              beforeEnd: beforeLanding(page, leg, plan, game),
              scene,
              phase,
              id: leg.id,
              context,
              report,
              snapshot: () => arrivalSnapshot({ snapshot, until, at, ready }, leg),
              ready,
              evidence,
              health,
              releaseOnCommit: true,
              battles,
              consecutiveSteps: true,
              finished: (state) =>
                at(state, leg.completion) &&
                (leg.completion.mode === 'dialogue'
                  ? Boolean(game ? state.dialog : state.runtime?.dialogue)
                  : leg.completion.mode === 'blocked-world'
                    ? !ready(state) && !(game ? state.dialog : state.runtime?.dialogue)
                    : ready(state)),
            })
          if (leg.standingPhase === undefined) await run(leg.beforeFirstInput)
          else {
            assert.equal(leg.beforeFirstInput, undefined, 'two first-input conditions')
            report.standingInputs ??= {}
            report.standingInputs[phase] = await recordStandingPartyInput(
              page,
              engine,
              leg.standingPhase,
              plan.steps[0].key,
              run,
            )
          }
          scene = leg.completion.scene
        }
        const reader = {
          enabled: capture.enabled,
          async readable(text, key, readKey) {
            const index = report.pages.length + report.battlePages.length
            const beat = beats[index]
            assert(Number.isInteger(beat), 'unplanned dialogue page')
            if (!(await capture.readable(text, key, readKey))) return false
            const deadline = report.markers.start.atMs + beat * 100
            await page.waitForFunction((at) => performance.now() >= at, deadline)
            return (await readKey()) === key
          },
        }
        const advance = async (id, count, destination = scene, firstPromptMs = 20000) => {
          scene = destination
          phase = id
          let key = report.pages.at(-1)?.key
          const watch = { waiting: [...STORY_PAGE_WAITING], destination: END.scene }
          for (let i = 0; i < count; i++) {
            const box = await until(
              async () => {
                const next = await page.evaluate(waitForAftermath, watch)
                const current = storyPageKey(next?.box)
                return current && current !== key && next.box
              },
              Boolean,
              `${id} page ${i + 1}`,
              i === 0 ? firstPromptMs : 20000,
            )
            key = storyPageKey(box)
            if (capture.enabled)
              assert(
                await reader.readable(box.text, key, () =>
                  page.evaluate(() => window.__defeat.read().state?.box).then(storyPageKey),
                ),
              )
            if (beforeConfirm) await beforeConfirm({ page, engine, id, index: i })
            report.pages.push({ ...(await readPresentedPage(page, key, !game)), scene, id })
            await press(game ? 'Space' : 'Enter', 'confirm the fully drawn story page')
          }
        }
        const readSealedPresentation = async (sealed = false) => {
          if (!sealed) await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await presentation()
          assert(rendered.frames.length && rendered.worlds.length)
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          return rendered
        }
        const marker = (point) =>
          page.evaluate(({ scene, position: [col, row], facing, mode, poses }) => {
            const { frames, worlds, dialogues } = window.__palacePresentation.read()
            const frame = frames.at(-1)
            const world = frame?.painted && worlds[frame.world]
            const party = world?.cast?.find(({ id }) => id === 'party')
            if (
              world?.scene === scene &&
              party?.position[0] === 16 * (col - row) &&
              party?.position[1] === 8 * (col + row) &&
              party.facing === facing &&
              (!poses ||
                poses.every(([id, index]) =>
                  world.cast.some((a) => a.id === id && a.frame === index),
                )) &&
              !frame.effects.held &&
              !frame.effects.blackHold &&
              !frame.effects.battle &&
              (mode === 'dialogue'
                ? dialogues[frame.dialogue].some((slot) => slot.lines?.some(Boolean))
                : !dialogues[frame.dialogue].length)
            )
              return { frameId: frame.id, atMs: frame.atMs, position: party.position, facing }
            return null
          }, point)
        const standing = (point) =>
          until(() => marker(point), Boolean, `${phase} actual standing frame`)
        try {
          if (live?.chapterEntry) {
            report.checks.predecessorRestore = await restore(original, START, 'chapter-predecessor')
            await live.onLoaded()
          } else if (live) {
            await control(START)
            if (live.diagnosticStart && !game) {
              const handoff = live.previous.diagnosticHandoff
              const payload = handoff.sceneRuntimeRef
                ? { ...handoff.payload, sceneRuntime: live.previous.world.sceneRuntime }
                : handoff.payload
              report.checks.predecessorRestore = verifyTempleRestore(
                engine,
                await archive(),
                payload,
              )
            }
            await page.evaluate(() => window.__palacePresentation.arm())
            await painted()
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              START,
              `${String(Number(fragment.split('-')[0]) - 1).padStart(3, '0')}-predecessor`,
            )
          }
          await capture.arm(page, {
            event: startEvent,
            scene,
            grid: START.position,
          })
          report.markers.start = await standing(START)
          const battle = async (plan, requiredOutcome = 'victory') => {
            phase = 'story-battle'
            await until(
              () =>
                page.evaluate(() =>
                  window.__defeat.trace().events.some(({ kind }) => kind === 'prepared'),
                ),
              Boolean,
              'native battle preparation after clearing the last world dialogue',
            )
            if (quickVictory) {
              assert.equal(requiredOutcome, 'victory')
              report.battle = await quickVictory({
                page,
                engine,
                press,
                until,
                health,
                capture: capture.enabled,
                start: report.markers.start.atMs,
              })
              report.settlement = report.battle.settlement
              report.outcome = report.battle.result
              return
            }
            report.outcome = await playBattle(
              { page, engine, press, health, capture: reader, report },
              plan,
              requiredOutcome,
            )
          }
          await story({
            until,
            walk,
            advance,
            battle,
            control,
            press,
            engine,
            report,
            page,
            capture: capture.enabled,
            health,
          })
          phase = 'end-control'
          await control(END)
          // A final dialogue may transfer the party without another walk.
          // Bind both the save action and the movie to the verified destination.
          scene = END.scene
          if (exitActor) {
            // Game can return control while the guest is still walking out.
            // Keep hands off the keyboard until his last visible step has cleared.
            report.markers.control = await standing(END)
            await page.waitForFunction(
              ({ actor, after, removed, game, sceneId }) => {
                if (removed) {
                  const state = game
                    ? window.__tpgs.npcs.find((n) => n.id === Number(actor.slice(1)))?.sState
                    : window.__rfWorld.script.entityState?.[sceneId]?.[actor]
                  if (state !== 0) return false
                }
                const { frames, worlds } = window.__palacePresentation.read()
                const f = frames.at(-1)
                return (
                  f?.painted && f.id >= after && worlds[f.world]?.cast.every((c) => c.id !== actor)
                )
              },
              {
                actor: exitActor,
                after: report.markers.control.frameId,
                removed: waitForRemoval,
                game: engine === 'game',
                sceneId: END.scene,
              },
              { timeout: 4000 },
            )
            await control(END)
          }
          // Releasing the last key and returning control can precede the idle drawing.
          report.markers.end = await standing({ ...END, poses: terminalFrames })
          report.storyBounds = {
            startAtMs: report.markers.start.atMs,
            endAtMs: report.markers.end.atMs,
          }
          if (capture.enabled && (!live || live.terminal))
            await page.waitForFunction(
              (at) => performance.now() >= at + 450,
              report.storyBounds.endAtMs,
            )
          if (live?.parkChapter) await live.parkChapter(END)
          await page.screenshot({ path: resolve(out, `${fragment}-stop.png`) })
          // Freeze proof and persist while the terminal world is still the
          // one we filmed. Offloading the recording can take minutes, during
          // which ambient actors are free to reach the party and move it.
          const checkpoint = async () => {
            await page.evaluate(() => window.__palacePresentation.seal())
            if (live) return null
            // The page keeps animating while the video is encoded. Freeze
            // sounds and encounters on the very same cut as world scripts.
            await page.evaluate(() => {
              window.__e2eSealBattleAtWorldCut = () => {
                window.__e2eBattleAtWorldCut = structuredClone(window.__defeat.trace())
                delete window.__e2eSealBattleAtWorldCut
              }
            })
            phase = 'terminal-save'
            await control(END)
            const data = await saveTemple({ page, engine, press, until, archive })
            const payload = JSON.parse(data.bytes)
            const position = game
              ? [payload.gs.party.x, payload.gs.party.y]
              : [payload.position.pos.col, payload.position.pos.row, payload.position.pos.height]
            assert.deepEqual(
              continuousGrid(position, engine),
              END.position,
              'saved grid differs from recorded exit',
            )
            return data
          }
          const terminal = capture.enabled
            ? await capture.finish(
                page,
                { event: endEvent, scene, grid: END.position },
                checkpoint,
                { fastTranscode: true },
              )
            : await checkpoint()
          const recorded = await readSealedPresentation(true)
          report.presentation = await writeEvidenceArtifact(
            out,
            `${fragment}-presentation.json`,
            recorded,
          )
          const rawBattle = live
            ? await battleTrace()
            : await page.evaluate(() => window.__e2eBattleAtWorldCut)
          assert(rawBattle, 'missing paired battle/world evidence cut')
          assert.equal(rawBattle.overflow, false)
          assert.deepEqual(rawBattle.errors, [])
          report.battleTrace = await writeEvidenceArtifact(
            out,
            `${fragment}-battle.json`,
            rawBattle,
          )
          if (live) {
            await recordLiveStory({
              report,
              out,
              point: END,
              archive,
              chapterEntry: live.chapterEntry,
            })
            return
          }
          const { bytes, trace } = terminal
          await writeFile(resolve(out, `${fragment}.end.save.json`), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: `${fragment}.end.save.json`,
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checkpointWorld = { ...END, controlReturned: true }
          report.checks.terminalSave = 'passed'
          report.contextTraces = [
            await writeLongEvidenceArtifact(out, `${fragment}-trace.json`, trace),
          ]
          await page.close()
          const proof = await restore(bytes, END, `${fragment}-fresh-context`)
          report.markers.freshStart = await standing(END)
          await walk(FRESH, 'terminal-restore')
          report.markers.freshStep = await standing({
            ...FRESH.completion,
            facing: freshFacing,
            poses: FRESH.poses,
          })
          await page.screenshot({ path: resolve(out, `${fragment}-restored.png`) })
          report.freshPresentation = await writeEvidenceArtifact(
            out,
            `${fragment}-fresh-presentation.json`,
            await readSealedPresentation(),
          )
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, `${fragment}-fresh-trace.json`, await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
          console.log(
            `[${fragment}/${engine}] ${name}, ${report.pages.length} story pages and native restored step`,
          )
        } catch (error) {
          report.failedPhase = phase
          await collectFailure({ snapshot, presentation, battleTrace })
          throw error
        }
      },
    },
    live,
  )
}
