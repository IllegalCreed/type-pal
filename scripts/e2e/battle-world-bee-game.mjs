import assert from 'node:assert/strict'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { withBattleCleanup } from './battle-page.mjs'
import { installBeeObserver } from './battle-world-bee-game-observer.mjs'
import { hpMp, verifyGameVictory } from './battle-world-bee-game-victory.mjs'
import { recordBeePage } from './battle-world-bee-page.mjs'
import {
  beePostWin,
  beeSources,
  beeWorldArguments,
  beePartyMember as party,
} from './battle-world-bee-scenario.mjs'
import { runBrowserJourney, sha256 } from './browser-journey.mjs'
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
const { scene, start, hold, stop, returnInput } = input
const plan = fixedRoutePlan('game', {
  id: 'bee-approach',
  scene,
  start,
  holds: hold,
  completion: { scene, position: stop, mode: 'ready' },
})
const ready = (s) => s?.scene === 7 && s.ready
const read = (page) => page.evaluate(() => globalThis.__beeGameRead?.())
const wait = (page, until, accept, label) => until(() => read(page), accept, label)
const startingHpMp = [roster[0].hp, roster[0].mp]
const recoveredHpMp = postWin ? [beePostWin.after.hp, beePostWin.after.mp] : [475, 405]

async function dismissBoot(page) {
  const reject = page.getByRole('button', { name: '拒绝', exact: true })
  if (await reject.isVisible()) await reject.click()
  const enter = page.locator('#boot-loading-enter-btn')
  if (await enter.isVisible()) await enter.click()
  const start = page.getByText('点击屏幕开始 / Click to start', { exact: true })
  if (await start.isVisible()) await start.click()
}

async function buildFixture(setup, baseURL, until) {
  await setup.goto(`${baseURL}/?skip-intro=1&dev-scene=6`)
  const initial = await until(
    async () => {
      await dismissBoot(setup)
      return read(setup)
    },
    ready,
    'canonical Game map 4 exploration boot',
    60_000,
  )
  assert.equal(initial.field, 12)
  assert.deepEqual(initial.npc, {
    position: [912, 1176],
    state: 1,
    vanishTime: 0,
    label: 'L_41142',
    cursor: null,
  })
  const baseline = await setup.evaluate(async () => {
    const { serializeSave } = await import('/src/tools/save-io.ts')
    return serializeSave(globalThis.__tpgs)
  })
  const fixture = JSON.parse(baseline)
  const [x, y] = plan.steps[0].from
  // This is an offline V1 fixture. Native scene entities and script cursors come from boot.
  fixture.gs.party = { x, y, facing: 'right' }
  fixture.gs.camera = { x: x - 160, y: y - 112 }
  fixture.gs.trail = Array.from({ length: 5 }, (_, i) => ({
    x: x - 16 * i,
    y: y - 8 * i,
    dir: 'right',
  }))
  fixture.gs.partyMembers = roster.map(({ role }) => role)
  const roles = fixture.gs.PlayerRolesRuntime
  for (const member of roster) {
    assert.equal(roles.rgwEquipment[3][member.role], escapeCase ? member.weapon : 192)
    roles.rgwEquipment[3][member.role] = member.weapon
    roles.rgwHP[member.role] = member.hp
    roles.rgwMP[member.role] = member.mp
  }
  if (postWin) {
    const { before, priorGrowth } = beePostWin
    const id = before.role
    assert.equal(roles.rgwLevel[id], party.level)
    assert.deepEqual([roles.rgwMaxHP[id], roles.rgwMaxMP[id]], [party.maxHP, party.maxMP])
    assert(!roles.rgwMagic.some((byRole) => byRole[id] === Number(beePostWin.skill.id)))
    roles.rgwLevel[id] = before.level
    roles.rgwMaxHP[id] = before.maxHP
    roles.rgwMaxMP[id] = before.maxMP
    roles.rgwAttackStrength[id] += priorGrowth.attack
    roles.rgwMagicStrength[id] += priorGrowth.magicAttack
    roles.rgwDefense[id] += priorGrowth.defense
    roles.rgwDexterity[id] += priorGrowth.speed
    roles.rgwFleeRate[id] += priorGrowth.luck
    fixture.gs.Exp.rgPrimaryExp[id].wLevel = before.level
    fixture.gs.Exp.rgPrimaryExp[id].wExp = before.exp
  }
  return { fixture, canonicalSha256: sha256(baseline) }
}

