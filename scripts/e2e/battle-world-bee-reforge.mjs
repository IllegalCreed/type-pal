import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { tsImport } from 'tsx/esm/api'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { recordBeePage } from './battle-world-bee-page.mjs'
import { installObserver } from './battle-world-bee-reforge-observer.mjs'
import {
  beePartyMember,
  beePostWin,
  beeSources,
  beeWorldArguments,
  honeycombItem,
  honeycombText,
} from './battle-world-bee-scenario.mjs'
import { runBrowserJourney } from './browser-journey.mjs'
import { installCommittedRoutePlayback, replayCommittedRoute } from './committed-route.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey } from './input-ledger.mjs'

const {
  runs,
  suffix,
  fragment,
  input,
  capture: captureRequested,
  escaped: escapeCase,
  postBattleSave,
  postWin,
  probe,
} = beeWorldArguments()
const roster = input.party
const postBattle = postBattleSave
  ? (await import('./battle-world-save.mjs')).verifyPostBattleSave
  : null
const { scene, start, stop, hold, returnInput } = input
const approachPlan = fixedRoutePlan('reforge', {
  id: 'bee-approach',
  scene,
  start,
  holds: hold,
  completion: { scene, position: stop, mode: 'ready' },
})
const loot = (inventory) => inventory?.find(({ itemId }) => itemId === honeycombItem)?.count ?? 0
const grid = ({ col, row }) => [col, row]

async function createFixture() {
  const { applyLevelGrowth, buildWorld, equipItem, validateActors, validateItems } = await tsImport(
    '../../packages/content/src/index.ts',
    import.meta.url,
  )
  const { buildCurrentSavePayload } = await tsImport(
    '../../packages/reforge/src/save/ops.ts',
    import.meta.url,
  )
  const actors = JSON.parse(
    await readFile(new URL('../../projects/pal/content/actors.json', import.meta.url)),
  )
  const items = JSON.parse(
    await readFile(new URL('../../projects/pal/content/items.json', import.meta.url)),
  )
  const rosterIds = roster.map(({ id }) => id)
  const definitions = validateActors(actors.filter(({ id }) => rosterIds.includes(id)))
  const byId = Object.fromEntries(definitions.map((actor) => [actor.id, actor]))
  const seedStats = Object.fromEntries(roster.map(({ id, hp, mp }) => [id, { hp, mp }]))
  if (escapeCase) {
    return buildCurrentSavePayload(
      buildWorld({ party: rosterIds, money: 0, inventory: [], seedStats }, byId),
      { sceneId: scene, pos: { col: start[0], row: start[1], height: 0 }, facing: 'right' },
      'pal',
    )
  }
  const { id, weapon, hp, mp } = beePartyMember
  const actor = byId[id]
  const equipmentIds = new Set([String(weapon), ...Object.values(actor.battler.initialEquipment)])
  const valid = validateItems(items.filter((entry) => equipmentIds.has(entry.id)))
  const before = buildWorld(
    {
      party: [id],
      money: 0,
      inventory: [{ itemId: String(weapon), count: 1 }],
      seedStats: { [id]: { hp, mp } },
    },
    { [id]: actor },
  )
  const world = equipItem(
    before,
    before.party[0].id,
    String(weapon),
    Object.fromEntries(valid.map((item) => [item.id, item])),
  )
  assert.equal(world.party[0].equipment.weapon, String(weapon))
  assert.deepEqual(world.inventory, [{ itemId: '192', count: 1 }])
  if (postWin) {
    const member = world.party[0]
    assert(!world.learnedSkills[member.id].includes(beePostWin.skill.id))
    assert.equal(actor.battler.leveling.expTable[beePostWin.before.level], beePostWin.threshold)
    applyLevelGrowth(member, 1, () => 0)
    member.exp = beePostWin.before.exp
    member.hp = beePostWin.before.hp
    member.mp = beePostWin.before.mp
  }
  // Match Game's empty inventory without removing the other equipped items.
  world.inventory = []
  return buildCurrentSavePayload(
    world,
    { sceneId: scene, pos: { col: start[0], row: start[1], height: 0 }, facing: 'right' },
    'pal',
  )
}

