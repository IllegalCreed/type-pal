import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { bossObserver } from './boss-entrances/observe.mjs'
import { sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { readCheckpointInput, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { innAmbushPageKey, playInnAmbush } from './inn-ambush-battle.mjs'
import { installInnAmbushBattleDraws } from './inn-ambush-battle-draws.mjs'
import {
  INN_AMBUSH_CONTACT,
  INN_AMBUSH_END,
  INN_AMBUSH_FRESH,
  INN_AMBUSH_ROUTES,
  INN_AMBUSH_SCENES,
  INN_AMBUSH_START,
} from './inn-ambush-route.mjs'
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
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from './palace-overnight-presentation.mjs'
import { directStoryCommand, runStoryJourney } from './story-journey.mjs'

export async function runInnAmbush(args = process.argv.slice(2), live) {
  const { values } = parseArgs({
    args,
    options: { engine: { type: 'string' }, from: { type: 'string' }, capture: { type: 'boolean' } },
  })
  const { engine, from } = values
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(live || from, '022 requires the same-engine formal 021 report')
  const game = engine === 'game'
  const { predecessor, original } = live
    ? {}
    : await (async () => {
        const previous = resolve(from)
        const priorBytes = await readFile(previous)
        const prior = JSON.parse(priorBytes)
        assert.deepEqual(
          [
            prior.status,
            prior.profile,
            prior.route.status,
            prior.case,
            prior.checks.terminalRestore,
          ],
          ['passed', 'verify', 'passed', 'story', 'passed'],
        )
        assert.deepEqual(prior.checkpointWorld, { ...INN_AMBUSH_START, controlReturned: true })
        const predecessor = {
          report: previous,
          reportSha256: sha256(priorBytes),
          sha256: prior.checkpoint.sha256,
        }
        const {
          payload,
          artifacts: [priorReport, save],
        } = await readCheckpointInput(predecessor, engine, '021')
        assert.equal(priorReport.sha256, predecessor.reportSha256)
        const original = await readFile(save.path)
        assert.equal(sha256(original), save.sha256)
        const { value: priorFresh } = await readLongEvidenceArtifact(
          dirname(previous),
          prior.contextTraces[1],
        )
        verifyTempleRestore(engine, priorFresh, payload)
        return { predecessor, original, payload }
      })()

  const scenes = INN_AMBUSH_SCENES
  const ready = (state) =>
    kitchenReady(state, engine) && (game || state.runtime.dialogueSlots?.length === 0)
  const at = (state, point) =>
    continuousScene(state, engine) === point.scene &&
    equal(continuousGrid(state.position, engine), point.position)

  const battleObservation = bossObserver({
    engine,
    scene: 's003',
    gameScene: 4,
    owner: 'e59',
    seed: 4,
    watched: ['e56', 'e57', 'e58', 'e60', 'e61', 'e62', 'e68'],
    visitScenes: ['s004', 's001'],
  })
  const fixtureRouteTap = 'globalThis.__routeObserve(source, {'
  assert.equal(battleObservation.split(fixtureRouteTap).length, 2)

  await runStoryJourney(
    {
      name: `${engine}-022-inn-ambush${values.capture ? '-capture' : ''}`,
      packageName: `@type-pal/${engine}`,
      environment: {
        Q2_DEFEAT_ENGINE: engine,
        Q2_BOSS_FOREGROUND: '0',
        ...(game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' }),
      },
      traceConfig: 'scripts/e2e/inn-ambush.config.mts',
      arguments: values.capture ? ['--headless', '--capture'] : ['--headless'],
      journeyTimeoutMs: 300_000,
      initScripts: [
        installCommittedRoutePlayback,
        [
          // The continuous world recorder supplies the sole visit identity to the movement waiter.
          battleObservation.replace(
            fixtureRouteTap,
            'globalThis.__innAmbushFixtureRoute?.(source, {',
          ),
          `(${installInnAmbushBattleDraws})(${JSON.stringify(engine)})`,
          islandEntranceObserverScript(scenes, { compactReforgeScenes: game ? [] : scenes }),
          palacePresentationObserver(engine, scenes, !game),
        ].join(';'),
      ],
      sources: [
        'data/extracted/events/all.json',
        'data/extracted/lookup/strings.json',
        'data/extracted/lookup/words.json',
        'data/extracted/data/event-objects.json',
        ...scenes.flatMap((id) => [
          `data/extracted/data/scene/${Number(id.slice(1))}.json`,
          `projects/pal/content/scenes/${id}.json`,
        ]),
        ...[1, 10, 12].flatMap((map) => [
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
      ],
      async journey({ newPage, baseURL, report, out, health, until, capture }) {
        Object.assign(report, {
          engine,
          fragment: '022',
          kind: report.profile,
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
        let scene = INN_AMBUSH_START.scene
        const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
        const archive = () => readLongEvidenceArchive(page)
        const evidence = (order) => page.evaluate((n) => window.__readErrandRouteInterval(n), order)
        const presentation = () =>
          page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
        const battleTrace = () => page.evaluate(() => window.__defeat.trace())
        const clock = () => page.evaluate(() => performance.now())
        const press = (key, reason) =>
          pressRecordedKey({
            keyboard: page.keyboard,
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
          page = await newPage(label)
          await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
          await control(point)
          await waitForOpeningFrame(page, until)
          const proof = verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
          await page.evaluate(() => window.__palacePresentation.arm())
          await painted()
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
            ready,
            evidence,
            health,
            finished: (state) => ready(state) && at(state, leg.completion),
          })
          scene = leg.completion.scene
        }
        const engage = async () => {
          phase = INN_AMBUSH_CONTACT.id
          const plan = fixedRoutePlan(engine, INN_AMBUSH_CONTACT)
          const startOrder = (await evidence()).throughOrder
          const record = (input) => {
            const action = {
              ...input,
              phase,
              scene,
              routeId: plan.id,
              context: 'story',
              scope: 'story',
            }
            report.route.inputs.push(action)
            report.actions.push(action)
          }
          await page.evaluate((steps) => window.__routeArm({ kind: 'moves', steps }), plan.steps)
          try {
            await withRecordedKey({
              keyboard: page.keyboard,
              key: 'ArrowUp',
              onInput: record,
              body: async () => {
                const result = await page.evaluate(() => window.__routeWait())
                assert(!result.error, result.error)
              },
            })
            const result = await page.evaluate(() => window.__routeFinalize())
            assert(!result.error, result.error)
          } finally {
            await page.evaluate(() => window.__routeCancel())
          }
          const launch = await until(
            async () => (await battleTrace()).events.find(({ kind }) => kind === 'prepared'),
            Boolean,
            'the actual inn battle is prepared',
          )
          const events = (await battleTrace()).events
          const contacts = events.filter(({ kind }) => kind === 'trigger')
          assert.deepEqual(
            contacts.map(({ owner, position }) => [owner, position]),
            [['e59', [137, 68, 0]]],
          )
          const field = game ? launch.field : events.find(({ kind }) => kind === 'field')?.fieldId
          const music = game ? launch.music : Number(launch.music?.split('.').at(-1))
          const slots = game
            ? launch.slots.map(({ id }) => id)
            : await until(
                () => page.evaluate(() => window.__rfBattle?.enemySlotDefs().map(({ id }) => id)),
                Boolean,
                'the actual enemy slots after native initialization',
              )
          if (!game) assert.equal(launch.team, 'team-19')
          assert.deepEqual([launch.boss, launch.auto, field, music], [true, false, 24, 38])
          assert.deepEqual(slots, ['enemy-495', 'enemy-485', 'enemy-495'])
          report.contact = {
            inputPlan: plan,
            startOrder,
            endOrder: (await evidence(startOrder)).throughOrder,
            launch,
            contacts,
            field,
            music,
            slots,
          }
        }
        const aftermath = async () => {
          let key
          const deadline = Date.now() + 100_000
          for (;;) {
            health()
            const state = await snapshot()
            scene = continuousScene(state, engine)
            assert(
              Date.now() < deadline,
              `post-battle story never reached the upstairs release: ${JSON.stringify(state)}`,
            )
            if (ready(state) && at(state, INN_AMBUSH_END)) {
              assert.equal(state.facing, INN_AMBUSH_END.facing)
              assert.match(report.pages.at(-1)?.text ?? '', /她真的是累坏了/u)
              return
            }
            const box = await page.evaluate(() => window.__defeat.read().state?.box)
            const shown = innAmbushPageKey(box)
            if (shown && shown !== key) {
              if (capture.enabled) {
                assert(
                  await capture.readable(box.text, shown, () =>
                    page.evaluate(() => window.__defeat.read().state?.box).then(innAmbushPageKey),
                  ),
                )
              }
              report.pages.push({ ...box, key: shown, scene, atMs: await clock() })
              await press(game ? 'Space' : 'Enter', 'confirm a fully presented post-battle page')
              key = shown
            }
            await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
          }
        }
        const preservePresentation = async (name) => {
          await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await presentation()
          assert(rendered.frames.length && rendered.worlds.length)
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          return writeEvidenceArtifact(out, name, rendered)
        }
        const marker = (point) =>
          page.evaluate(({ scene, position: [col, row], facing }) => {
            const { frames, worlds, dialogues } = window.__palacePresentation.read()
            const frame = frames.at(-1)
            const world = frame?.painted && worlds[frame.world]
            const party = world?.cast?.find(({ id }) => id === 'party')
            if (
              world?.scene === scene &&
              party?.position[0] === 16 * (col - row) &&
              party?.position[1] === 8 * (col + row) &&
              party.facing === facing &&
              !frame.effects.held &&
              !frame.effects.blackHold &&
              !frame.effects.battle &&
              !dialogues[frame.dialogue].length
            )
              return { frameId: frame.id, atMs: frame.atMs, position: party.position, facing }
            return null
          }, point)
        const standing = (point) =>
          until(() => marker(point), Boolean, `${phase} actual standing frame`)
        try {
          if (live) {
            await control(INN_AMBUSH_START)
            await page.evaluate(() => window.__palacePresentation.arm())
            await painted()
          } else {
            report.checks.predecessorRestore = await restore(
              original,
              INN_AMBUSH_START,
              '021-predecessor',
            )
          }
          await capture.arm(page, {
            event: 'inn-door-control',
            scene,
            grid: INN_AMBUSH_START.position,
          })
          report.markers.start = await standing(INN_AMBUSH_START)
          for (const leg of INN_AMBUSH_ROUTES) {
            await walk(leg)
            console.log(`[022/${engine}] ${leg.id} → ${scene} ${leg.completion.position}`)
          }
          await engage()
          phase = 'story-battle'
          report.outcome = await playInnAmbush({ page, engine, press, health, capture, report })
          console.log(
            `[022/${engine}] native victory, recorded ${report.battlePages.length} battle pages`,
          )
          phase = 'aftermath'
          await aftermath()
          report.markers.end = await standing(INN_AMBUSH_END)
          report.storyBounds = {
            startAtMs: report.markers.start.atMs,
            endAtMs: report.markers.end.atMs,
          }
          if (capture.enabled)
            await page.waitForFunction(
              (at) => performance.now() >= at + 450,
              report.storyBounds.endAtMs,
            )
          await page.screenshot({ path: resolve(out, '022-stop.png') })
          await capture.finish(page, {
            event: 'upstairs-control',
            scene,
            grid: INN_AMBUSH_END.position,
          })
          report.presentation = await preservePresentation('022-presentation.json')
          const rawBattle = await battleTrace()
          assert.equal(rawBattle.overflow, false)
          assert.deepEqual(rawBattle.errors, [])
          report.battleTrace = await writeEvidenceArtifact(out, '022-battle.json', rawBattle)
          if (live) {
            report.route.status = 'passed'
            report.endWorld = { ...INN_AMBUSH_END, controlReturned: true }
            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '022-live-trace.json', await archive()),
            ]
            return
          }
          phase = 'terminal-save'
          const { bytes, trace } = await saveTemple({ page, engine, press, until, archive })
          await writeFile(resolve(out, '022.end.save.json'), bytes, { flag: 'wx' })
          report.checkpoint = {
            path: '022.end.save.json',
            sha256: sha256(bytes),
            byteLength: bytes.length,
          }
          report.checkpointWorld = { ...INN_AMBUSH_END, controlReturned: true }
          report.checks.terminalSave = 'passed'
          report.contextTraces = [await writeLongEvidenceArtifact(out, '022-trace.json', trace)]
          await page.close()
          const proof = await restore(bytes, INN_AMBUSH_END, '022-fresh-context')
          report.markers.freshStart = await standing(INN_AMBUSH_END)
          await walk(INN_AMBUSH_FRESH, 'terminal-restore')
          report.markers.freshStep = await standing({
            ...INN_AMBUSH_FRESH.completion,
            facing: 'down',
          })
          await page.screenshot({ path: resolve(out, '022-restored.png') })
          report.freshPresentation = await preservePresentation('022-fresh-presentation.json')
          report.contextTraces.push(
            await writeLongEvidenceArtifact(out, '022-fresh-trace.json', await archive()),
          )
          report.checks.terminalRestore = 'passed'
          report.persistence = { ...proof, freshContext: true }
          report.route.status = 'passed'
          console.log(
            `[022/${engine}] upstairs release, ${report.pages.length} aftermath pages and native restored step`,
          )
        } catch (error) {
          report.failedPhase = phase
          if (page && !page.isClosed()) {
            report.rejectedWorld = await snapshot().catch(() => null)
            const raw = await battleTrace().catch(() => null)
            if (raw?.events.length && !report.battleTrace)
              report.rejectedBattle = await writeEvidenceArtifact(
                out,
                '022-rejected-battle.json',
                raw,
              )
            const causal = await archive().catch(() => null)
            if (causal && !report.contextTraces)
              report.rejectedTrace = await writeLongEvidenceArtifact(
                out,
                '022-rejected-trace.json',
                causal,
              )
            const rendered = await presentation().catch(() => null)
            if (rendered?.frames.length && !report.presentation)
              report.rejectedPresentation = await writeEvidenceArtifact(
                out,
                '022-rejected-presentation.json',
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

if (directStoryCommand(import.meta.url)) await runInnAmbush()