async function restore(page, baseURL, seed, fixture, press, until) {
  await page.goto(`${baseURL}/?q2WorldSeed=${seed}${escapeCase ? '&q2Escape=1' : ''}`)
  await until(
    async () => {
      await dismissBoot(page)
      const video = await page.evaluate(() => document.querySelector('video')?.currentSrc)
      if (video) {
        await press('Enter', 'restore', 'close title prelude')
        await until(
          () => page.evaluate(() => document.querySelector('video')?.currentSrc),
          (v) => v !== video,
          'title prelude closed',
        )
      }
      return read(page)
    },
    (state) => state?.menu?.kind === 'opening',
    'opening menu',
    60_000,
  )
  const readback = await page.evaluate(async (text) => {
    const { Save } = await import('/src/core/save/api.ts')
    const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
    if ((await Save.listSlots()).length !== 0) throw new Error('save slot already occupied')
    await Save.saveSlot(1, parseImportedSave(text))
    return serializeSave(await Save.loadSlot(1))
  }, JSON.stringify(fixture))
  assert.deepEqual(JSON.parse(readback), fixture)
  await press('ArrowDown', 'restore', 'select 旧的回忆')
  await wait(page, until, (s) => s.menu?.kind === 'opening' && s.menu.cursor === 1, 'load selected')
  await press('Enter', 'restore', 'open save slots')
  await wait(
    page,
    until,
    (s) => s.menu?.kind === 'save-slot' && s.menu.cursor === 0,
    'first slot selected',
  )
  await press('Enter', 'restore', 'load fixture in slot 1')
  const loaded = await wait(page, until, ready, 'title load restores Game s006')
  assert.deepEqual(loaded.grid, start)
  assert.deepEqual(
    loaded.party.map(({ id, hp, mp, weapon }) => ({ id, hp, mp, weapon })),
    roster.map(({ role: id, hp, mp, weapon }) => ({ id, hp, mp, weapon })),
  )
  assert.equal(loaded.loot, 0)
  return { loaded, slotReadback: sha256(`${readback}\n`) }
}