const read = (page) =>
  page.evaluate((observeEscape) => {
    const run = window.__tpObserve?.readRuntime()
    const trace = window.__beeWorld?.read()
    const world = window.__rfWorld
    const entity = window.__rfScene?.entities.find(({ id }) => id === 'e154')
    return {
      now: performance.now(),
      boot: window.__tpObserve?.readBoot(),
      run,
      encounterBusy: window.__tpE2e?.dumpMotionState()?.hostileBusy,
      phase: window.__rfBattle?.debugReadiness().phase,
      enemySlots: window.__rfBattle?.enemySlotDefs().map(({ id }) => id),
      entity: entity ? { hidden: !!entity.hidden } : null,
      ...(observeEscape && { lifecycle: world?.entityLifecycles?.s006?.e154 ?? null }),
      party: world?.party.map(({ template, equipment, hp, maxHP, mp, maxMP, level, exp }) => ({
        template,
        weapon: equipment.weapon,
        hp,
        maxHP,
        mp,
        maxMP,
        level,
        exp,
      })),
      inventory: world?.inventory,
      money: world?.money,
      events: trace?.events ?? [],
      handoff: trace?.handoff ?? [],
    }
  }, Boolean(escapeCase))
const ready = ({ run, encounterBusy }) =>
  run?.sceneId === scene &&
  !encounterBusy &&
  !run.battleActive &&
  !run.dialogue &&
  !run.presentationBusy &&
  !run.scriptRunning &&
  run.fadeBlack === 0
const at = (state, expected) =>
  state.run?.position && grid(state.run.position).every((n, i) => n === expected[i])
const observed = (state, kind) => state.events.filter((entry) => entry.kind === kind)
const facts = ({ events, handoff, ...state }) => state

