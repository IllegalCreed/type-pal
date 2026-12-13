import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { kitchenReady } from './kitchen-contract.mjs'
import { readLongEvidenceArchive, writeLongEvidenceArtifact } from './long-evidence.mjs'
import {
  readTemplePredecessor,
  restoreTempleSave,
  saveTemple,
  verifyTempleRestore,
} from './mountain-temple-checkpoint.mjs'
import {
  HILLSIDE_LEAD_BEATS,
  TEMPLE_END,
  TEMPLE_FRESH,
  TEMPLE_MAPS,
  TEMPLE_ROUTE,
  TEMPLE_SCENES,
  TEMPLE_START,
} from './mountain-temple-route.mjs'
import { waitForOpeningFrame } from './opening-frame.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'

import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'

async function waitForHillsideLead(page, game) {
  const target = await page.evaluate(
    ({ game, beats }) => {
      const { events } = window.__readErrandNpcTrace(['e154'])
      const first = events.find(
        (row) => row.id === 'e154' && row.kind === 'actor' && row.scene === 's006',
      )
      if (first?.source !== 'observe:causal') throw new Error('missing inherited hillside gait')
      // Game observes just before its first chase command. Reforge observes the previous tick.
      return first.tick + beats - (game ? 1 : 0)
    },
    { game, beats: HILLSIDE_LEAD_BEATS },
  )
  await page.waitForFunction(
    (tick) => {
      const draw = window.__readErrandDrive().worldRender
      if (!draw) return false
      if (draw.scene !== 's006' || draw.tick > tick) throw new Error('missed hillside launch beat')
      return draw.tick === tick
    },
    target,
    { timeout: 3000 },
  )
}

export async function runMountainTemple(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '015 requires an engine-owned formal 014 story report')
  const game = engine === 'game'
  const { predecessor, original } = live ? {} : await readTemplePredecessor(engine, options.from)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)

  await runStoryJourney(
    {
      name: `${engine}-015-mountain-temple${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/mountain-temple-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        `${islandEntranceObserverScript(TEMPLE_SCENES, { compactReforgeScenes: ['s006'] })};${palacePresentationObserver(engine, TEMPLE_SCENES, !game)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'data/extracted/events/all.json',
        ...TEMPLE_MAPS.flatMap((id) => [
          `data/extracted/data/tilemap/${id}.json`,
          `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
        ]),
        ...TEMPLE_SCENES.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        'projects/pal/content/ambiences.json',
        'projects/pal/content/sprites.json',
        'projects/pal/content/shared-scripts.json',
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          fragment: '015',
          engine,
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
        })
        let page = live?.page
        let phase = '014-restore'
        let scene = TEMPLE_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const readPresentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, key, reason, scene }),
            record: (action) => report.actions.push(action),
          })
        const restore = async (bytes, point) => {
          scene = point.scene
          page = await newPage(phase)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await until(snapshot, (s) => ready(s) && at(s, point), phase, 30_000)
          assert.equal(state.facing, point.facing, phase)
          await waitForOpeningFrame(page, until)
          return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
        }
        const walk = async (leg) => {
          phase = leg.id
          scene = leg.scene
          const inherited = live && !live.diagnosticStart && leg === TEMPLE_ROUTE[0]
          const end = await executeFixedRoute({
            page,
            engine,
            plan: fixedRoutePlan(engine, leg),
            scene,
            id: phase,
            phase,
            report,
            snapshot,
            ready,
            health,
            beforeFirstInput: inherited ? () => waitForHillsideLead(page, game) : undefined,
            consecutiveSteps: Boolean(inherited),
            evidence: () => page.evaluate(() => window.__readErrandRouteEvidence()),
            finished: (state) => ready(state) && at(state, leg.completion),
          })
          console.log(
            `[015/${engine}] ${phase} → ${leg.completion.scene} ${leg.completion.position}`,
          )
          return end
        }
        const readCue = () =>
          page.evaluate(
            game
              ? () => {
                  const npc = window.__tpgs.npcs.find(({ id }) => id === 195)
                  return (
                    npc && {
                      label: npc.triggerLabel,
                      state: npc.sState,
                      range: npc.triggerMode - 4,
                    }
                  )
                }
              : () => {
                  const npc = window.__rfScene.entities.find(({ id }) => id === 'e195')
                  return (
                    npc && {
                      label: npc.pages?.[0]?.trigger?.on,
                      state: npc.hidden ? 0 : 2,
                      range: npc.pages?.[0]?.trigger?.range,
                    }
                  )
                },
          )
        const assertArmed = async () =>
          assert.deepEqual(await readCue(), {
            label: game ? 'L_2205' : 'touch',
            state: 2,
            range: 2,
          })

        try {
          if (live) {
            const start = await until(
              snapshot,
              (s) => ready(s) && at(s, TEMPLE_START),
              'live hillside start',
            )
            assert.equal(start.facing, TEMPLE_START.facing)
          } else {
            report.checks.predecessorRestore = await restore(original, TEMPLE_START)
          }
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'first native hillside paint',
          )
          await capture.arm(page, { event: 'hillside-start', scene, grid: TEMPLE_START.position })
          const startAtMs = await page.evaluate(() => performance.now())
          for (const leg of TEMPLE_ROUTE) await walk(leg)
          const end = await snapshot()
          assert(ready(end) && at(end, TEMPLE_END))
          assert.equal(end.facing, TEMPLE_END.facing)
          await assertArmed()
          report.endWorld = {
            scene,
            position: end.position,
            facing: end.facing,
            controlReturned: true,
          }
          await page.screenshot({ path: resolve(out, '015-stop.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, {
            event: 'before-jiu-jianxian',
            scene,
            grid: TEMPLE_END.position,
          })
          const rendered = await readPresentation()
          assert(rendered.frames.length && rendered.worlds.length)
          assert.deepEqual(rendered.errors, [])
          assert.equal(rendered.overflow, false)
          assert(!options.capture || rendered.media.length)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }
          report.presentation = await writeEvidenceArtifact(out, '015-presentation.json', rendered)
          if (live) {
            await recordLiveStory({ report, out, point: TEMPLE_END, archive })
            return
          }
          phase = 'terminal-save'
          const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
          report.contextTraces = [await writeLongEvidenceArtifact(out, '015-trace.json', trace)]
          await writeFile(resolve(out, '015.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '015.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'terminal-restore'
          const proof = await restore(bytes, TEMPLE_END)
          await assertArmed()
          await walk(TEMPLE_FRESH)
          await assertArmed()
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '015-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const trace = await archive().catch(() => null)
            if (trace)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '015-rejected-trace.json',
                trace,
              )
            const presentation = await readPresentation().catch(() => null)
            if (presentation?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '015-rejected-presentation.json',
                presentation,
              )
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runMountainTemple()
