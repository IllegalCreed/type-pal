import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import {
  installCommittedRoutePlayback,
  recordStandingPartyInput,
  waitForStandingPartyGait,
} from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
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
import { directStoryCommand, recordLiveStory, runStoryJourney } from './story-journey.mjs'
import { settleHillsideEncounter } from './temple-return-encounter.mjs'
import {
  returnPageContents,
  sealInnDoor,
  TEMPLE_RETURN_CHECKPOINT,
  TEMPLE_RETURN_END,
  TEMPLE_RETURN_FRESH,
  TEMPLE_RETURN_MAPS,
  TEMPLE_RETURN_ROUTE,
  TEMPLE_RETURN_SCENES,
  TEMPLE_RETURN_STANDING_START,
  TEMPLE_RETURN_START,
} from './temple-return-route.mjs'

export async function runTempleReturn(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '017 requires the engine-owned formal 016 report')
  const game = engine === 'game'
  const { predecessor, original } = live
    ? {}
    : await (async () => {
        const previous = resolve(options.from)
        const reportBytes = await readFile(previous)
        const prior = JSON.parse(reportBytes)
        assert.deepEqual(
          [
            prior.status,
            prior.profile,
            prior.case,
            prior.route.status,
            prior.checks.terminalRestore,
            prior.persistence.freshContext,
          ],
          ['passed', 'verify', 'story', 'passed', 'passed', true],
        )
        const predecessor = {
          report: previous,
          reportSha256: sha256(reportBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [source, save],
        } = await readCheckpointInput(predecessor, engine, '016')
        assert.equal(source.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), save.sha256)
        const { value: predecessorTrace } = await readLongEvidenceArtifact(
          dirname(previous),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, predecessorTrace, payload)
        return { predecessor, original }
      })()
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)

  function readGamePage() {
    const gs = window.__tpgs
    const box = gs.dialogBox
    if (!box || !['waiting-page-key', 'waiting-end-key'].includes(box.phase)) return null
    const lines = [...box.shownLines, box.currentLineText].filter(Boolean)
    return {
      key: JSON.stringify([gs.eventCursor?.ip, box.style, box.titleText, lines]),
      text: lines.join('\n'),
      caller: gs.eventCursor?.ip,
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-017-temple-return${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/temple-return-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        `${islandEntranceObserverScript(TEMPLE_RETURN_SCENES, { compactReforgeScenes: ['s006', 's004', 's003'] })};${palacePresentationObserver(engine, TEMPLE_RETURN_SCENES, !game)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'data/extracted/events/all.json',
        'data/extracted/data/level-up-exp.json',
        'projects/pal/content/enemy-teams.json',
        'projects/pal/content/enemies.json',
        'projects/pal/content/battle-fields.json',
        ...TEMPLE_RETURN_MAPS.flatMap((id) => [
          `data/extracted/data/tilemap/${id}.json`,
          `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
        ]),
        ...TEMPLE_RETURN_SCENES.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        'projects/pal/content/ambiences.json',
        'projects/pal/content/locale.json',
        'projects/pal/content/sprites.json',
        'projects/pal/content/shared-scripts.json',
        ...(game
          ? PALACE_RENDER_SOURCES
          : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          fragment: '017',
          engine,
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
          encounters: [],
          standingInputs: {},
          httpDiagnostics: [],
          consoleDiagnostics: [],
        })
        let page = live?.page,
          terminal,
          phase = '016-restore',
          scene = TEMPLE_RETURN_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const press = (key, reason, inputPhase = phase) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase: inputPhase, key, reason, scene }),
            record: (action) => report.actions.push(action),
          })
        const restore = async (bytes, point) => {
          scene = point.scene
          page = await newPage(phase)
          const context = phase
          page.on('response', (response) => {
            if (response.status() >= 400)
              report.httpDiagnostics.push({
                context,
                phase,
                status: response.status(),
                url: response.url(),
                resourceType: response.request().resourceType(),
              })
          })
          page.on('console', (message) => {
            const type = message.type()
            if (type === 'warning' || type === 'error')
              report.consoleDiagnostics.push({
                context,
                phase,
                type,
                text: message.text(),
                location: message.location(),
              })
          })
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const s = await until(snapshot, (s) => ready(s) && at(s, point), phase, 30000)
          assert.equal(s.facing, point.facing, phase)
          await waitForOpeningFrame(page, until)
          return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
        }
        const walk = async (leg, context = 'story', beforeFirstInput) => {
          phase = leg.id
          scene = leg.scene
          const receipt = await executeFixedRoute({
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
            health,
            beforeFirstInput,
            evidence: () => page.evaluate(() => window.__readErrandRouteEvidence()),
            finished: (s) =>
              at(s, leg.completion) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? s.dialog : s.runtime.dialogue)
                : ready(s)),
          })
          scene = leg.completion.scene
          console.log(`[017/${engine}] ${context}/${leg.id} → ${scene} ${leg.completion.position}`)
          return receipt
        }
        const readPage = async () => {
          if (game) return page.evaluate(readGamePage)
          const s = await snapshot(),
            cue = s.runtime?.dialogue
          if (cue?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify(cue),
            text: s.runtime.dialogueSlots.find((row) => row.active)?.visibleText,
            textIds: cue.pageTextIds,
          }
        }
        const fullyDrawn = async (lastKey, id) =>
          until(
            async () => {
              const result = await readPage()
              return result?.text && result.key !== lastKey && result
            },
            Boolean,
            `${id} fully drawn page`,
          )
        const confirm = async (id, count, point, deferLast = false) => {
          phase = id
          let priorKey
          for (let i = 0; i < count; i++) {
            const next = await fullyDrawn(priorKey, id)
            report.pages.push({
              ...next,
              id,
              scene,
              atMs: await page.evaluate(() => performance.now()),
            })
            if (capture.enabled)
              assert(
                await capture.readable(next.text, next.key, async () => (await readPage())?.key),
              )
            const advance = () => press('Enter', 'confirm the fully drawn return dialogue', id)
            if (deferLast && i === count - 1) return advance
            await advance()
            priorKey = next.key
          }
          await until(
            snapshot,
            (s) => ready(s) && at(s, point),
            `${id} ends at the same world position`,
          )
        }
        const arrival = async () => {
          const result = await fullyDrawn(undefined, 'inn-arrival')
          assert(
            result.text.includes('你昨晚又跑到哪玩了'),
            `unexpected first page at the inn: ${result.text}`,
          )
          return {
            ...result,
            id: 'inn-arrival',
            scene: TEMPLE_RETURN_END.scene,
            atMs: await page.evaluate(() => performance.now()),
          }
        }
        try {
          if (live) {
            const start = await until(
              snapshot,
              (s) => ready(s) && at(s, TEMPLE_RETURN_START),
              'live temple departure',
            )
            assert.equal(start.facing, TEMPLE_RETURN_START.facing)
          } else {
            report.checks.predecessorRestore = await restore(original, TEMPLE_RETURN_START)
          }
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'temple departure drawn',
          )
          await capture.arm(page, {
            event: 'temple-return-start',
            scene,
            grid: TEMPLE_RETURN_START.position,
          })
          const startAtMs = await page.evaluate(() => performance.now())
          let confirmEnvoyLastLine
          for (const leg of TEMPLE_RETURN_ROUTE) {
            const standingPhase = TEMPLE_RETURN_STANDING_START[leg.id]
            // Arm the exit before the final confirmation so Right is held on the first free beat.
            if (standingPhase !== undefined) {
              report.standingInputs[leg.id] = await recordStandingPartyInput(
                page,
                engine,
                standingPhase,
                leg.holds[0][0],
                (before) => walk(leg, 'story', before),
              )
            } else {
              await walk(
                leg,
                'story',
                leg.id === 'leave-temple-grounds' ? confirmEnvoyLastLine : undefined,
              )
            }
            if (leg.id === 'leave-temple') await confirm('dawn', 1, leg.completion)
            if (leg.id === 'meet-white-miao-envoys')
              confirmEnvoyLastLine = await confirm('envoys', 6, leg.completion, true)
            if (leg.id === 'leave-temple-grounds') {
              phase = 'hillside-encounter'
              report.encounters.push(
                await settleHillsideEncounter({
                  page,
                  game,
                  until,
                  press,
                  returned: () =>
                    until(
                      snapshot,
                      (s) => ready(s) && at(s, leg.completion),
                      'hillside returned control at the original entrance',
                    ),
                }),
              )
            }
            if (leg.id === 'reach-inn-door') {
              phase = 'terminal-save'
              if (live) report.doorStanding = await page.evaluate(sealInnDoor, game)
              else await waitForStandingPartyGait(page, engine, 0)
              const state = await snapshot()
              assert(ready(state) && at(state, TEMPLE_RETURN_CHECKPOINT))
              assert.equal(state.facing, TEMPLE_RETURN_CHECKPOINT.facing)
              if (live) {
                const rendered = await presentation()
                assert.equal(rendered.overflow, false)
                assert.deepEqual(rendered.errors, [])
                assert(rendered.frames.length && rendered.worlds.length)
                report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }
                report.presentation = await writeEvidenceArtifact(
                  out,
                  '017-presentation.json',
                  rendered,
                )
                await recordLiveStory({ report, out, point: TEMPLE_RETURN_CHECKPOINT, archive })
                return
              }
              const { bytes } = await saveTemple({
                page,
                engine,
                press: (key) =>
                  press(key, 'save the last controllable step before entering the inn'),
                until,
                archive,
              })
              terminal = bytes
              await writeFile(resolve(out, '017.end.save.json'), bytes, { flag: 'wx' })
              report.checkpoint = {
                path: '017.end.save.json',
                sha256: sha256(bytes),
                byteLength: bytes.length,
              }
              report.checkpointWorld = { ...TEMPLE_RETURN_CHECKPOINT, controlReturned: true }
              report.checks.terminalSave = 'passed'
            }
          }
          const finalPage = await arrival()
          report.pages.push(finalPage)
          if (capture.enabled)
            assert(
              await capture.readable(
                finalPage.text,
                finalPage.key,
                async () => (await readPage())?.key,
              ),
            )
          const end = await snapshot()
          report.endWorld = {
            scene: TEMPLE_RETURN_END.scene,
            position: end.position,
            facing: end.facing,
            controlReturned: false,
          }
          await page.screenshot({ path: resolve(out, '017-stop.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, {
            event: 'inn-arrival-dialogue',
            scene: TEMPLE_RETURN_END.scene,
            grid: TEMPLE_RETURN_END.position,
          })
          const rendered = await presentation()
          assert(rendered.worlds.length && rendered.frames.length)
          assert.deepEqual(rendered.errors, [])
          assert.equal(rendered.overflow, false)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }
          report.presentation = await writeEvidenceArtifact(out, '017-presentation.json', rendered)
          report.contextTraces = [
            await writeLongEvidenceArtifact(out, '017-trace.json', await archive()),
          ]
          await page.close()
          phase = 'terminal-restore'
          const proof = await restore(terminal, TEMPLE_RETURN_CHECKPOINT)
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'restored inn approach drawn',
          )
          await walk(TEMPLE_RETURN_FRESH, 'terminal-restore')
          const repeated = await arrival()
          assert.deepEqual(
            returnPageContents(engine, repeated),
            returnPageContents(engine, finalPage),
          )
          await page.screenshot({ path: resolve(out, '017-restored-inn.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          const freshRender = await presentation()
          assert.deepEqual(freshRender.errors, [])
          assert.equal(freshRender.overflow, false)
          report.freshPresentation = await writeEvidenceArtifact(
            out,
            '017-fresh-presentation.json',
            freshRender,
          )
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '017-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true, arrivalPage: repeated }
          report.route.status = 'passed'
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const trace = await archive().catch(() => null)
            if (trace)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '017-rejected-trace.json',
                trace,
              )
            const evidence = await presentation().catch(() => null)
            if (evidence?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '017-rejected-presentation.json',
                evidence,
              )
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runTempleReturn()
