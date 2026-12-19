import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal, parseArgs } from 'node:util'
import { checkBoatCheckpoint } from '../boat-checkpoint-contract.mjs'
import { assertBoatVillageDeparture, boatPatrolStart } from '../boat-contract.mjs'
import { sha256 } from '../browser-journey.mjs'
import { installCommittedRoutePlayback, recordFacingInput } from '../committed-route.mjs'
import { continuousGrid, continuousScene } from '../continuous-route.mjs'
import {
  assertErrandCaseReport,
  assertErrandRestored,
  readErrandPredecessor,
} from '../errand-contract.mjs'
import { readErrandGame, readErrandReforge } from '../errand-observer.mjs'
import {
  encodeEvidenceArtifact,
  readCheckpointInput,
  writeEvidenceArtifact,
} from '../evidence-artifact.mjs'
import { createEvidenceRecorder } from '../evidence-recorder.mjs'
import { executeFixedRoute, fixedRoutePlan } from '../fixed-route-plan.mjs'
import { pressRecordedKey } from '../input-ledger.mjs'
import { islandEntranceObserverScript } from '../island-entrance-trace.mjs'
import { kitchenReady } from '../kitchen-contract.mjs'
import {
  readLongEvidenceArchive,
  readLongEvidenceArtifact,
  writeLongEvidenceArtifact,
} from '../long-evidence.mjs'
import {
  restoreTempleSave,
  saveTemple,
  verifyTempleRestore,
} from '../mountain-temple-checkpoint.mjs'
import { waitForOpeningFrame } from '../opening-frame.mjs'
import {
  PALACE_RENDER_SOURCES,
  palacePresentationObserver,
} from '../palace-overnight-presentation.mjs'
import { storyInputPlan } from '../story-input-plans.mjs'
import { directStoryCommand, runStoryJourney } from '../story-journey.mjs'
import { readTravelKit } from '../suzhou-arrival-menu.mjs'
import { observeSideStoryUi } from './choices.mjs'
import { verifyFenceHold } from './fence-collision.mjs'
import { createPharmacyObservation } from './pharmacy.mjs'
import { sideStories } from './routes.mjs'

const compactText = (text) => text.replace(/\s/gu, '')

function recordVillagePatrol(createRecorder) {
  return (options) => {
    const recorder = createRecorder({
      ...options,
      // A readable capture can legitimately wait for another complete patrol.
      budgets: { ...options.budgets, events: 160 * 1024 * 1024, causes: 148 * 1024 * 1024 },
    })
    return {
      ...recorder,
      append(list, value, limit) {
        return recorder.append(list, value, limit === 200_000 ? 280_000 : limit)
      },
    }
  }
}

function storyObserver(spec, game, recordVideo) {
  const observer = islandEntranceObserverScript(spec.scenes, {
    compactReforgeScenes: game ? [] : spec.scenes,
    ...(spec.suzhou || spec.city ? { recordSpace: game, recordDispatchClock: true } : {}),
  })
  if (game || !recordVideo || !(spec.patrolMap || spec.suzhou || spec.city)) return observer
  const factory = createEvidenceRecorder.toString()
  assert.equal(observer.split(factory).length, 2, 'missing village capture recorder factory')
  return observer.replace(factory, () => `(${recordVillagePatrol})(${factory})`)
}

async function loadPredecessor(engine, fragment, path) {
  const report = resolve(path)
  const raw = await readFile(report)
  const prior = JSON.parse(raw)
  assert.equal(prior.profile, 'verify', 'use the same engine’s formal predecessor')
  const predecessor = { report, reportSha256: sha256(raw), sha256: prior.checkpoint?.sha256 }
  const {
    payload,
    artifacts: [priorReport, checkpoint],
  } = await readCheckpointInput(predecessor, engine, fragment)
  assert.equal(priorReport.sha256, predecessor.reportSha256)
  const bytes = await readFile(checkpoint.path)
  assert.equal(sha256(bytes), predecessor.sha256)
  if (fragment === '004') await readErrandPredecessor(report, engine)
  else if (fragment === '006') await checkBoatCheckpoint(report, prior)
  else if (fragment === '005') {
    assertErrandCaseReport(prior)
    assert.equal(prior.case, 'saves')
    const { value: restored, binding } = await readLongEvidenceArtifact(
      dirname(report),
      prior.contextTraces[1],
    )
    assert.equal(binding.status, 'verified')
    assertErrandRestored(restored, payload, engine)
  } else {
    assert.equal(prior.route.status, 'passed')
    assert.equal(prior.checks.terminalSave, 'passed')
    assert.equal(prior.checks.terminalRestore, 'passed')
    assert.equal(prior.persistence.freshContext, true)
    const { value: restored, binding } = await readLongEvidenceArtifact(
      dirname(report),
      prior.contextTraces[1],
    )
    assert.equal(binding.status, 'verified')
    verifyTempleRestore(engine, restored, payload)
  }
  return { predecessor, bytes }
}