await runBrowserJourney({
  name: `q2-world-bee-game${suffix}`,
  packageName: '@type-pal/game',
  environment: { E2E: '1' },
  traceConfig: postBattleSave
    ? 'scripts/e2e/battle-world-save-game.config.mts'
    : 'scripts/e2e/battle-world-bee-game.config.mts',
  sources: [
    ...beeSources.game,
    ...(escapeCase
      ? ['data/extracted/sounds/45.wav', 'scripts/e2e/battle-world-escape-compare.mjs']
      : []),
    ...(postBattle ? ['scripts/e2e/battle-world-save.mjs'] : []),
    ...(postWin
      ? ['data/extracted/data/level-up-exp.json', 'data/extracted/data/level-up-magic.json']
      : []),
  ],
  arguments: ['--headless', ...(captureRequested ? ['--capture'] : [])],
  ...(postWin && { journeyTimeoutMs: 300_000 }),
  viewport: { width: 960, height: 720 },
  initScripts: [
    installCommittedRoutePlayback,
    `(${installBeeObserver})(${createSeedableRng}, ${createEvidenceRecorder})`,
  ],
  async journey({ newPage, baseURL, out, report, until, health, capture }) {
    Object.assign(report, {
      engine: 'game',
      fragment,
      input,
      cases: [],
    })
    const setup = await newPage('canonical-scene-baseline')
    const { fixture, canonicalSha256 } = await withBattleCleanup(
      'canonical-scene-baseline',
      () => buildFixture(setup, baseURL, until),
      () => setup.close(),
    )
    report.save = {
      ...(await writeEvidenceArtifact(out, 'game-input.json', fixture)),
      canonicalSha256,
    }
    report.predecessor = { kind: 'canonical-world-save-fixture', ...report.save }
    for (const spec of runs) {
      const { seed, label } = spec
      const result = { ...spec, actionRange: { start: report.actions.length } }
      report.cases.push(result)
      const page = await newPage(label)
      const record = (action) => report.actions.push(action)
      const press = (key, phase, reason) =>
        pressRecordedKey({
          keyboard: page.keyboard,
          action: canonicalInput({ context: label, phase, key, reason }),
          record,
        })
      const walk = (route, phase) =>
        replayCommittedRoute({
          page,
          route,
          health,
          onInput: (event) => record(canonicalInput({ ...event, context: label, phase })),
        })
      await recordBeePage(
        {
          page,
          out,
          capture,
          report,
          result,
          readTrace: (target) => target.evaluate(() => globalThis.__beeGameEvidence?.()),
        },
        async ({ evidence, seal }) => {
          const { loaded, slotReadback } = await restore(page, baseURL, seed, fixture, press, until)
          assert.equal(slotReadback, report.save.sha256)
          result.initial = loaded
          result.slotReadback = slotReadback
          await capture.arm(page, {
            event: 'before-world-movement',
            seed,
            scene,
            grid: loaded.grid,
          })
          await walk(plan, 'world-approach')
          const encounter = await wait(
            page,
            until,
            (s) => s?.battle?.phase === 'selectAction' && s.battle.ui === 'selectMove',
            'native Game bee battle command',
          )
          assert.deepEqual(
            [
              encounter.starts,
              encounter.team,
              encounter.field,
              encounter.resume.owner,
              encounter.resume.entry,
            ],
            [1, 4, 12, 154, 41143],
          )
          assert.deepEqual(encounter.grid, stop)
          assert.deepEqual(
            encounter.battle.enemies.map(({ id, hp }) => [id, hp]),
            [
              [403, 32],
              [403, 32],
            ],
          )
          assert.equal(encounter.battle.selection, 0)
          result.encounter = encounter
          if (escapeCase) {
            const { verifyWorldEscape } = await import('./battle-world-escape.mjs')
            await verifyWorldEscape({
              engine: 'game',
              result,
              page,
              read: () => read(page),
              until,
              press,
              capture,
              probe,
              walk,
              evidence,
            })
            return
          }
          result.role = await page.evaluate(async () => {
            const { getBattleResources } = await import(
              '/src/core/battle/battle-runtime-context.ts'
            )
            const {
              attackStrength,
              defense,
              magicStrength,
              dexterity,
              fleeRate,
              attackAll,
              spriteNumInBattle,
              attackSound,
              weaponSound,
              equipment,
            } = getBattleResources(globalThis.__tpgs).playerRoles.roles[4]
            return {
              attackStrength,
              defense,
              magicStrength,
              dexterity,
              fleeRate,
              attackAll,
              spriteNumInBattle,
              attackSound,
              weaponSound,
              equipment,
            }
          })
          assert.equal(result.role.attackAll, 1)
          await press('Space', 'battle', 'confirm normal group attack')
          const victory = await wait(
            page,
            until,
            (s) =>
              s?.battle?.settlement?.screen?.kind === 'exp-cash' &&
              s.battle.settlement.shownMs > 40,
            'actual deaths and victory settlement',
          )
          assert.deepEqual(
            victory.battle.enemies.map(({ hp, defeated }) => [hp, defeated]),
            [
              [0, true],
              [0, true],
            ],
          )
          assert.deepEqual(victory.battle.settlement.screen, {
            kind: 'exp-cash',
            expGained: 4,
            cashGained: 4,
            isBoss: false,
          })
          assert.deepEqual(hpMp(victory), postWin ? recoveredHpMp : startingHpMp)
          result.victory = victory
          if (capture.enabled)
            await capture.readable(
              '获得经验值 4，打败敌人得 4 文钱',
              true,
              async () => (await read(page)).battle?.settlement?.screen?.kind === 'exp-cash',
            )
          await press('Space', 'settlement', 'confirm earned experience and cash screen')
          if (postWin) {
            for (const [kind, text] of [
              ['level-up', '阿奴修行提升'],
              ['learn-magic', `阿奴练成${beePostWin.skill.label}`],
            ]) {
              const shown = (s) =>
                s?.battle?.settlement?.screen?.kind === kind && s.battle.settlement.shownMs > 40
              await wait(page, until, shown, `native Game ${kind} page`)
              if (capture.enabled)
                await capture.readable(text, true, async () => shown(await read(page)))
              await press('Space', 'settlement', `confirm ${kind} page`)
            }
          }
          const returned = await wait(
            page,
            until,
            (s) => ready(s) && s.npc?.state === -1,
            'same world ready with hidden bee',
          )
          assert.deepEqual(returned.grid, stop)
          assert.deepEqual(hpMp(returned), recoveredHpMp)
          assert.equal(returned.cash - loaded.cash, 4)
          assert.equal(returned.battle, null)
          result.returned = returned
          await press(returnInput[0], 'world-control', 'open world menu after victory')
          result.control = await wait(
            page,
            until,
            (state) => state?.menu?.kind === 'in-game',
            'world menu accepts input after victory',
          )
          await press(returnInput[1], 'world-control', 'close world menu')
          result.end = await until(
            () => page.evaluate(() => globalThis.__beeGameLastFrame()),
            (frame) => ready(frame) && frame.grid[0] === stop[0] && frame.grid[1] === stop[1],
            'rendered world after closing menu',
          )
          if (!postWin)
            await until(
              () =>
                page.evaluate(() => {
                  const { ambient, handoff } = globalThis.__beeGameEvidence().native
                  const resumed = handoff.find(({ stage }) => stage === 'world-ready')
                  return resumed && ambient.some(({ atMs }) => atMs >= resumed.atMs)
                }),
              Boolean,
              'actual ten-mile ambience resumes after the world menu closes',
              12_000,
            )
          result.milestones = verifyGameVictory(await seal(), result, plan, {
            postWin,
            startingHpMp,
            recoveredHpMp,
          })
          if (postBattle) {
            await postBattle({
              engine: 'game',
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
            })
          }
          if (capture.enabled)
            await capture.readable('探索画面', true, async () => ready(await read(page)))
          await capture.finish(page, {
            event: postBattle ? 'after-post-battle-save-and-load' : 'after-world-menu-round-trip',
            seed,
            scene,
            grid: result.end.grid,
          })
        },
      )
    }
  },
})
