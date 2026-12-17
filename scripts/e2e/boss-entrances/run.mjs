import assert from 'node:assert/strict'
import { restoreGameCheckpoint } from '../battle-game-checkpoint.mjs'
import { nextGameBattleKey } from '../battle-game-input.mjs'
import { recordGameAdvance, waitForBattlePaint } from '../battle-key-dispatch.mjs'
import { withBattleCleanup } from '../battle-page.mjs'
import { nextReforgeBattleKey } from '../battle-reforge-input.mjs'
import { toGamePixel } from '../battle-scripted-defeat-scenario.mjs'
import { runBrowserJourney } from '../browser-journey.mjs'
import { installCommittedRoutePlayback } from '../committed-route.mjs'
import { writeEvidenceArtifact } from '../evidence-artifact.mjs'
import { canonicalInput, createRecordedHold, pressRecordedKey } from '../input-ledger.mjs'
import { installRenderedDialogueObservation } from '../rendered-dialogue-observation.mjs'
import { prepareCheckpoint } from './checkpoint.mjs'
import { bossObserver } from './observe.mjs'
import {
  departingPosition,
  entranceSteps,
  gameScene,
  observesForeground,
  readSources,
  returnedPosition,
  scenarios,
} from './scenarios.mjs'
import { woodTaoistCommand } from './wood-taoist-presentation.mjs'

const [engine, scenario, option] = process.argv.slice(2)
assert(
  (engine === 'game' || engine === 'reforge') &&
    Object.hasOwn(scenarios, scenario) &&
    [undefined, '--capture'].includes(option) &&
    process.argv.length <= 5,
  'usage: node scripts/e2e/boss-entrances/run.mjs game|reforge SCENARIO [--capture]',
)
const spec = scenarios[scenario]
const game = engine === 'game'
const entrance = spec.entrance
const revisit = spec.revisit
const itemEntrance = spec.sceneRoute?.item
const returned = returnedPosition(spec)
const departure = departingPosition(spec)
const source = await readSources(spec)
const scriptedStop = source.tian ?? source.scriptedStop
const foreground = observesForeground(spec)
const handoff = spec.world.handoff
const scriptedReturn = spec.world.scriptedReturn
const courtyard = scenario === 'thief-courtyard'
const finale = source.finale
const {
  checkpoint,
  checkpointScene,
  fieldMusic,
  party,
  initialInventory,
  approach,
  read,
  makeGameFixture,
  makeReforgeFixture,
} = prepareCheckpoint(scenario, source, game)
const observe = bossObserver({
  engine,
  scene: spec.scene,
  gameScene: gameScene(spec),
  contactScene: spec.sceneRoute?.checkpoint,
  owner: spec.owner,
  watched: [
    ...new Set([
      ...(spec.watched ?? []),
      ...(finale?.roster.map(({ id }) => `e${id}`) ?? []),
      ...Object.keys(source.tomb?.arrivalActors ?? {}),
      ...Object.values(source.rainRouteActors ?? {}).flatMap((actors) =>
        actors.map(({ id }) => `e${id}`),
      ),
    ]),
  ],
  contactActors: Object.entries(source.setup ?? {})
    .filter(([, actor]) => actor.triggerIp)
    .map(([id]) => id),
  routeContacts: spec.sceneRoute?.visits
    .filter(({ owner }) => owner)
    .map(({ scene, owner }) => ({ scene, owner })),
  foreground,
  finale,
  courtyard,
  encounterCount: source.serial?.length,
  serial: Boolean(source.serial),
  itemEntrance: Boolean(itemEntrance),
  handoffScene: handoff?.scene,
  handoffMatte: handoff?.fieldPosition !== undefined,
  foregroundDialogueScenes: source.scriptedStop
    ? [...spec.sceneRoute.visits.map(({ scene }) => scene), spec.scene]
    : source.automatic
      ? [source.automatic.presentation.dialogueWorld]
      : itemEntrance
        ? Object.keys(source.rainRouteActors)
        : courtyard
          ? [spec.scene, handoff.scene]
          : source.serial || finale
            ? [spec.scene]
            : [],
  recordDialogueAfterBattle: Boolean(
    source.scriptedStop || itemEntrance || source.serial || finale || courtyard,
  ),
  routeScenes: revisit ? [revisit.scene] : undefined,
  visitScenes:
    spec.sceneRoute?.visits.map(({ scene }) => scene) ??
    (revisit ? [revisit.scene] : source.serial ? [] : undefined),
  includesParty:
    spec.party === 'tomb' ||
    Boolean(
      source.tower ||
        source.route ||
        source.serial ||
        finale ||
        courtyard ||
        revisit ||
        scriptedStop ||
        source.gai ||
        source.wood ||
        source.phoenix ||
        source.qilin,
    ),
  victoryFade: Boolean(source.tower),
  watchChoice: Boolean(source.tian),
  scriptedReturn: Boolean(scriptedReturn),
  entrance,
  assets: Object.fromEntries(source.spriteChunks),
  seed: spec.seed,
})
const ready = (state, scene = spec.scene) => state?.scene === scene && state.ready
const waiting = new Set(['waiting-input', 'waiting-page-key', 'waiting-end-key'])
const lineKey = (box) => (box ? JSON.stringify([box.at, box.id, box.page, box.text]) : null)
const nextKey = game ? nextGameBattleKey : nextReforgeBattleKey
const confirm = game ? 'Space' : 'Enter'
const trace = (page) => page.evaluate(() => globalThis.__defeat.trace())