const fixture = await createFixture()
await runBrowserJourney({
  name: `q2-world-bee-reforge${suffix}`,
  packageName: '@type-pal/reforge',
  environment: { E2E: '1', VITE_PROJECT_ID: 'pal' },
  sources: [
    ...beeSources.reforge,
    ...(escapeCase
      ? [
          'projects/pal/assets/migrated/sounds/045.wav',
          'scripts/e2e/battle-world-escape-compare.mjs',
        ]
      : []),
    ...(postBattle ? ['scripts/e2e/battle-world-save.mjs'] : []),
    ...(postWin ? ['projects/pal/content/skills.json'] : []),
  ],
  traceConfig: postBattleSave
    ? 'scripts/e2e/battle-world-save-reforge.config.mts'
    : 'scripts/e2e/battle-world-bee-reforge.config.mts',
  viewport: { width: 960, height: 720 },
  journeyTimeoutMs: 300_000,
  arguments: ['--headless', ...(captureRequested ? ['--capture'] : [])],
  initScripts: [installCommittedRoutePlayback],
  async journey({ newPage, baseURL, out, report, until, capture, health }) {
    Object.assign(report, {
      engine: 'reforge',
      fragment,
      input,
      cases: [],
    })
    report.save = await writeEvidenceArtifact(out, 'reforge-input.json', fixture)
    report.predecessor = { kind: 'canonical-world-save-fixture', ...report.save }
    for (const spec of runs) {
      const { seed, label } = spec
      const result = { ...spec, actionRange: { start: report.actions.length } }
      report.cases.push(result)
      const page = await newPage(label)
      const preparePage = (target) =>
        target.addInitScript(
          `(${installObserver})(${createSeedableRng}, ${createEvidenceRecorder}, ${seed}, ${JSON.stringify(honeycombItem)}, ${Boolean(escapeCase)}, ${postWin})`,
        )
      const record = (action) => report.actions.push(canonicalInput(action))
      const press = (key, phase) =>
        pressRecordedKey({
          keyboard: page.keyboard,
          action: { key, phase, context: label },
          record,
        })
      const wait = (accept, label, timeout) => until(() => read(page), accept, label, timeout)
      const move = (route, phase) =>
        replayCommittedRoute({
          page,
          route,
          health,
          onInput: (event) => record({ ...event, context: label, phase }),
        })
      const markReady = (state) =>
        page.evaluate(
          ({ sceneId, position, facing }) =>
            globalThis.__beeWorld.route('read:world.ready', sceneId, position, facing, true),
          state.run,
        )
      await recordBeePage(
        {
          page,
          out,
          capture,
          report,
          result,
          readTrace: (target) => target.evaluate(() => globalThis.__beeWorld?.read()),
        },
        async ({ evidence, seal }) => {
          await preparePage(page)
          await page.route('**/__bee-checkpoint.json', (route) =>
            route.fulfill({ contentType: 'application/json', body: JSON.stringify(fixture) }),
          )
          await page.goto(`${baseURL}/?e2e-load=%2F__bee-checkpoint.json`)
          const initial = await wait(
            (state) => state.boot?.checkpointLoad === 'loaded' && ready(state),
            'normal scene from current save codec',
            60_000,
          )
          assert(at(initial, start))
          assert.deepEqual(
            initial.party.map(({ template, hp, mp, weapon }) => ({ template, hp, mp, weapon })),
            roster.map(({ id: template, hp, mp, weapon }) => ({
              template,
              hp,
              mp,
              weapon: String(weapon),
            })),
          )
          assert.equal(loot(initial.inventory), 0)
          result.initial = facts(initial)
          await capture.arm(page, { event: 'before-world-movement', seed, scene, grid: start })
          await markReady(initial)
          await move(approachPlan, 'world-approach')
          const encounter = await wait(
            (state) =>
              state.phase === 'menu' &&
              state.handoff.some(({ stage }) => stage === 'battle-command-ready'),
            'native bee battle menu',
          )
          result.encounter = facts(encounter)
          if (escapeCase) {
            const { verifyWorldEscape } = await import('./battle-world-escape.mjs')
            await verifyWorldEscape({
              engine: 'reforge',
              result,
              page,
              read: () => read(page),
              until,
              press,
              capture,
              probe,
              walk: move,
              evidence,
            })
            return
          }
          await press('Enter', 'battle')
          const victory = await wait(
            (state) => observed(state, 'settlement').length === 1,
            'actual battle settlement render',
          )
          result.victory = facts(victory)
          if (capture.enabled)
            await capture.readable(
              '获得经验值 4，打败敌人得 4 文钱',
              true,
              async () => (await read(page)).phase === 'over',
            )
          await wait(
            (state) => performanceAge(state, 'settlement') >= 40,
            'native settlement confirm window',
          )
          await press('Enter', 'settlement')
          if (postWin) {
            for (const [kind, text] of [
              ['level-up', '阿奴修行提升'],
              ['learn-magic', `阿奴练成${beePostWin.skill.label}`],
            ]) {
              const shown = (state) => observed(state, 'settlement').at(-1)?.screen.kind === kind
              await wait(
                (state) => shown(state) && performanceAge(state, 'settlement') >= 40,
                `native Reforge ${kind} page`,
              )
              if (capture.enabled)
                await capture.readable(text, true, async () => shown(await read(page)))
              await press('Enter', 'settlement')
            }
          }
          const returned = await wait(
            (state) =>
              ready(state) &&
              state.entity?.hidden &&
              observed(state, 'hidden').length === 1 &&
              state.handoff.some(({ stage }) => stage === 'world-ready'),
            'return to world after loot scripts',
            12_000,
          )
          assert(at(returned, stop))
          result.returned = facts(returned)
          await press(returnInput[0], 'world-control')
          result.control = facts(
            await wait((state) => state.run?.menuActive, 'world menu accepts input after victory'),
          )
          await press(returnInput[1], 'world-control')
          const end = await wait(
            (state) => ready(state) && !state.run.menuActive && at(state, stop),
            'world menu closes and control returns',
          )
          result.end = facts(end)
          if (!postWin)
            await wait(
              (state) => {
                const resumed = state.handoff.find(
                  ({ stage, alpha }) => stage === 'world-fade-in' && alpha === 0,
                )
                return (
                  resumed && observed(state, 'ambient').some(({ atMs }) => atMs >= resumed.atMs)
                )
              },
              'actual ten-mile ambience resumes after the map is fully bright',
              12_000,
            )
          assert.deepEqual(
            observed(end, 'notice').map(({ text }) => text),
            Array.from(
              { length: spec.grants.reduce((sum, count) => sum + count, 0) },
              () => honeycombText,
            ),
          )
          if (postBattle) {
            await seal()
            await postBattle({
              engine: 'reforge',
              page,
              newPage,
              baseURL,
              out,
              report,
              until,
              health,
              capture,
              result,
              postWin,
              prepareFresh: preparePage,
            })
          }
          if (capture.enabled)
            await capture.readable('探索画面', true, async () => ready(await read(page)))
          await capture.finish(page, {
            event: postBattle ? 'after-post-battle-save-and-load' : 'after-world-menu-round-trip',
            seed,
            scene,
            grid: stop,
          })
        },
      )
    }
  },
})

// Each settlement screen needs its own dwell before the next key.
function performanceAge(state, kind) {
  return state.now - observed(state, kind).at(-1)?.atMs
}
