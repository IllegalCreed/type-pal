import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { readCaptureWorld } from './capture-local.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInnDepartureAuntRoomFade } from './inn-departure-fade.mjs'
import {
  INN_DEPARTURE_BEDROOM,
  INN_DEPARTURE_END,
  INN_DEPARTURE_ROUTE,
  INN_DEPARTURE_SCENES,
  INN_DEPARTURE_START,
  TRAVEL_BUNDLE,
} from './inn-departure-route.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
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
import { directStoryCommand, runStoryJourney } from './story-journey.mjs'

export async function runInnDeparture(args = process.argv.slice(2), live) {
  const { values } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine, from } = values
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || from, '023 requires the same-engine formal 022 report')
  const game = engine === 'game'
  const { predecessor, original, payload } = live
    ? { payload: await readCaptureWorld(live.page, engine) }
    : await (async () => {
        const priorPath = resolve(from)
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
        assert.deepEqual(prior.checkpointWorld, { ...INN_DEPARTURE_START, controlReturned: true })
        const predecessor = {
          report: priorPath,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '022')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), predecessor.sha256)
        const { value: priorFresh } = await readLongEvidenceArtifact(
          dirname(priorPath),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, priorFresh, payload)
        return { predecessor, original, payload }
      })()

  const scenes = INN_DEPARTURE_SCENES
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)
  const bundleCount = (snapshot) => {
    const inventory = game ? snapshot.gs.inventory : snapshot.world.inventory
    return inventory.find(({ itemId }) => String(itemId) === TRAVEL_BUNDLE)?.count ?? 0
  }

  function readGamePage() {
    const gs = window.__tpgs
    const box = gs.dialogBox
    if (!box || !['waiting-page-key', 'waiting-end-key'].includes(box.phase)) return null
    const text = [...box.shownLines, box.currentLineText].filter(Boolean).join('\n')
    return {
      key: JSON.stringify([gs.eventCursor?.ip, box.lineStartMs, box.style, text]),
      text,
      caller: gs.eventCursor?.ip,
      owner: gs.eventCursor?.triggerOwnerId ?? null,
      style: box.style,
      portrait: box.portraitIcon ?? null,
      speaker: box.titleText ?? null,
    }
  }

  function readReforgePage() {
    const cue = window.__tpObserve.readRuntime().dialogueSlots?.find(({ active }) => active)
    if (cue?.phase !== 'waiting-input') return null
    return {
      key: JSON.stringify([cue.pageStartedAtMs, cue.slot, cue.pageTextIds]),
      text: cue.visibleText,
      ids: cue.pageTextIds,
      style: cue.slot,
      portrait: cue.portraitAsset ?? null,
      speaker: cue.speaker ?? null,
    }
  }

  function readStanding({ point, after, ambience }) {
    const { frames, worlds, dialogues, ink } = window.__palacePresentation.read()
    const frame = frames.at(-1)
    const world = frame?.painted && worlds[frame.world]
    const [col, row] = point.position
    const actor = world?.cast.find(({ id }) => id === 'party')
    if (
      world?.scene !== point.scene ||
      world.ambience !== ambience ||
      frame.atMs <= after ||
      frame.effects.held ||
      frame.effects.blackHold ||
      frame.effects.battle ||
      dialogues[frame.dialogue].length ||
      ink[frame.ink].length ||
      actor?.position[0] !== 16 * (col - row) ||
      actor?.position[1] !== 8 * (col + row) ||
      actor.facing !== point.facing
    )
      return null
    return {
      frameId: frame.id,
      atMs: frame.atMs,
      position: actor.position,
      facing: actor.facing,
      ambience,
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-023-inn-departure${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        INN_DEPARTURE_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/inn-departure.config.mts',
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 260_000,
      initScripts: [
        installCommittedRoutePlayback,
        islandEntranceObserverScript(scenes, { compactReforgeScenes: game ? [] : scenes }),
        palacePresentationObserver(engine, scenes, !game),
      ],
      sources: [
        'data/extracted/events/all.json',
        'data/extracted/data/event-objects.json',
        'data/extracted/lookup/strings.json',
        'data/extracted/lookup/words.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          ...(game ? [] : [`projects/pal/content/scenes/${id}.json`]),
        ]),
        ...[10, 12].flatMap((map) => [
          `data/extracted/data/tilemap/${map}.json`,
          ...(game ? [] : [`projects/pal/content/maps/map-${String(map).padStart(3, '0')}.json`]),
        ]),
        ...(game
          ? PALACE_RENDER_SOURCES
          : [
              'projects/pal/manifest.json',
              'projects/pal/assets/index.json',
              ...['ambiences', 'locale', 'sprites', 'shared-scripts'].map(
                (source) => `projects/pal/content/${source}.json`,
              ),
            ]),
      ],
      async journey({ newPage, baseURL, report, out, health, until, capture }) {
        Object.assign(report, {
          fragment: '023',
          engine,
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', legs: [], inputs: [] },
          checks: {},
          markers: {},
          pages: [],
        })
        let page = live?.page
        let phase = 'restore'
        let scene = INN_DEPARTURE_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const evidence = (order) => page.evaluate((n) => window.__readErrandRouteInterval(n), order)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const clock = () => page.evaluate(() => performance.now())
        const readPage = () => page.evaluate(game ? readGamePage : readReforgePage)
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: { phase, scene, key, reason },
            record: (entry) => report.actions.push(entry),
          })
        const stand = (point, ambience = 'day', after = 0) =>
          until(
            () => page.evaluate(readStanding, { point, ambience, after }),
            Boolean,
            `${phase} presented`,
          )
        const restore = async (bytes, point, label) => {
          phase = 'restore'
          scene = point.scene
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await until(snapshot, (s) => ready(s) && at(s, point), `${label} control`)
          assert.equal(state.facing, point.facing)
          await waitForOpeningFrame(page, until)
          const proof = verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
          await page.evaluate(() => window.__palacePresentation.arm())
          await stand(point)
          return proof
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
            evidence,
            ready,
            health,
            finished: (state) =>
              at(state, leg.completion) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? state.dialog : state.runtime.dialogue)
                : ready(state)),
          })
          scene = leg.completion.scene
          console.log(`[023/${engine}] ${phase} → ${scene} ${leg.completion.position}`)
        }
        const advance = async (id, endpoint, ambience) => {
          let key
          const first = report.pages.length
          const deadline = Date.now() + 140_000
          phase = id
          for (;;) {
            health()
            const state = await snapshot()
            scene = continuousScene(state, engine)
            if (report.pages.length > first && ready(state) && scene === endpoint.scene) {
              assert(
                at(state, endpoint),
                `${id} returned control at an unexpected position ${state.position}`,
              )
              assert.equal(state.facing, endpoint.facing)
              const mark = await stand(endpoint, ambience)
              console.log(
                `[023/${engine}] ${id} → ${report.pages.length - first} pages; ${scene} ${endpoint.position}`,
              )
              return mark
            }
            assert(Date.now() < deadline, `${id} has no control at ${scene} ${state.position}`)
            const shown = await readPage()
            if (shown?.text && shown.key !== key) {
              if (capture.enabled)
                assert(
                  await capture.readable(
                    shown.text,
                    shown.key,
                    async () => (await readPage())?.key,
                  ),
                )
              report.pages.push({ ...shown, phase: id, scene, atMs: await clock() })
              await press('Enter', 'confirm a fully presented story page')
              key = shown.key
            }
            await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
          }
        }
        const savePresentation = async (name, storyTrace) => {
          await page.evaluate(() => window.__palacePresentation.seal())
          const data = await presentation()
          assert.equal(data.overflow, false)
          assert.deepEqual(data.errors, [])
          assert(data.frames.length && data.worlds.length)
          const proof = await writeEvidenceArtifact(out, name, data)
          if (storyTrace) {
            report.presentation = proof
            report.auntRoomFade = assertInnDepartureAuntRoomFade(data, storyTrace, engine)
          }
          return proof
        }
        try {
          if (live) {
            if (live.diagnosticStart && !game) {
              const handoff = live.previous.diagnosticHandoff
              const prior = handoff.sceneRuntimeRef
                ? { ...handoff.payload, sceneRuntime: live.previous.world.sceneRuntime }
                : handoff.payload
              report.checks.predecessorRestore = verifyTempleRestore(engine, await archive(), prior)
            }
            await page.evaluate(() => window.__palacePresentation.arm())
            await stand(INN_DEPARTURE_START)
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              INN_DEPARTURE_START,
              '022-predecessor',
            )
          }
          await capture.arm(page, {
            event: 'guest-room-control',
            scene,
            grid: INN_DEPARTURE_START.position,
          })
          report.markers.start = await stand(INN_DEPARTURE_START, 'day', await clock())
          for (const leg of INN_DEPARTURE_ROUTE.visitAunt) await walk(leg)
          report.markers.night = await advance(
            'aunt-and-night-awakening',
            INN_DEPARTURE_BEDROOM,
            'night',
          )
          await walk(INN_DEPARTURE_ROUTE.night)
          report.markers.morning = await advance('night-in-the-hall', INN_DEPARTURE_BEDROOM, 'day')
          for (const leg of INN_DEPARTURE_ROUTE.morning) await walk(leg)
          phase = 'open-aunt-door'
          await press('Enter', 'open both leaves of the aunt’s door')
          await until(
            () =>
              page.evaluate(
                (legacy) =>
                  legacy
                    ? [70, 71].every((id) => window.__tpgs.allEventObjects[id].sState < 2)
                    : ['e70', 'e71'].every(
                        (id) =>
                          !window.__rfScene.entities.find((actor) => actor.id === id)?.collide,
                      ),
                game,
              ),
            Boolean,
            'both door leaves opened',
          )
          await walk(INN_DEPARTURE_ROUTE.enterAuntRoom)
          await walk(INN_DEPARTURE_ROUTE.trust)
          report.markers.end = await advance('aunt-entrusts-linger', INN_DEPARTURE_END, 'day')
          report.storyBounds = {
            startAtMs: report.markers.start.atMs,
            endAtMs: report.markers.end.atMs,
          }
          if (capture.enabled)
            await page.waitForFunction(
              (end) => performance.now() >= end + 450,
              report.markers.end.atMs,
            )
          await page.screenshot({ path: resolve(out, '023-stop.png') })
          await capture.finish(page, {
            event: 'aunt-room-control',
            scene,
            grid: INN_DEPARTURE_END.position,
          })
          const storyTrace = await archive()
          if (live)
            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '023-live-trace.json', storyTrace),
            ]
          report.presentation = await savePresentation('023-presentation.json', storyTrace)
          if (live) {
            report.route.status = 'passed'
            report.endWorld = { ...INN_DEPARTURE_END, controlReturned: true }
            assert.equal(
              bundleCount(await readCaptureWorld(page, engine)),
              bundleCount(payload) + 1,
              'travel bundle settlement',
            )
            return
          }
          phase = 'terminal-save'
          const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
          assert.equal(
            bundleCount(JSON.parse(bytes)),
            bundleCount(payload) + 1,
            'travel bundle settlement',
          )
          await writeFile(resolve(out, '023.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '023.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checkpointWorld = { ...INN_DEPARTURE_END, controlReturned: true }
          report.checks.terminalSave = 'passed'
          report.contextTraces = [await writeLongEvidenceArtifact(out, '023-trace.json', trace)]
          await page.close()
          const proof = await restore(bytes, INN_DEPARTURE_END, '023-fresh-context')
          report.markers.freshStart = await stand(INN_DEPARTURE_END)
          await walk(INN_DEPARTURE_ROUTE.fresh, 'terminal-restore')
          report.markers.freshStep = await stand({
            ...INN_DEPARTURE_ROUTE.fresh.completion,
            facing: 'left',
          })
          await page.screenshot({ path: resolve(out, '023-restored.png') })
          report.freshPresentation = await savePresentation('023-fresh-presentation.json')
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '023-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const causal = await archive().catch(() => null)
            if (causal && !report.contextTraces)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '023-rejected-trace.json',
                causal,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '023-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runInnDeparture()
