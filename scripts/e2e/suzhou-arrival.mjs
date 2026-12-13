import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback, recordStandingPartyInput } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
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
import { inspectSuzhouLiveDealerLanding } from './suzhou-arrival-compare.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import {
  BAG,
  IRON_SWORD,
  SCROLL,
  SCROLL_SKILLS,
  SUZHOU_END,
  SUZHOU_ROUTE,
  SUZHOU_SCENES,
  SUZHOU_START,
  TRAVEL_GOODS,
} from './suzhou-arrival-route.mjs'

export function suzhouArrivalObservation(engine) {
  return [
    installCommittedRoutePlayback,
    installTravelDrawWitness,
    islandEntranceObserverScript(SUZHOU_SCENES, {
      compactReforgeScenes: engine === 'game' ? [] : SUZHOU_SCENES,
    }),
    palacePresentationObserver(engine, SUZHOU_SCENES, engine === 'reforge'),
  ]
}

export async function runSuzhouArrival(args = process.argv.slice(2), live) {
  const { values: options } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine, from } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || from, '024 requires the same-engine formal 023 report')
  const game = engine === 'game'
  const { predecessor, original } = live
    ? {}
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
        assert.deepEqual(prior.checkpointWorld, { ...SUZHOU_START, controlReturned: true })
        const predecessor = {
          report: priorPath,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '023')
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

  const scenes = SUZHOU_SCENES
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)

  function gamePage() {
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

  function reforgePage() {
    const page = window.__tpObserve.readRuntime().dialogueSlots?.find(({ active }) => active)
    if (page?.phase !== 'waiting-input') return null
    return {
      key: JSON.stringify([page.pageStartedAtMs, page.slot, page.pageTextIds]),
      text: page.visibleText,
      ids: page.pageTextIds,
      style: page.slot,
      portrait: page.portraitAsset ?? null,
      speaker: page.speaker ?? null,
    }
  }

  await runStoryJourney(
    {
      name: `${engine}-024-suzhou-arrival${options.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        SUZHOU_ARRIVAL_ENGINE: engine,
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/suzhou-arrival.config.mts',
      arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 320_000,
      initScripts: suzhouArrivalObservation(engine),
      sources: [
        'data/extracted/events/all.json',
        'data/extracted/data/event-objects.json',
        'data/extracted/lookup/strings.json',
        'data/extracted/lookup/words.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          ...(game ? [] : [`projects/pal/content/scenes/${id}.json`]),
        ]),
        ...[1, 2, 10, 12, 18].flatMap((id) => [
          `data/extracted/data/tilemap/${id}.json`,
          ...(game ? [] : [`projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`]),
        ]),
        ...(game
          ? PALACE_RENDER_SOURCES
          : [
              'projects/pal/manifest.json',
              'projects/pal/assets/index.json',
              ...['items', 'actors', 'ambiences', 'locale', 'sprites', 'shared-scripts'].map(
                (id) => `projects/pal/content/${id}.json`,
              ),
            ]),
      ],
      async journey({ newPage, baseURL, report, out, health, until, capture }) {
        Object.assign(report, {
          fragment: '024',
          engine,
          kind: report.profile,
          case: 'story',
          predecessor,
          route: { status: 'running', legs: [], inputs: [] },
          checks: {},
          markers: {},
          pages: [],
          gear: [],
          menuInputs: [],
        })
        let page = live?.page
        let phase = 'restore'
        let scene = SUZHOU_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const evidence = (order) =>
          page.evaluate((from) => window.__readErrandRouteInterval(from), order)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const clock = () => page.evaluate(() => performance.now())
        const readPage = () => page.evaluate(game ? gamePage : reforgePage)
        const kit = () => readTravelKit(page, engine)
        const menu = () => readTravelMenu(page, engine)
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
            action: { phase, scene, key, reason },
            record: (action) => report.actions.push(action),
          })

        async function mark(expectedMenu) {
          const after = await clock()
          return until(
            () =>
              page.evaluate((withMenu) => {
                const frame = window.__palacePresentation.read().frames.at(-1)
                const menu = withMenu && window.__readTravelDraw()
                return (
                  frame && {
                    frameId: frame.id,
                    atMs: frame.atMs,
                    painted: frame.painted,
                    ...(menu ? { menu } : {}),
                  }
                )
              }, Boolean(expectedMenu)),
            (frame) =>
              frame?.painted &&
              frame.atMs >= after &&
              (!expectedMenu ||
                (frame.menu &&
                  frame.menu.atMs >= after &&
                  frame.menu.atMs <= frame.atMs &&
                  Object.entries(expectedMenu).every(([key, value]) => frame.menu[key] === value))),
            `${phase} actual composite`,
            8000,
          )
        }

        async function restore(bytes, point, label) {
          phase = 'restore'
          scene = point.scene
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          const state = await until(snapshot, (s) => ready(s) && at(s, point), `${label} control`)
          assert.equal(state.facing, point.facing)
          await waitForOpeningFrame(page, until)
          const proof = verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
          await page.evaluate(() => window.__palacePresentation.arm())
          await mark()
          return proof
        }

        async function walk(leg, context = 'story') {
          phase = leg.id
          scene = leg.scene
          const plan = fixedRoutePlan(engine, leg)
          const run = (beforeFirstInput) =>
            executeFixedRoute({
              page,
              engine,
              plan,
              beforeFirstInput,
              scene,
              phase,
              id: leg.id,
              context,
              report,
              snapshot,
              evidence,
              ready,
              health,
              finished: (s) =>
                at(s, leg.completion) &&
                (leg.completion.mode === 'dialogue'
                  ? Boolean(game ? s.dialog : s.runtime.dialogue)
                  : ready(s)),
            })
          if (leg === SUZHOU_ROUTE.village)
            report.villageDepartureGait = await recordStandingPartyInput(
              page,
              engine,
              0,
              plan.steps[0].key,
              run,
            )
          else await run()
          scene = leg.completion.scene
          console.log(`[024/${engine}] ${phase} → ${scene} ${leg.completion.position}`)
        }

        async function advance(id, endpoint, { enters = true } = {}) {
          phase = id
          let previous
          let berthAt
          const first = report.pages.length
          const deadline = Date.now() + 85_000
          for (;;) {
            health()
            const state = await snapshot()
            scene = continuousScene(state, engine)
            if (report.pages.length > first && ready(state)) {
              const position = continuousGrid(state.position, engine)
              if (at(state, endpoint)) {
                if (endpoint.facing) assert.equal(state.facing, endpoint.facing)
                console.log(
                  `[024/${engine}] ${id}: ${report.pages.length - first} pages; ${scene} ${position}`,
                )
                return mark()
              }
              // Game scans the boarding trigger on the next world tick after the dealer returns.
              assert(
                id === 'sail-to-suzhou' && scene === 's005' && equal(position, [114, 36]),
                `${id} released control early at ${scene} ${position}`,
              )
              berthAt ??= await clock()
              assert(
                (await clock()) - berthAt < 1500,
                'boarding trigger did not resume without input',
              )
            }
            assert(Date.now() < deadline, `${id} did not complete at ${scene} ${state.position}`)
            const shown = await readPage()
            if (shown?.text && shown.key !== previous) {
              if (capture.enabled)
                assert(
                  await capture.readable(
                    shown.text,
                    shown.key,
                    async () => (await readPage())?.key,
                  ),
                )
              report.pages.push({ ...shown, phase: id, scene, atMs: await clock() })
              await press('Enter', 'confirm a fully presented page')
              previous = shown.key
            }
            if (!enters && previous && scene !== endpoint.scene)
              throw new Error(`${id} entered an unrelated scene ${scene}`)
            await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
          }
        }

        const select = (panel, item) =>
          selectTravelItem({
            page,
            engine,
            press,
            until,
            panel,
            item,
            record: (event) => report.menuInputs.push(event),
          })
        async function use(item, id) {
          phase = `select-${id}`
          const before = await kit()
          assert.equal(before.inventory[item], 1)
          const selected = await select('use', item)
          const selectedFrame = await mark({
            panel: 'use',
            phase: 'list',
            item,
            cursor: selected.cursor,
          })
          if (capture.enabled)
            await page.waitForFunction(
              (time) => performance.now() >= time + 350,
              selectedFrame.atMs,
            )
          const confirmedAtMs = await clock()
          await press('Enter', `use item ${item}`)
          await advance(id, SUZHOU_START, { enters: false })
          const after = await kit()
          assert.equal(after.inventory[item] ?? 0, 0, `item ${item} was not consumed`)
          report.gear.push({ id, item, selected, selectedFrame, confirmedAtMs, before, after })
          return { before, after }
        }

        async function equip() {
          phase = 'equip-iron-sword'
          const before = await kit()
          const selected = await select('equip', IRON_SWORD)
          const selectedFrame = await mark({
            panel: 'equip',
            phase: 'list',
            item: IRON_SWORD,
            cursor: selected.cursor,
          })
          await press('Enter', 'open iron sword wearer confirmation')
          const preview = await until(
            menu,
            (state) => state.phase === 'pick-role' && state.selected === IRON_SWORD,
            'native iron sword wearer preview',
          )
          assert.equal(preview.wearer, game ? 0 : 'li-xiaoyao')
          assert.equal((await kit()).weapon, before.weapon)
          const previewFrame = await mark({
            panel: 'equip',
            phase: 'pick-role',
            item: IRON_SWORD,
            wearer: preview.wearer,
            weapon: before.weapon,
          })
          if (capture.enabled)
            await page.waitForFunction((time) => performance.now() >= time + 650, previewFrame.atMs)
          const confirmedAtMs = await clock()
          await press('Enter', 'equip the iron sword on Li Xiaoyao')
          const after = await until(
            kit,
            (state) => state.weapon === IRON_SWORD,
            'native weapon swap',
          )
          assert.equal(after.inventory[IRON_SWORD] ?? 0, (before.inventory[IRON_SWORD] ?? 0) - 1)
          assert.equal(after.inventory[before.weapon], (before.inventory[before.weapon] ?? 0) + 1)
          const committedFrame = await mark({
            panel: 'equip',
            phase: 'pick-role',
            item: before.weapon,
            wearer: preview.wearer,
            weapon: IRON_SWORD,
          })
          if (capture.enabled)
            await page.waitForFunction(
              (time) => performance.now() >= time + 550,
              committedFrame.atMs,
            )
          for (let current = await menu(); current.active; current = await menu()) {
            await press('Escape', 'close the equipment panel')
            await until(menu, (next) => !equal(current, next), 'equipment panel dismissed')
          }
          await until(snapshot, ready, 'iron sword equipped and field control returned')
          report.gear.push({
            id: phase,
            item: IRON_SWORD,
            selected,
            preview,
            selectedFrame,
            previewFrame,
            committedFrame,
            confirmedAtMs,
            before,
            after,
          })
          console.log(`[024/${engine}] iron sword equipped, ${before.weapon} returned to inventory`)
        }

        async function readSealedPresentation() {
          await page.evaluate(() => window.__palacePresentation.seal())
          const data = await presentation()
          assert.equal(data.overflow, false)
          assert.deepEqual(data.errors, [])
          assert(data.frames.length && data.worlds.length)
          return data
        }

        try {
          if (live) {
            const state = await until(
              snapshot,
              (s) => ready(s) && at(s, SUZHOU_START),
              'live aunt room',
            )
            assert.equal(state.facing, SUZHOU_START.facing)
            await page.evaluate(() => window.__palacePresentation.arm())
            await mark()
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              SUZHOU_START,
              '023-predecessor',
            )
          }
          await capture.arm(page, {
            event: 'aunt-room-control',
            scene,
            grid: SUZHOU_START.position,
          })
          report.markers.start = await mark()
          const bag = await use(BAG, 'open-bag')
          assert.equal(bag.after.money - bag.before.money, 500)
          for (const [id, count] of Object.entries(TRAVEL_GOODS))
            assert.equal((bag.after.inventory[id] ?? 0) - (bag.before.inventory[id] ?? 0), count)
          const scroll = await use(SCROLL, 'learn-scroll')
          assert.deepEqual(
            scroll.after.skills.filter((id) => !scroll.before.skills.includes(id)),
            SCROLL_SKILLS.toSorted(),
          )
          await equip()
          await walk(SUZHOU_ROUTE.approachLinger)
          phase = 'talk-to-linger'
          await press('Enter', 'talk to Zhao Linger in the aunt room')
          report.markers.linger = await advance('linger-joins', { scene, position: [91, 0] })
          assert.deepEqual((await kit()).party, ['li-xiaoyao', 'zhao-linger'])
          await walk(SUZHOU_ROUTE.leaveRoom)
          await walk(SUZHOU_ROUTE.village)
          await advance('leave-with-linger', SUZHOU_ROUTE.village.completion)
          await walk(SUZHOU_ROUTE.market)
          await walk(SUZHOU_ROUTE.dealer)
          report.markers.end = await advance('sail-to-suzhou', SUZHOU_END)
          report.endKit = await kit()
          assert.deepEqual(report.endKit.party, ['li-xiaoyao', 'zhao-linger'])
          assert.equal(report.endKit.weapon, IRON_SWORD)
          report.storyBounds = {
            startAtMs: report.markers.start.atMs,
            endAtMs: report.markers.end.atMs,
          }
          await page.waitForFunction(
            (end) => performance.now() >= end + 450,
            report.markers.end.atMs,
          )
          report.markers.controlTail = await mark()
          await page.screenshot({ path: resolve(out, '024-stop.png') })
          await capture.finish(page, {
            event: 'suzhou-pier-control',
            scene,
            grid: SUZHOU_END.position,
          })
          const recorded = await readSealedPresentation()
          report.presentation = await writeEvidenceArtifact(out, '024-presentation.json', recorded)
          if (live) {
            const story = await archive()
            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '024-live-trace.json', story),
            ]
            // The paired controller runs inspectDealerGreeting with both original draws.
            // A local assertion here would cancel the other browser before it seals its trace.
            if (report.profile === 'continuous-diagnostic') {
              report.dealerLanding = inspectSuzhouLiveDealerLanding(report, recorded, story)
              assert.deepEqual(report.dealerLanding.findings, [], '024 diagnostic dealer landing')
            }
            report.route.status = 'passed'
            report.endWorld = { ...SUZHOU_END, controlReturned: true }
            return
          }
          phase = 'terminal-save'
          const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
          await writeFile(resolve(out, '024.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '024.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checkpointWorld = { ...SUZHOU_END, controlReturned: true }
          report.checks.terminalSave = 'passed'
          report.contextTraces = [await writeLongEvidenceArtifact(out, '024-trace.json', trace)]
          await page.close()
          const proof = await restore(bytes, SUZHOU_END, '024-fresh-context')
          assert.deepEqual(await kit(), report.endKit)
          report.markers.freshStart = await mark()
          await walk(SUZHOU_ROUTE.fresh, 'terminal-restore')
          report.markers.freshStep = await mark()
          await page.screenshot({ path: resolve(out, '024-restored.png') })
          report.freshPresentation = await writeEvidenceArtifact(
            out,
            '024-fresh-presentation.json',
            await readSealedPresentation(),
          )
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '024-fresh-trace.json', await archive()),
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
                '024-rejected-trace.json',
                causal,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '024-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runSuzhouArrival()