function gamePage() {
  const state = window.__tpgs
  const box = state.dialogBox
  if (
    !box ||
    (box.style !== 'narration' && !['waiting-page-key', 'waiting-end-key'].includes(box.phase))
  )
    return null
  return {
    timed: box.style === 'narration',
    owner: state.eventCursor?.triggerOwnerId,
    key: JSON.stringify([
      state.eventCursor?.ip,
      box.titleText,
      box.shownLines,
      box.currentLineText,
    ]),
    text: [...box.shownLines, box.currentLineText].filter(Boolean).join('\n'),
  }
}

export async function runSideStory(args = process.argv.slice(2)) {
  const { values: options } = parseArgs({
    args,
    options: {
      fragment: { type: 'string' },
      engine: { type: 'string' },
      from: { type: 'string' },
      capture: { type: 'boolean' },
    },
  })
  const { engine, fragment } = options
  assert(engine === 'game' || engine === 'reforge', 'choose --engine game or reforge')
  assert(Object.hasOwn(sideStories, fragment), 'choose a registered --fragment')
  assert(options.from, 'supply a formal --from report')
  const spec = sideStories[fragment]
  const game = engine === 'game'
  const { predecessor, bytes: input } = await loadPredecessor(engine, spec.preceding, options.from)
  await runStoryJourney({
    name: `${engine}-${fragment}${options.capture ? '-capture' : ''}`,
    packageName: `@type-pal/${engine}`,
    environment: game ? { E2E: '1' } : { VITE_PROJECT_ID: 'pal' },
    arguments: options.capture ? ['--headless', '--capture'] : ['--headless'],
    viewport: { width: 1360, height: 900 },
    traceConfig: `scripts/e2e/side-stories/${engine}.config.mts`,
    initScripts: [
      installCommittedRoutePlayback,
      observeSideStoryUi,
      storyObserver(spec, game, options.capture),
      palacePresentationObserver(engine, spec.scenes, !game),
    ],
    sources: [
      ...(spec.city
        ? spec.scenes.flatMap((id) => {
            const scene = Number(id.slice(1))
            const map = [18, 23, 23, 38, 26, 36, 37, 27, 28, 29, 30, 31][scene - 21]
            return [
              `data/extracted/data/scene/${scene}.json`,
              `data/extracted/data/tilemap/${map}.json`,
              `projects/pal/content/maps/map-${String(map).padStart(3, '0')}.json`,
            ]
          })
        : []),
      'data/extracted/events/all.json',
      'data/extracted/data/event-objects.json',
      'projects/pal/content/locale.json',
      'projects/pal/content/items.json',
      'projects/pal/content/actors.json',
      'projects/pal/content/sprites.json',
      'projects/pal/content/ambiences.json',
      'projects/pal/assets/index.json',
      ...spec.scenes.map((id) => `projects/pal/content/scenes/${id}.json`),
      ...(spec.shopId || spec.city
        ? ['data/extracted/data/stores.json', 'data/extracted/data/items.json']
        : []),
      ...(fragment === '005-fence-day'
        ? [
            'data/extracted/data/scene/4.json',
            'data/extracted/data/tilemap/1.json',
            'projects/pal/content/maps/map-001.json',
            'packages/game/src/core/scene-system.ts',
            'packages/game/src/core/scene-collision.ts',
            'packages/reforge/src/world-motion-runtime.ts',
            'scripts/e2e/side-stories/fence-collision.mjs',
          ]
        : []),
      ...(fragment === '024-pharmacy'
        ? [
            'scripts/e2e/side-stories/pharmacy.mjs',
            ...['001', '004', '014'].map((id) => `projects/pal/content/maps/map-${id}.json`),
            ...[1, 4, 14].map((id) => `data/extracted/data/tilemap/${id}.json`),
          ]
        : []),
      ...(spec.patrolMap
        ? [
            spec.patrolMap,
            ...spec.patrolSprites.map((id) => `data/extracted/data/sprite/${id}.rle`),
          ]
        : []),
      ...(spec.suzhou
        ? [
            'data/extracted/data/scene/22.json',
            'data/extracted/data/scene/23.json',
            'data/extracted/data/tilemap/23.json',
            'projects/pal/content/maps/map-023.json',
          ]
        : []),
      ...(game ? PALACE_RENDER_SOURCES : []),
    ],
    journey: async ({ newPage, baseURL, out, report, until, health, capture }) => {
      Object.assign(report, {
        engine,
        fragment,
        predecessor,
        route: { status: 'running', inputs: [], legs: [] },
        phases: [],
        pages: [],
        choices: [],
        items: [],
        checks: {},
      })
      let page
      let phase = 'restore'
      let scene = spec.start.scene
      const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
      const ready = (state) =>
        kitchenReady(state, engine) && (game || !state.runtime.dialogueSlots?.length)
      const grid = (state) => continuousGrid(state.position, engine)
      const at = (state, point) =>
        continuousScene(state, engine) === point.scene && equal(grid(state), point.position)
      const control = () => until(snapshot, ready, `${phase}: free action`)
      // Transfer the intact long capture in bounded browser-protocol messages.
      const longCapture = Boolean(spec.patrolMap || spec.suzhou || spec.city)
      const transfer = longCapture && !game && options.capture ? { chunkRows: 1024 } : undefined
      const archive = () => readLongEvidenceArchive(page, transfer)
      const now = () => page.evaluate(() => performance.now())
      const readPresentation = () =>
        page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
      const press = (key, reason) =>
        pressRecordedKey({
          keyboard: page.keyboard,
          action: { phase, key, reason, scene },
          record: (action) => report.actions.push(action),
        })
      const restore = async (bytes, point, label) => {
        phase = 'restore'
        scene = point.scene
        page = await newPage(label)
        await restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until })
        const state = await until(
          snapshot,
          (s) => ready(s) && at(s, point),
          'authentic saved boundary',
          30_000,
        )
        assert.equal(state.facing, point.facing)
        await waitForOpeningFrame(page, until)
        return verifyTempleRestore(engine, await archive(), JSON.parse(bytes))
      }
      const walk = async (
        leg,
        { context = 'story', plan = fixedRoutePlan(engine, leg), meet, standingGait } = {},
      ) => {
        phase = leg.id
        scene = leg.scene
        assert(at(await control(), { scene, position: leg.start }), `${leg.id}: wrong start grid`)
        if (meet) await waitForActor(...meet)
        const departureCue =
          plan.id === '006:s004/e94' ? boatPatrolStart(page, engine, 's004/e94') : undefined
        const end = await executeFixedRoute({
          page,
          engine,
          plan,
          ...(spec.suzhou || spec.city ? { releaseOnCommit: game, consecutiveSteps: true } : {}),
          scene,
          id: leg.id,
          phase,
          context,
          report,
          snapshot,
          evidence: (order) =>
            page.evaluate((from) => window.__readErrandRouteInterval(from), order),
          beforeFirstInput:
            departureCue ??
            (standingGait === undefined
              ? undefined
              : async () => {
                  const waitForGait = (frame) =>
                    page.waitForFunction(
                      ({ game, frame }) => {
                        const gait = game
                          ? window.__tpgs.walkingFrame
                          : window.__sideStoryUi.readPartyGait()
                        return !gait.walking && gait.stepFrame === frame
                      },
                      { game, frame },
                      { timeout: 3000 },
                    )
                  // Game flips its standing phase each tick. Observe the next
                  // matching phase, which leaves a full tick to deliver the key.
                  if (game) await waitForGait(standingGait === 2 ? 0 : 2)
                  await waitForGait(standingGait)
                }),
          ready,
          health,
          finished: (s) =>
            at(s, leg.completion) &&
            (leg.completion.mode === 'dialogue'
              ? Boolean(game ? s.dialog : s.runtime?.dialogue)
              : ready(s)),
        })
        scene = leg.completion.scene
        console.log(`[${engine}/${fragment}] ${leg.id} → ${scene} ${grid(end)}`)
      }
      const follow = (main, id) => {
        const plan = storyInputPlan(main, engine, id)
        const start = plan.steps[0]
        return walk(
          {
            id: plan.id,
            scene: start.scene,
            start: continuousGrid(start.from, engine),
            completion: {
              ...plan.completion,
              position: continuousGrid(plan.completion.position, engine),
            },
          },
          { plan },
        )
      }
      const readPage = async () => {
        if (game) return page.evaluate(gamePage)
        const { runtime } = await snapshot()
        const cue = runtime?.dialogue
        const timed = cue?.slot === 'narration' && cue.phase === 'auto-advance'
        if (!timed && cue?.phase !== 'waiting-input') return null
        return {
          timed,
          key: JSON.stringify(cue),
          text: runtime.dialogueSlots.find(({ active }) => active)?.visibleText,
          textIds: cue.pageTextIds,
        }
      }
      const advance = async (id, owner, texts) => {
        let previousKey
        for (const text of texts) {
          const pageState = await until(
            readPage,
            (s) => s?.text && s.key !== previousKey,
            `${id}: complete page ${text}`,
          )
          assert(
            compactText(pageState.text).includes(compactText(text)),
            `${id}: unexpected dialogue ${pageState.text}`,
          )
          if (game && owner !== null) assert.equal(pageState.owner, owner)
          report.pages.push({ ...pageState, id, scene, atMs: await now() })
          if (capture.enabled && !pageState.timed)
            assert(
              await capture.readable(
                pageState.text,
                pageState.key,
                async () => (await readPage())?.key,
              ),
            )
          if (!pageState.timed) await press('Enter', 'confirm the displayed dialogue')
          else if (owner === 515 && id.endsWith('-again')) {
            await page.waitForTimeout(650)
            assert.equal((await readPage())?.key, pageState.key)
            await press('Enter', 'dismiss the empty chest notice early')
          }
          previousKey = pageState.key
          await until(
            readPage,
            (next) => next?.key !== previousKey,
            'dialogue confirmation consumed',
          )
        }
      }
      const speak = async (id, owner, texts, { start = false, finish = control, meet } = {}) => {
        phase = id
        const before = start ? await control() : await snapshot()
        const startedAt = meet ? await waitForActor(owner, ...meet) : await now()
        if (start) await press('Enter', `interact with e${owner}`)
        await advance(id, owner, texts)
        const end = await finish()
        report.phases.push({
          id,
          owner,
          scene,
          position: grid(before),
          facing: before.facing,
          startedAt,
          endedAt: await now(),
          end: grid(end),
        })
        console.log(`[${engine}/${fragment}] ${id}: ${texts.length} page(s)`)
      }
      const interact = (id, owner, texts, meet) => speak(id, owner, texts, { start: true, meet })
      const shop = async (id, owner, texts, transact) => {
        const startedAt = await now()
        await speak(id, owner, texts, {
          start: true,
          finish: async () => {
            report.shop = await until(
              () => page.evaluate(() => window.__sideStoryUi.readShop()),
              (result) =>
                result?.atMs > startedAt && result.mode === 'buy' && result.products.length > 0,
              'native shop draws its inventory',
            )
            return snapshot()
          },
        })
        if (transact) await transact(report.shop)
        await press(
          'Escape',
          transact ? 'leave after the purchases' : 'leave the shop without buying',
        )
        await control()
        report.shopClosedAt = await now()
      }
      const blockFence = async (id) => {
        phase = id
        report.fence ??= []
        report.fence.push(
          await verifyFenceHold({ engine, page, report, phase, scene, control, ready, grid, at }),
        )
      }
      const face = async (key, facing) => {
        if ((await control()).facing === facing) return
        await recordFacingInput({
          id: `${phase}-face`,
          page,
          key,
          facing,
          onInput: (input) => report.actions.push({ phase, scene, scope: 'story', ...input }),
        })
      }
      const actors = (ids, collectFrames = false) =>
        page.evaluate(
          ({ ids, game, collectFrames }) => {
            const evidence = collectFrames ? window.__palacePresentation.read() : null
            const last = evidence?.frames.findLast(({ painted }) => painted)
            const current = evidence?.worlds[last?.world]
            const frame = (id) => current?.cast.find((actor) => actor.id === `e${id}`)?.frame
            return {
              atMs: performance.now(),
              states: ids.map((id) => {
                if (game) {
                  const entity = window.__tpgs.allEventObjects.find((value) => value.id === id)
                  if (!entity) return null
                  return {
                    position: [entity.x, entity.y],
                    visible: entity.sState > 0,
                    facing: entity.facing,
                    frame: frame(id),
                  }
                }
                const entity = window.__rfScene?.entities.find((value) => value.id === `e${id}`)
                if (!entity) return null
                return {
                  position: [entity.pos.col, entity.pos.row, entity.pos.height],
                  visible: !entity.hidden,
                  facing: entity.facing,
                  frame: frame(id),
                }
              }),
            }
          },
          { ids, game, collectFrames },
        )
      const waitForActors = async (meetings, timeout = 95_000) => {
        const ids = meetings.map(([id]) => id)
        const collectFrames = meetings.some(([, , , frame]) => frame !== undefined)
        const { states, atMs } = await until(
          () => actors(ids, collectFrames),
          ({ states }) =>
            states.every((state, index) => {
              if (!state?.visible) return false
              const [, position, facing, frame] = meetings[index]
              const point = grid(state)
              const atPoint =
                typeof position === 'function' ? position(point) : equal(point, position)
              return (
                atPoint &&
                (facing === undefined || state.facing === facing) &&
                (frame === undefined || state.frame === frame)
              )
            }),
          `actors ${ids.join(', ')} reach their authored meeting points`,
          timeout,
        )
        report.actorMeetings ??= []
        for (const [index, state] of states.entries())
          report.actorMeetings.push({
            phase,
            scene,
            id: ids[index],
            position: grid(state),
            facing: state.facing,
            ...(state.frame === undefined ? {} : { frame: state.frame }),
            atMs,
          })
        return atMs
      }
      const waitForActor = (...meeting) => waitForActors([meeting])
      const waitHidden = (id) =>
        until(
          async () => (await actors([id])).states[0],
          (value) => !value?.visible,
          `e${id} is no longer shown`,
        )
      const knock = async () => {
        await speak(
          'knock-for-doctor-hong',
          103,
          [
            '您开开门啊',
            '洪大夫！洪大夫',
            '三更半夜的，是谁在敲门呀',
            '请您赶快过去看看吧',
            '我马上就过去',
          ],
          {
            start: true,
            finish: () =>
              until(
                snapshot,
                (state) =>
                  continuousScene(state, engine) === 's008' &&
                  Boolean(game ? state.dialog : state.runtime?.dialogue),
                'doctor actually appears in the Ding house',
              ),
          },
        )
        scene = 's008'
        const state = await snapshot()
        assert(
          at(state, { scene, position: [58, -16] }),
          'doctor visit revealed the wrong opening footpoint',
        )
        assert.equal(state.facing, 'right')
        await speak('ding-house-doctor-visit', null, [
          '再过来找我',
          '真不知该怎么感谢您',
          '只是跑跑腿而已',
        ])
      }
      const tellHuangfu = async () => {
        phase = 'huangfu-questions'
        await press('Enter', 'talk with Huangfu Ying')
        const choice = () => page.evaluate(() => window.__sideStoryUi.readChoice())
        let previous = 0
        for (const [index, prompt] of ['我有一个故事你想要听吗', '鹰的皇甫英'].entries()) {
          const open = await until(
            async () => {
              const painted = await choice()
              return painted.id > previous ? { painted } : { dialogue: await readPage() }
            },
            (value) => value.painted || value.dialogue?.text?.includes(prompt),
            'the actual question or choice appears',
          )
          if (open.dialogue) {
            report.pages.push({
              ...open.dialogue,
              id: 'huangfu-question',
              scene,
              atMs: await now(),
            })
            await press('Enter', 'acknowledge the displayed question')
          }
          const chosen = await until(
            choice,
            (value) => value.id > previous && value.selectedYes === false,
            'the native default No choice is drawn',
          )
          previous = chosen.id
          await press('ArrowRight', 'select Yes')
          const yes = await until(
            choice,
            (value) => value.id === chosen.id && value.selectedYes,
            'Yes is actually drawn',
          )
          report.choices.push({
            index,
            scene,
            prompt,
            default: chosen,
            yes,
            questionAck: Boolean(open.dialogue),
          })
          await press('Enter', 'submit the drawn Yes choice')
        }
        await speak('huangfu-tells-his-story', 188, [
          '终于有人相信我说的话了',
          '西淫鼠－司马无忧',
          '当时的皇上亲口御封的',
          '使得老夫自此退隐江湖',
          '是什么事情这么严重',
          '一份永远无法还的恩情',
          '毒入及腑藏而不自知',
          '颗毒龙胆解了我的毒',
          '一身武功也废了',
          '年幼的儿子也不知所踪',
          '所以才会突然暴毙的',
        ])
        await interact('huangfu-recognizes-the-resemblance', 188, ['似哩'])
        await interact('huangfu-dismisses-the-resemblance', 188, ['看错了'])
      }
      const countItem = async (id) => (await readTravelKit(page, engine)).inventory[id] ?? 0
      const expectGain = async (id, before, delta) => {
        const actual = await countItem(id)
        assert.equal(actual, before + delta, `${phase}: item ${id} count`)
        report.items.push({ phase, id, before, actual })
      }
      try {
        report.predecessorRestore = await restore(input, spec.start, 'formal-predecessor')
        await page.evaluate(() => window.__palacePresentation.arm())
        const firstDraw = await until(
          () =>
            page.evaluate(() =>
              window.__palacePresentation.read().frames.find(({ painted }) => painted),
            ),
          Boolean,
          'initial saved view is actually drawn before the first input',
        )
        report.storyStart = firstDraw.atMs
        await capture.arm(page, { event: fragment, scene, grid: spec.start.position })
        const pharmacy =
          fragment === '024-pharmacy'
            ? createPharmacyObservation({
                engine,
                page,
                until,
                control,
                press,
                report,
                at,
                getScene: () => scene,
                setPhase: (id) => {
                  phase = id
                },
              })
            : undefined
        await spec.play({
          advance,
          commands: spec.city
            ? JSON.parse(await readFile('data/extracted/events/all.json')).segments[0].commands
            : undefined,
          engine,
          recording: capture.enabled,
          report,
          page,
          until,
          now,
          walk,
          follow,
          interact,
          speak,
          shop,
          blockFence,
          press,
          control,
          face,
          waitForActor,
          waitForActors,
          waitHidden,
          knock,
          tellHuangfu,
          countItem,
          expectGain,
          pharmacy,
        })
        const state = await control()
        const stop = { scene, position: grid(state), facing: state.facing }
        assert.deepEqual(stop.position, spec.fresh.start)
        report.storyEnd = await now()
        report.endKit = await readTravelKit(page, engine)
        const recordTerminal = async () => {
          await page.evaluate(() => window.__palacePresentation.seal())
          const rendered = await readPresentation()
          assert(
            rendered.worlds.length && rendered.frames.length,
            'missing authentic canvas submissions',
          )
          assert.equal(rendered.overflow, false)
          assert.deepEqual(rendered.errors, [])
          report.presentation = await writeEvidenceArtifact(
            out,
            `${fragment}-presentation.json`,
            rendered,
          )
          phase = 'end-save'
          return saveTemple({ page, engine, press, until, archive })
        }
        let terminal
        if (capture.enabled) {
          await page.waitForFunction((end) => performance.now() >= end + 450, report.storyEnd)
          await capture.finish(
            page,
            { event: 'side-story-control', scene, grid: stop.position },
            longCapture
              ? async () => {
                  terminal = await recordTerminal()
                }
              : undefined,
            { fastTranscode: longCapture || fragment === '014-doctor' },
          )
        }
        const { bytes, trace } = terminal ?? (await recordTerminal())
        if (fragment === '006-doctor') {
          phase = 'verify-village-departure'
          report.villageDeparture = assertBoatVillageDeparture(trace, report)
        }
        const path = `${fragment}.end.save.json`
        await writeFile(resolve(out, path), bytes, { flag: 'wx' })
        report.checkpoint = { path, sha256: sha256(bytes), byteLength: bytes.length }
        report.checkpointWorld = { ...stop, controlReturned: true }
        report.checks.terminalSave = 'passed'
        report.contextTraces = [
          await writeLongEvidenceArtifact(out, `${fragment}-trace.json`, trace),
        ]
        await page.close()
        const proof = await restore(bytes, stop, 'fresh-terminal')
        assert.deepEqual(
          await readTravelKit(page, engine),
          report.endKit,
          'fresh restore changed the resulting inventory',
        )
        await walk(spec.fresh, { context: 'terminal-restore' })
        report.contextTraces.push(
          await writeLongEvidenceArtifact(out, `${fragment}-fresh-trace.json`, await archive()),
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
            report.rejectedTrace = await writeLongEvidenceArtifact(out, 'failed-trace.json', trace)
          const rendered = await readPresentation().catch(() => null)
          if (rendered) {
            const { byteLength, sha256 } = encodeEvidenceArtifact(rendered)
            report.rejectedPresentation =
              report.presentation?.sha256 === sha256 &&
              report.presentation.byteLength === byteLength
                ? report.presentation
                : await writeEvidenceArtifact(out, 'failed-presentation.json', rendered)
          }
        }
        throw error
      }
    },
  })
}

if (directStoryCommand(import.meta.url)) await runSideStory()
