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
import { pressRecordedKey } from './input-ledger.mjs'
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
import { palaceFarewellObserverScript } from './palace-farewell-observer.mjs'
import {
  PALACE_AFTERMATH_END,
  PALACE_FAREWELL_END,
  PALACE_FAREWELL_ENTRY,
  PALACE_FAREWELL_FRESH,
  PALACE_FAREWELL_LEGS,
  PALACE_FAREWELL_SCENES,
  PALACE_FAREWELL_START,
} from './palace-farewell-route.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

export async function runPalaceFarewell(args = process.argv.slice(2), live) {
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
  assert(live || values.from, '020 requires the same-engine 019 formal report')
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
        assert.deepEqual(prior.checkpointWorld, { ...PALACE_FAREWELL_START, controlReturned: true })
        assert.equal(prior.persistence.freshContext, true)
        const predecessor = {
          report: priorPath,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '019')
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
    kitchenReady(state, engine) && (game || !state.runtime.dialogueSlots?.length)
  const at = (state, target) =>
    continuousScene(state, engine) === target.scene &&
    equal(continuousGrid(state.position, engine), target.position)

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

  function readStandingFrame({ scene, position: [col, row], facing, after }) {
    const { frames, worlds, dialogues } = window.__palacePresentation.read()
    const frame = frames.at(-1)
    const world = frame?.painted && worlds[frame.world]
    if (
      world?.scene !== scene ||
      frame.atMs < after ||
      frame.effects.held ||
      frame.effects.blackHold ||
      frame.effects.battle ||
      dialogues[frame.dialogue].length !== 0
    )
      return null
    const pose = world.cast.find(({ id }) => id === 'party')
    return pose?.position[0] === 16 * (col - row) &&
      pose.position[1] === 8 * (col + row) &&
      pose.facing === facing
      ? { frameId: frame.id, atMs: frame.atMs, position: pose.position, facing: pose.facing }
      : null
  }

  const scenes = PALACE_FAREWELL_SCENES
  await runStoryJourney(
    {
      name: `${engine}-020-palace-farewell${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        PALACE_FAREWELL_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/palace-farewell.config.mts',
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        [palaceFarewellObserverScript(), palacePresentationObserver(engine, scenes, !game)].join(
          ';',
        ),
      ],
      sources: [
        'data/extracted/data/event-objects.json',
        'data/extracted/events/all.json',
        'data/extracted/lookup/strings.json',
        'data/extracted/lookup/words.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        ...[8, 9].flatMap((map) => [
          `data/extracted/data/tilemap/${map}.json`,
          `projects/pal/content/maps/map-00${map}.json`,
        ]),
        ...['ambiences', 'locale', 'sprites', 'shared-scripts'].map(
          (name) => `projects/pal/content/${name}.json`,
        ),
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '020',
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
          markers: {},
        })
        let page = live?.page
        let phase = 'restore'
        let scene = PALACE_FAREWELL_START.scene
        let lastPageKey
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const clock = () => page.evaluate(() => performance.now())
        const archive = () => readLongEvidenceArchive(page)
        const evidence = (afterOrder) =>
          page.evaluate((order) => window.__readErrandRouteInterval(order), afterOrder)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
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
          assert.equal(state.facing, point.facing)
          return state
        }
        const standing = (point, after = 0) =>
          until(
            () => page.evaluate(readStandingFrame, { ...point, after }),
            Boolean,
            `${phase} actual standing frame`,
          )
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
        const readPage = () => page.evaluate(game ? readGamePage : readReforgePage)
        const advance = async (id, targetScene, count, owner) => {
          phase = id
          scene = targetScene
          for (let index = 0; index < count; index++) {
            const shown = await until(
              async () => {
                const dialog = await readPage()
                if (!dialog?.text || dialog.key === lastPageKey) return null
                const state = await snapshot()
                return continuousScene(state, engine) === scene ? dialog : null
              },
              Boolean,
              `${id} dialogue ${index + 1}/${count}`,
            )
            if (game) assert.equal(shown.owner, owner)
            report.pages.push({ ...shown, scene, id, atMs: await clock() })
            if (capture.enabled)
              assert(
                await capture.readable(shown.text, shown.key, async () => (await readPage())?.key),
              )
            await press('Enter', 'confirm fully shown dialogue')
            lastPageKey = shown.key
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
            finished: (s) =>
              at(s, leg.completion) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? s.dialog : s.runtime?.dialogue)
                : ready(s)),
          })
          scene = leg.completion.scene
          console.log(`[020/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
        }
        const savePresentation = async (name) => {
          await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await presentation()
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          return writeEvidenceArtifact(out, name, rendered)
        }
        try {
          let diagnosticRestore
          if (live) {
            await control(PALACE_FAREWELL_START)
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
              PALACE_FAREWELL_START,
              '019-predecessor',
            )
          }
          await standing(PALACE_FAREWELL_START)
          await capture.arm(page, {
            event: '019-palace-gate-control',
            scene,
            grid: PALACE_FAREWELL_START.position,
          })
          report.markers.start = await standing(PALACE_FAREWELL_START, await clock())
          await walk(PALACE_FAREWELL_LEGS[0])
          await control(PALACE_FAREWELL_ENTRY)
          report.markers.palaceEntry = await standing(PALACE_FAREWELL_ENTRY)
          await walk(PALACE_FAREWELL_LEGS[1])
          await advance('aftermath', 's020', 3, 352)
          await control(PALACE_AFTERMATH_END)
          report.markers.aftermathControl = await standing(PALACE_AFTERMATH_END)
          await walk(PALACE_FAREWELL_LEGS[2])
          await advance('last-wish', 's020', 21, 349)
          await advance('grave-farewell', 's019', 6, null)
          await control(PALACE_FAREWELL_END)
          report.markers.end = await standing(PALACE_FAREWELL_END)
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
              'terminal grave pose submitted after the final dialogue',
            )
          await page.screenshot({ path: resolve(out, '020-stop.png') })
          const recordTerminal = async () => {
            report.presentation = await savePresentation('020-presentation.json')
            if (live) {
              await recordLiveStory({
                report,
                out,
                point: PALACE_FAREWELL_END,
                archive,
                diagnosticRestore,
              })
              return
            }
            phase = 'terminal-save'
            const { bytes, trace } = await saveTemple({
              page,
              engine,
              press: (key) => press(key, 'save recovered control after grave farewell'),
              until,
              archive,
            })
            await writeFile(resolve(out, '020.end.save.json'), bytes, { flag: 'wx' })
            report.checkpoint = {
              path: '020.end.save.json',
              sha256: sha256(bytes),
              byteLength: bytes.length,
            }
            report.checkpointWorld = { ...PALACE_FAREWELL_END, controlReturned: true }
            report.checks.terminalSave = 'passed'
            report.contextTraces = [await writeLongEvidenceArtifact(out, '020-trace.json', trace)]
            return bytes
          }
          const bytes = capture.enabled
            ? await capture.finish(
                page,
                { event: 'grave-farewell-control', scene, grid: PALACE_FAREWELL_END.position },
                recordTerminal,
              )
            : await recordTerminal()
          if (live) return
          await page.close()
          const proof = await restore(bytes, PALACE_FAREWELL_END, '020-fresh-context')
          report.markers.freshStart = await standing(PALACE_FAREWELL_END)
          await walk(PALACE_FAREWELL_FRESH, 'terminal-restore')
          report.markers.freshStep = await standing({
            ...PALACE_FAREWELL_FRESH.completion,
            facing: 'left',
          })
          await page.screenshot({ path: resolve(out, '020-restored.png') })
          report.freshPresentation = await savePresentation('020-fresh-presentation.json')
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '020-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            const trace = await archive().catch(() => null)
            if (trace && !report.contextTraces)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '020-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '020-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runPalaceFarewell()
