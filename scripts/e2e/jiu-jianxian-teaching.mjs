import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { readCaptureWorld } from './capture-local.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { installTeachingFilm } from './jiu-jianxian-film.mjs'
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

export async function runJiuJianxianTeaching(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || options.from, '016 requires an engine-owned formal 015 story report')
  const game = engine === 'game'
  const scene = 's011'
  const startGrid = [46, 3]
  const stopGrid = [46, 4]
  const pageCount = 13
  const { predecessor, original, payload } = live
    ? { payload: await readCaptureWorld(live.page, engine) }
    : await (async () => {
        const path = resolve(options.from)
        const reportBytes = await readFile(path)
        const prior = JSON.parse(reportBytes)
        assert.deepEqual(
          [
            prior.profile,
            prior.case,
            prior.route?.status,
            prior.checks?.terminalRestore,
            prior.persistence?.freshContext,
          ],
          ['verify', 'story', 'passed', 'passed', true],
        )
        const predecessor = {
          report: path,
          reportSha256: sha256(reportBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '015')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), save.sha256)
        const { value: fresh } = await readLongEvidenceArtifact(
          dirname(path),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, fresh, payload)
        return { predecessor, original, payload }
      })()
  const ready = (s) => kitchenReady(s, engine) && (game || !s.runtime.dialogueSlots?.length)
  const at = (s, grid) =>
    continuousScene(s, engine) === scene && equal(continuousGrid(s.position, engine), grid)
  const triggerLeg = {
    id: 'trigger-teaching',
    scene,
    start: startGrid,
    holds: [['ArrowUp', 1]],
    completion: { scene, position: [46, 2], mode: 'dialogue' },
  }
  const returnLeg = {
    id: 'verify-restored-control',
    scene,
    start: stopGrid,
    holds: [['ArrowDown', 1]],
    completion: { scene, position: [46, 5], mode: 'ready' },
  }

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

  function checkProgress(save, taught) {
    const { gs, world } = save
    const roles = gs?.PlayerRolesRuntime
    const leader = world?.party.find(({ id }) => id === 'li-xiaoyao')
    const skills = game ? roles.rgwMagic.map((row) => row[0]) : world.learnedSkills['li-xiaoyao']
    assert.equal(
      skills.filter((id) => String(id) === '345').length,
      taught ? 1 : 0,
      '御剑术 skill count',
    )
    if (taught) {
      assert.equal(game ? roles.rgwHP[0] : leader.hp, game ? roles.rgwMaxHP[0] : leader.maxHP)
      assert.equal(game ? roles.rgwMP[0] : leader.mp, game ? roles.rgwMaxMP[0] : leader.maxMP)
    }
  }

  checkProgress(payload, false)

  await runStoryJourney(
    {
      name: `${engine}-016-jiu-jianxian-teaching${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
      traceConfig: `scripts/e2e/jiu-jianxian-teaching-${engine}.config.mts`,
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      initScripts: [
        installCommittedRoutePlayback,
        installTeachingFilm,
        `${islandEntranceObserverScript([scene])};${palacePresentationObserver(engine, [scene], !game)}`,
      ],
      sources: [
        ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
        'data/extracted/events/all.json',
        'data/extracted/data/scene/11.json',
        'data/extracted/data/tilemap/19.json',
        'projects/pal/content/scenes/s011.json',
        'projects/pal/content/scenes/s007.json',
        'projects/pal/content/maps/map-019.json',
        'projects/pal/content/ambiences.json',
        'projects/pal/content/sprites.json',
        'projects/pal/content/locale.json',
        'projects/pal/assets/index.json',
        ...(game
          ? [...PALACE_RENDER_SOURCES, 'packages/game/src/shell/rng-player.ts']
          : ['packages/reforge/src/frame-animation-player.ts', 'projects/pal/manifest.json']),
      ],
      journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
        Object.assign(report, {
          engine,
          fragment: '016',
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', inputs: [], legs: [] },
          checks: {},
          pages: [],
        })
        let page = live?.page
        let phase = '015-restore'
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const presentation = () => page.evaluate(() => window.__palacePresentation.read())
        const readFilm = () => page.evaluate(() => window.__teachingFilm.read())
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: canonicalInput({ phase, key, reason, scene }),
            record: (action) => report.actions.push(action),
          })
        const restore = async (bytes, grid, facing) => {
          page = await newPage(phase)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await until(snapshot, (s) => ready(s) && at(s, grid), phase, 30_000)
          assert.equal(state.facing, facing, phase)
          await waitForOpeningFrame(page, until)
          return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
        }
        const walk = (leg) =>
          executeFixedRoute({
            page,
            engine,
            plan: fixedRoutePlan(engine, leg),
            scene,
            id: leg.id,
            phase,
            report,
            snapshot,
            ready,
            health,
            evidence: () => page.evaluate(() => window.__readErrandRouteEvidence()),
            finished: (s) =>
              at(s, leg.completion.position) &&
              (leg.completion.mode === 'dialogue'
                ? Boolean(game ? s.dialog : s.runtime.dialogue)
                : ready(s)),
          })
        const readPage = async (state) => {
          if (game) return page.evaluate(readGamePage)
          const active = state.runtime?.dialogue
          if (active?.phase !== 'waiting-input') return null
          return {
            key: JSON.stringify(active),
            text: state.runtime.dialogueSlots.find(({ active: selected }) => selected)?.visibleText,
            textIds: active.pageTextIds,
          }
        }
        const npc = () =>
          page.evaluate((originalGame) => {
            if (originalGame) {
              const actor = window.__tpgs.npcs.find(({ id }) => id === 195)
              return actor && { hidden: actor.sState <= 0 || actor.vanishTime > 0 }
            }
            const actor = window.__rfScene.entities.find(({ id }) => id === 'e195')
            return actor && { hidden: Boolean(actor.hidden) }
          }, game)
        try {
          if (live) {
            const start = await until(
              snapshot,
              (s) => ready(s) && at(s, startGrid),
              'live temple start',
            )
            assert.equal(start.facing, 'up')
          } else {
            report.checks.predecessorRestore = await restore(original, startGrid, 'up')
          }
          assert.deepEqual(await npc(), { hidden: false })
          await page.evaluate(() => window.__palacePresentation.arm())
          await until(
            () => page.evaluate(() => window.__palacePresentation.hasPaintedWorld()),
            Boolean,
            'temple start drawn',
          )
          await capture.arm(page, { event: 'teaching-approach', scene, grid: startGrid })
          const startAtMs = await page.evaluate(() => performance.now())
          phase = triggerLeg.id
          await walk(triggerLeg)
          phase = 'teaching-pages'
          let lastKey
          while (true) {
            const step = await until(
              async () => {
                const state = await snapshot()
                if (ready(state) && at(state, stopGrid)) return { end: state }
                const dialogue = await readPage(state)
                return dialogue?.key !== lastKey && dialogue
              },
              Boolean,
              'a fully drawn teaching page or returned control',
              80_000,
            )
            if (step.end) {
              report.endWorld = {
                scene,
                position: step.end.position,
                facing: step.end.facing,
                controlReturned: true,
              }
              assert.equal(step.end.facing, 'down')
              break
            }
            assert(report.pages.length < pageCount && step.text, 'unexpected teaching dialogue')
            report.pages.push({ ...step, atMs: await page.evaluate(() => performance.now()) })
            console.log(
              `[016/${engine}] page ${report.pages.length} ${step.caller ?? step.textIds?.join(',') ?? ''}`,
            )
            if (capture.enabled)
              assert(
                await capture.readable(
                  step.text,
                  step.key,
                  async () => (await readPage(await snapshot()))?.key,
                ),
              )
            lastKey = step.key
            await press('Enter', 'confirm the fully drawn teaching page')
          }
          assert.equal(report.pages.length, pageCount)
          assert.deepEqual(await npc(), { hidden: true })
          await waitForOpeningFrame(page, until)
          await page.screenshot({ path: resolve(out, '016-stop.png') })
          await page.evaluate(() => window.__palacePresentation.seal())
          await capture.finish(page, { event: 'teaching-control-returned', scene, grid: stopGrid })
          const rendered = await presentation()
          assert(rendered.frames.length && rendered.worlds.length)
          assert.deepEqual(rendered.errors, [])
          assert.equal(rendered.overflow, false)
          assert(!options.capture || rendered.media.length)
          report.storyBounds = { startAtMs, endAtMs: rendered.frames.at(-1).atMs }
          report.presentation = await writeEvidenceArtifact(out, '016-presentation.json', rendered)
          report.film = await writeEvidenceArtifact(out, '016-film.json', await readFilm())
          if (live) {
            checkProgress(await readCaptureWorld(page, engine), true)
            await recordLiveStory({
              report,
              out,
              point: { scene, position: stopGrid, facing: 'down' },
              archive,
            })
            return
          }
          phase = 'terminal-save'
          const { bytes, trace } = await saveTemple({
            page,
            engine,
            press: (key) => press(key, 'save the teaching terminal state'),
            until,
            archive,
          })
          checkProgress(JSON.parse(bytes), true)
          report.contextTraces = [await writeLongEvidenceArtifact(out, '016-trace.json', trace)]
          await writeFile(resolve(out, '016.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '016.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checks.terminalSave = 'passed'
          await page.close()
          phase = 'terminal-restore'
          const proof = await restore(bytes, stopGrid, 'down')
          assert.deepEqual(await npc(), { hidden: true })
          await walk(returnLeg)
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '016-fresh-trace.json', await archive()),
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
                '016-rejected-trace.json',
                trace,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '016-rejected-presentation.json',
                rendered,
              )
            if (!report.film)
              report.film = await writeEvidenceArtifact(
                out,
                '016-film.json',
                await readFilm().catch(() => null),
              )
          }
          throw error
        }
      },
    },
    live,
  )
}

if (directStoryCommand(import.meta.url)) await runJiuJianxianTeaching()