const committed = (position) => (game ? toGamePixel(position) : position)
async function walk({
  page,
  health,
  record,
  key,
  phase,
  from,
  to,
  mode,
  scene = spec.scene,
  arrival = { scene, position: to },
}) {
  health()
  const hold = createRecordedHold({
    keyboard: page.keyboard,
    key,
    metadata: { phase },
    onInput: record,
  })
  const step = {
    key,
    scene,
    from: committed(from),
    to: committed(to),
    source: game ? 'commit:tickSceneInput' : 'commit:player.input',
  }
  const wait = async () => {
    const result = await page.evaluate(() => globalThis.__routeWait())
    assert(!result.error, result.error)
  }
  const finalize = async () => {
    const result = await page.evaluate(() => globalThis.__routeFinalize())
    assert(!result.error, result.error)
  }
  const errors = []
  try {
    await page.evaluate((step) => globalThis.__routeArm({ kind: 'moves', steps: [step] }), step)
    // Submit the waiter before keydown. The first real movement proves the key
    // has arrived, so release while the separate keydown acknowledgement can be in flight.
    const moved = wait()
    await Promise.all([hold.down(), moved.then(() => hold.up())])
    await finalize()
    if (mode) {
      await page.evaluate((target) => globalThis.__routeArm({ kind: 'end', target }), {
        scene: arrival.scene,
        position: committed(arrival.position),
        mode,
      })
      await wait()
      await finalize()
    }
  } catch (error) {
    errors.push(error)
  } finally {
    if (hold.held) {
      try {
        await hold.up()
      } catch (error) {
        errors.push(error)
      }
    }
    try {
      await page.evaluate(() => globalThis.__routeCancel())
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'world route and cleanup failed')
}

async function playEncounter({ page, press, health, capture }) {
  let lastScreen = -1
  let encounter = 0
  let lastLine = null
  let confirmed = false
  let idleVisitAt
  const followup = spec.sceneRoute?.visits.find(({ owner }) => owner)
  const worldDeadline = source.qilin
    ? capture.enabled
      ? 360_000
      : 195_000
    : source.route || source.serial || finale
      ? capture.enabled
        ? 480_000
        : 215_000
      : handoff || scriptedReturn || source.tian || source.gai || spec.prelude?.completedAt
        ? 195_000
        : 125_000
  const deadline = Date.now() + worldDeadline
  for (;;) {
    health()
    const view = await read(page)
    const { state, live, ended } = view
    if (view.encounter !== undefined && view.encounter !== encounter) {
      encounter = view.encounter
      lastScreen = -1
    }
    if (
      (source.route || source.serial || source.wood || source.phoenix || source.qilin || finale) &&
      ended
    )
      assert.equal(
        view.outcome,
        source.automatic || scriptedStop ? 'terminated' : game ? 'won' : 'victory',
        'unexpected native battle outcome',
      )
    if (followup) {
      const idle = state.scene === followup.scene && state.ready && !ended
      idleVisitAt = idle ? (idleVisitAt ?? view.atMs) : undefined
      assert(
        idleVisitAt === undefined || view.atMs - idleVisitAt < 7000,
        `the native arrival did not trigger ${followup.scene}/${followup.owner}: ${JSON.stringify(state)}`,
      )
    }
    const returned = finale
      ? Boolean(view.finaleHandoff)
      : handoff
        ? view.successor?.scene === handoff.scene &&
          (!handoff.untilReady || ready(state, handoff.scene))
        : scriptedReturn
          ? view.scriptedReturn?.scene === spec.scene
          : ready(state)
    if (ended && returned && (!source.serial || encounter === source.serial.length)) return view
    assert(Date.now() < deadline, `world did not return after battle: ${JSON.stringify(view)}`)
    const box = state.box
    const line = lineKey(box)
    const timedReward =
      ended &&
      (source.tomb?.reward === box?.text ||
        source.qilin?.notes.some(({ text }) => text === box?.text))
    if (source.tian && !confirmed && view.choice) {
      assert.equal(view.choice.yes, false, 'first painted choice is No')
      await press('ArrowRight', 'open-jar-highlight')
      await page.waitForFunction(() => globalThis.__bossForeground?.choice()?.yes === true)
      await press(confirm, 'open-jar-confirm')
      confirmed = true
    } else if (box?.text && waiting.has(box.phase) && line !== lastLine && !timedReward) {
      lastLine = line
      if (
        capture.enabled &&
        !(await capture.readable(box.text, line, async () => lineKey((await read(page)).state.box)))
      )
        continue
      await press(confirm, ended ? 'after-dialogue' : 'before-dialogue')
    } else if (Number.isInteger(live?.settlement) && live.settlement > lastScreen) {
      lastScreen = live.settlement
      await press(confirm, 'settlement')
    } else if (live?.selectingPlayerId && !source.automatic) {
      assert(
        live.turn <= (spec.maxRounds ?? (source.route ? 18 : 10)),
        'manual battle exceeded the planned rounds',
      )
      const defending = live.turn === 1 || Boolean(scriptedStop)
      const enemies = live.snapshot.enemies.filter((enemy) => enemy?.alive)
      const target =
        enemies.find(({ id }) => id === spec.firstTarget) ??
        enemies.find(({ id }) => id === spec.enemy) ??
        enemies[0]
      const command = {
        turn: live.turn,
        actorId: live.selectingPlayerId,
        kind: defending ? 'defend' : 'attack',
        targetId: defending ? null : target?.id,
      }
      let planned = command
      if (source.wood) planned = woodTaoistCommand(live, command)
      if (spec.recovery?.turn === live.turn) {
        planned = {
          ...command,
          kind: 'cast',
          skillId: spec.recovery.skill,
          targetId: live.selectingPlayerId,
          targetSide: 'player',
        }
      }
      if (finale && command.actorId === 'anu' && live.turn % 3 === 2) {
        planned = {
          ...command,
          kind: 'item',
          itemId: spec.inventory[0].itemId,
          targetId: null,
          targetSide: 'player',
        }
      }
      const key = nextKey({ ...live, snapshot: { ...live.snapshot, enemies } }, planned)
      if (key) await press(key, 'battle-select')
    }
    await waitForBattlePaint(page)
  }
}

async function playItemEntrance(page, press, until) {
  const usePhase = 'item-entrance-menu'
  const menu = async () =>
    page.evaluate((game) => {
      if (!game) return globalThis.__bossItemMenu ?? { active: false }
      const top = globalThis.__tpgs?.menuStack.at(-1)
      if (!top) return { active: false }
      const { phase, inventory, cursor } = top.state
      return {
        active: true,
        panel: top.kind,
        phase,
        cursor,
        items: inventory?.map(({ itemId }) => String(itemId)),
      }
    }, game)
  await press(game ? 'KeyE' : 'Escape', usePhase)
  for (let keys = 0; keys < 16; keys++) {
    const view = await until(menu, ({ active }) => active, 'actual item menu appears')
    if (view.panel === (game ? 'inventory' : 'use')) {
      assert.equal(view.phase, game ? 'list' : 'pick-item')
      assert.deepEqual(view.items, [itemEntrance.id], 'native available item list')
      assert.equal(view.cursor, 0)
      await press('Enter', 'item-entrance-use')
      return until(
        async () => (await trace(page)).events.find(({ kind }) => kind === 'item-trigger'),
        Boolean,
        'real scene item dispatch',
      )
    }
    assert(!game && view.level, 'actual menu cascade')
    const target = view.level.ids.includes('item') ? 'item' : 'use'
    assert(view.level.ids.includes(target), 'item-use branch visible')
    await press(view.level.ids[view.level.cursor] === target ? 'Enter' : 'ArrowDown', usePhase)
    await until(
      menu,
      (current) => JSON.stringify(current) !== JSON.stringify(view),
      'actual menu key consumed',
    )
  }
  throw new Error('native scene item menu exceeded its planned input budget')
}

async function playRevisit({ page, press, record, health, capture, until, result }) {
  const { into, out, approach } = source.toad.steps
  const walkSteps = async (steps, scene, phase, arrival = null) => {
    for (const [index, step] of steps.entries()) {
      const crossing = index === steps.length - 1 && arrival
      await walk({
        page,
        health,
        record,
        ...step,
        scene,
        phase,
        mode: crossing && arrival.mode,
        ...(crossing && { arrival }),
      })
    }
  }
  await walkSteps(into, spec.scene, 'revisit-enter')
  let lastLine = null
  const entered = await until(
    async () => {
      health()
      const view = await read(page)
      const box = view?.state?.box
      const line = lineKey(box)
      if (
        view?.state?.scene === revisit.scene &&
        box?.text &&
        waiting.has(box.phase) &&
        line !== lastLine
      ) {
        lastLine = line
        if (
          !capture.enabled ||
          (await capture.readable(box.text, line, async () =>
            lineKey((await read(page)).state.box),
          ))
        ) {
          await press(confirm, 'revisit-dialogue')
        }
      }
      return view
    },
    (view) => ready(view?.state, revisit.scene),
    'source-authored return visit is ready',
    65_000,
  )
  result.revisit = { entered: entered.state }
  assert.deepEqual(entered.state.position, revisit.departure)
  result.revisit.prepared = await page.evaluate(
    ({ game, owner, scene }) => {
      if (game) {
        const actor = globalThis.__tpgs.allEventObjects.find(({ id }) => `e${id}` === owner)
        return { position: [actor.x, actor.y], facing: actor.facing, trigger: actor.triggerLabel }
      }
      const script = globalThis.__rfWorld.script
      const pos = script.entityPos?.[scene]?.[owner]
      return {
        position: pos ? [pos.col, pos.row, pos.height] : null,
        trigger: script.behaviors.entities?.[scene]?.[owner]?.trigger,
      }
    },
    { game, owner: spec.owner, scene: spec.scene },
  )
  await walkSteps(out, revisit.scene, 'revisit-leave', {
    scene: spec.scene,
    position: checkpoint,
    mode: 'ready',
  })
  result.revisit.returned = await page.evaluate(
    ({ game, owner, scene }) => {
      if (game) {
        const npc = globalThis.__tpgs.npcs.find(({ id }) => `e${id}` === owner)
        return { position: [npc.x, npc.y], facing: npc.facing, trigger: npc.triggerLabel }
      }
      const npc = globalThis.__rfScene.entities.find(({ id }) => id === owner)
      return {
        position: [npc.pos.col, npc.pos.row, npc.pos.height],
        facing: npc.facing,
        trigger: globalThis.__rfWorld.script.behaviors.entities?.[scene]?.[owner]?.trigger,
      }
    },
    { game, owner: spec.owner, scene: spec.scene },
  )
  for (const step of approach) {
    await walk({ page, health, record, ...step, phase: 'revisit-cave', mode: 'ready' })
  }
}

await runBrowserJourney({
  name: `q2-${spec.id}-${engine}-${option ? 'capture' : 'verify'}`,
  packageName: `@type-pal/${engine}`,
  traceConfig: 'scripts/e2e/boss-entrances/vite.config.mts',
  environment: {
    E2E: '1',
    VITE_PROJECT_ID: 'pal',
    Q2_DEFEAT_ENGINE: engine,
    Q2_BOSS_FOREGROUND: foreground ? '1' : '0',
    Q2_BOSS_ITEM_ENTRANCE: itemEntrance ? '1' : '0',
    Q2_BOSS_COURTYARD: courtyard ? '1' : '0',
    Q2_BOSS_FINALE: finale ? '1' : '0',
  },
  sources: source.paths,
  arguments: ['--headless', ...(option ? [option] : [])],
  ...(source.serial && { journeyTimeoutMs: 540_000 }),
  ...(finale && { journeyTimeoutMs: option ? 540_000 : 360_000 }),
  ...(itemEntrance && { journeyTimeoutMs: 420_000 }),
  viewport: { width: 960, height: 720 },
  initScripts: [
    installCommittedRoutePlayback,
    observe,
    ...(foreground ? [installRenderedDialogueObservation] : []),
  ],
  async journey({ newPage, until, baseURL, report, out, capture, health }) {
    const result = { context: spec.id }
    Object.assign(report, { engine, fragment: spec.id, input: spec, cases: [result] })
    let fixture
    if (game) {
      const setup = await newPage('canonical-boot')
      fixture = await withBattleCleanup(
        'canonical-boot',
        () => makeGameFixture(setup, baseURL, until),
        () => setup.close(),
      )
    } else fixture = await makeReforgeFixture()
    report.save = await writeEvidenceArtifact(out, 'input.json', fixture.payload)
    report.predecessor = {
      kind: 'canonical-world-save-fixture',
      ...report.save,
      bootSHA: fixture.bootSHA,
    }
    const page = await newPage(spec.id)
    const record = (event) => report.actions.push(canonicalInput({ context: spec.id, ...event }))
    const press = async (key, phase) => {
      const input = await pressRecordedKey({
        keyboard: page.keyboard,
        action: { context: spec.id, key, phase },
        // Append the live receipt. The Game clock is known only after dispatch.
        record: (attempt) => report.actions.push(attempt),
      })
      if (!game || phase === 'restore') return
      const frame = await page.evaluate(() => globalThis.__tpgs.frameNum)
      await recordGameAdvance(page, input, frame, 4000)
    }
    const wait = (accept, stage, timeout) =>
      until(
        () => read(page),
        (view) => view?.state && accept(view),
        stage,
        timeout,
      )
    async function play() {
      if (game) {
        result.slotReadback = await restoreGameCheckpoint({
          page,
          baseURL,
          until,
          press,
          payload: fixture.payload,
          readMenu: async () => (await read(page))?.state?.menu,
        })
        assert.equal(result.slotReadback, report.save.sha256)
        if (capture.enabled) await page.locator('#boot-loading').waitFor({ state: 'detached' })
      } else {
        await page.route('**/__q2-world-boss-save.json', (request) =>
          request.fulfill({
            contentType: 'application/json',
            body: JSON.stringify(fixture.payload),
          }),
        )
        await page.goto(`${baseURL}/?e2e-load=%2F__q2-world-boss-save.json`)
      }
      result.initial = await wait(
        ({ state }) => ready(state, checkpointScene) && (game || state.checkpoint === 'loaded'),
        'loaded checkpoint ready for real player movement',
        60_000,
      )
      if (!game) {
        const readback = await page.evaluate(() => globalThis.__tpE2e.dumpSave())
        result.slotReadback = await writeEvidenceArtifact(out, 'readback.json', readback)
      }
      assert.deepEqual(result.initial.state.position, checkpoint)
      assert.deepEqual(
        result.initial.state.party.map(({ id, level, hp, mp }) => [id, level, hp, mp]),
        party.map(({ role, level, hp, mp }) => [role, level, hp, mp]),
      )
      assert.deepEqual(result.initial.state.inventory, initialInventory)
      if (!game) {
        // Unlock Web Audio through a real keydown while the party is in exploration.
        // The defend shortcut has no world action here.
        await press('KeyD', 'bootstrap')
        const primed = await wait(
          ({ state }) => ready(state, checkpointScene),
          'unchanged exploration after audio gesture',
        )
        assert.deepEqual(primed.state, result.initial.state)
        assert(
          await page.evaluate(() => navigator.userActivation.hasBeenActive),
          'missing native audio gesture',
        )
      }
      await until(
        async () =>
          (await trace(page)).events.find(
            ({ kind, track, context }) =>
              kind === 'music-start' && track === fieldMusic && context === 'running',
          ),
        Boolean,
        'source-authored field music audible before recording',
      )
      await capture.arm(
        page,
        { event: 'before-world-boss-contact', scene: checkpointScene, grid: checkpoint },
        finale
          ? game
            ? '/extracted/videos/4.mp4'
            : '/projects/pal/assets/migrated/videos/004.mp4'
          : null,
        false,
      )
      if (source.tower) {
        const idleSince = await page.evaluate(() => performance.now())
        await page.waitForFunction((start) => performance.now() >= start + 850, idleSince)
      }
      if (entrance) {
        await walk({
          page,
          health,
          record,
          key: entrance.key,
          phase: 'entrance',
          scene: entrance.scene,
          from: entrance.start,
          to: entrance.contact,
          arrival: { scene: spec.scene, position: entrance.landing },
          mode: 'ready',
        })
        for (const step of entranceSteps(spec)) {
          await walk({
            page,
            health,
            record,
            ...step,
            phase: 'inn-walk',
            mode: 'ready',
          })
        }
      }
      if (revisit) await playRevisit({ page, press, record, health, capture, until, result })
      await walk({
        page,
        health,
        record,
        key: approach,
        phase: 'approach',
        scene: spec.sceneRoute?.checkpoint ?? spec.scene,
        from: spec.start,
        to: spec.contact,
        mode:
          source.tower ||
          source.route ||
          source.serial ||
          source.scriptedStop ||
          source.phoenix ||
          finale
            ? undefined
            : source.tian || spec.interact
              ? 'ready'
              : 'dialogue',
      })
      if (source.tian || spec.interact) {
        await press(confirm, 'interact')
        await wait(
          ({ state }) => state?.box?.text && state.scene === spec.scene,
          'native interaction starts the foreground dialogue',
        )
      }
      if (itemEntrance) result.itemEntrance = await playItemEntrance(page, press, until)
      if (source.tower)
        await wait(
          ({ state }) => state?.battle && state.scene === spec.scene,
          'touch encounter enters the battle without a dialogue',
        )
      if (entrance) {
        const contacts = (await trace(page)).events.filter(({ kind }) => kind === 'trigger')
        assert.deepEqual(
          contacts.map(({ owner, position }) => [owner, position]),
          [[spec.owner, spec.contact]],
          'actual ambush trigger after the recorded walk',
        )
      }
      result.returned = await playEncounter({ page, press, health, capture })
      if (finale) {
        if (capture.enabled) {
          await page.waitForFunction(() => {
            const video = document.querySelector('video')
            return video?.readyState >= 2 && video.currentTime >= 0.6
          })
          health()
        }
        await capture.finish(page, {
          event: 'world-boss-ending-handoff',
          scene: spec.scene,
          world: result.returned.state,
        })
        return
      }
      if (handoff || scriptedReturn) {
        if (courtyard) {
          await until(
            async () =>
              (await trace(page)).events.find(
                ({ kind, asset }) => kind === 'sfx-start' && asset === 213,
              ),
            Boolean,
            'first successor sound actually starts',
          )
        }
        if (source.phoenix) {
          await until(
            async () =>
              (await trace(page)).events.some(
                (event) =>
                  event.kind === 'world-drawn' &&
                  event.scene === handoff.scene &&
                  event.visible &&
                  event.party?.some(({ frame }) => frame === 1),
              ),
            Boolean,
            'successor first discernible animated pose',
          )
        }
        if (handoff?.musicIp !== undefined) {
          await until(
            async () =>
              (await trace(page)).events.find(
                ({ kind, track, context }) =>
                  kind === 'music-start' &&
                  track === source.successorTrack &&
                  context === 'running',
              ),
            Boolean,
            'authored successor music actually starts',
          )
        }
        if (capture.enabled || source.tomb?.arrival) {
          await page.waitForFunction(({ atMs, duration }) => performance.now() >= atMs + duration, {
            atMs: result.returned.atMs,
            duration: source.tomb?.arrival ? 2350 : 750,
          })
        }
        await capture.finish(page, {
          event: handoff ? 'world-boss-scene-handoff' : 'world-boss-scripted-return',
          scene: handoff?.scene ?? spec.scene,
          world: result.returned.state,
        })
        return
      }
      assert.deepEqual(result.returned.state.position, returned)
      if (source.qilin)
        await page.waitForFunction(
          (returnedAt) => performance.now() >= returnedAt + 450,
          result.returned.atMs,
        )
      await walk({
        page,
        health,
        record,
        key: spec.world.exit ?? 'ArrowDown',
        phase: 'exit',
        from: returned,
        to: departure,
        mode: 'ready',
      })
      result.departure = await wait(
        ({ state }) => ready(state) && state.position.join() === departure.join(),
        'real return movement',
      )
      if (capture.enabled) {
        await page.waitForFunction((atMs) => performance.now() >= atMs + 550, result.departure.atMs)
      }
      await capture.finish(page, {
        event: 'world-boss-departure',
        scene: spec.scene,
        grid: departure,
        world: result.departure.state,
      })
    }
    await withBattleCleanup(
      spec.id,
      play,
      async () => {
        result.last = await read(page)
      },
      async () => {
        const raw = await trace(page)
        assert(raw, 'missing boss battle trace')
        result.raw = await writeEvidenceArtifact(out, 'trace.json', raw)
      },
      async () => {
        if (!foreground) return
        const dialogue = await page.evaluate(() => globalThis.__e2eRenderedDialogue())
        result.renderedDialogue = await writeEvidenceArtifact(
          out,
          'rendered-dialogue.json',
          dialogue,
        )
      },
      () => page.close(),
    )
  },
})
