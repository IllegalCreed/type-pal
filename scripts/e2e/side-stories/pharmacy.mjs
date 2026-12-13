import assert from 'node:assert/strict'
import { NIGHT_CASES } from '../night-exit-route.mjs'
import { SUZHOU_ROUTE, SUZHOU_START } from '../suzhou-arrival-route.mjs'

const village = 's004'
const hillside = 's006'
const pharmacy = 's010'
const contact = [153, 56]
const doctor = [115, 66]
const treatmentPages = ['你们俩怎么受伤啦', '以後有需要尽管来找我']
const shopPages = ['我说小李子呀', '自己随便挑吧']
const fullHealth = ({ hp, maxHP }) => hp === maxHP

export function departurePharmacyRoute(sideLeg) {
  return {
    preceding: '023',
    scenes: ['s002', 's003', village, hillside, pharmacy],
    shopId: 1,
    start: SUZHOU_START,
    fresh: sideLeg('pharmacy-fresh-control', pharmacy, doctor, [['D', 1]], pharmacy, [115, 67]),
    async play({ engine, walk, interact, speak, shop, waitHidden, pharmacy: observation }) {
      const { observeParty, takeAHit, forbidShop } = observation
      const origin = await observeParty('023-native-terminal-reopened')
      assert.deepEqual(
        origin.active.map(({ id }) => id),
        ['li-xiaoyao'],
      )
      assert(origin.active.every(fullHealth))
      assert.deepEqual(origin.lingerOutsideParty, { id: 'zhao-linger', hp: 185, maxHP: 240 })
      assert.equal(origin.doctorTrigger, engine === 'game' ? 'L_3308' : 'legacy-003')

      await walk(SUZHOU_ROUTE.approachLinger)
      await interact('invite-linger-normally', 37, ['咱们走吧', '嗯'])
      const joined = await observeParty('after-linger-has-actually-joined')
      assert.deepEqual(
        joined.active.map(({ id }) => id),
        ['li-xiaoyao', 'zhao-linger'],
      )
      assert.deepEqual([joined.active[1].hp, joined.active[1].maxHP], [185, 240])
      await walk(SUZHOU_ROUTE.leaveRoom)
      const exit = SUZHOU_ROUTE.village
      const threshold = [136, 73]
      await walk({
        ...exit,
        id: 'approach-inn-door',
        holds: exit.holds.slice(0, -2),
        completion: { scene: exit.scene, position: threshold, mode: 'ready' },
      })
      await walk(
        { ...exit, start: threshold, holds: exit.holds.slice(-2) },
        engine === 'game' ? { standingGait: 2 } : undefined,
      )
      await speak('departure-on-the-village-road', null, ['我自由了'])
      const rested = await observeParty('after-the-authored-departure-heal')
      assert(rested.active.every(fullHealth))

      await walk(
        sideLeg('return-to-the-village-path', village, [95, 19], [['U', 2]], village, [95, 17]),
      )
      await walk(NIGHT_CASES.story.route.at(-1))
      await walk(
        sideLeg(
          'approach-the-hillside-encounter',
          hillside,
          [175, 63],
          [
            ['L', 22],
            ['U', 7],
          ],
          hillside,
          contact,
        ),
      )
      await takeAHit(contact)
      const injured = await observeParty('after-fleeing-a-real-hillside-encounter')
      assert(injured.active.some(({ hp, maxHP }) => hp > 0 && hp < maxHP))
      assert.equal(injured.cash, rested.cash)
      assert.deepEqual(injured.items, rested.items)
      await walk(
        sideLeg(
          'leave-the-hillside',
          hillside,
          contact,
          [
            ['D', 7],
            ['R', 24],
          ],
          village,
          [93, 79],
        ),
      )
      await walk(
        sideLeg(
          'walk-to-the-open-pharmacy-door',
          village,
          [93, 79],
          [
            ['R', 47],
            ['U', 20],
            ['L', 3],
          ],
          village,
          [137, 59],
        ),
      )
      await waitHidden(103)
      await waitHidden(104)
      await walk(
        sideLeg('enter-the-open-pharmacy', village, [137, 59], [['L', 1]], pharmacy, [127, 65]),
      )
      await walk(
        sideLeg(
          'approach-hong-the-physician',
          pharmacy,
          [127, 65],
          [
            ['D', 1],
            ['L', 1],
            ['D', 1],
            ['L', 11],
            ['U', 1],
          ],
          pharmacy,
          doctor,
        ),
      )

      const arrived = await observeParty('at-hong-before-first-interaction')
      assert.deepEqual(arrived.active, injured.active)
      assert.equal(arrived.doctorTrigger, origin.doctorTrigger)
      await interact('hong-treats-the-wounded-party', 191, treatmentPages)
      await forbidShop()
      const healed = await observeParty('after-hong-treatment-before-repeat-interaction')
      assert.deepEqual(healed.active, rested.active)
      assert.equal(healed.doctorTrigger, origin.doctorTrigger)
      assert.equal(healed.cash, arrived.cash)
      assert.deepEqual(healed.items, arrived.items)

      await shop('hong-opens-shop-when-both-are-healthy', 191, shopPages)
      const closed = await observeParty('after-closing-the-native-shop')
      assert.deepEqual(closed.active, healed.active)
      assert.equal(closed.cash, healed.cash)
      assert.deepEqual(closed.items, healed.items)
      assert.equal(closed.doctorTrigger, origin.doctorTrigger)
    },
  }
}

export function createPharmacyObservation({
  engine,
  page,
  until,
  control,
  press,
  report,
  setPhase,
  getScene,
  at,
}) {
  const game = engine === 'game'
  report.partyHealth = []
  const observeParty = async (label) => {
    await control()
    const view = await page.evaluate((game) => {
      const roles = ['li-xiaoyao', 'zhao-linger']
      if (game) {
        const gs = window.__tpgs
        const raw = gs.PlayerRolesRuntime
        const state = (i) => ({
          id: roles[i],
          hp: raw.rgwHP[i],
          maxHP: raw.rgwMaxHP[i],
          mp: raw.rgwMP[i],
          maxMP: raw.rgwMaxMP[i],
        })
        const active = gs.partyMembers.map(state)
        const linger = state(1)
        return {
          atMs: performance.now(),
          active,
          lingerOutsideParty: gs.partyMembers.includes(1)
            ? null
            : { id: linger.id, hp: linger.hp, maxHP: linger.maxHP },
          doctorTrigger: gs.allEventObjects.find(({ id }) => id === 191)?.triggerLabel ?? null,
          cash: gs.dwCash,
          items: gs.inventory
            .filter(({ count }) => count > 0)
            .map(({ itemId, count }) => [String(itemId), count])
            .sort(([a], [b]) => a.localeCompare(b)),
        }
      }
      const { party, reserve, script, money, inventory } = window.__rfWorld
      const active = party.map(({ id, hp, maxHP, mp, maxMP }) => ({ id, hp, maxHP, mp, maxMP }))
      const linger = reserve.find(({ id }) => id === 'zhao-linger')
      return {
        atMs: performance.now(),
        active,
        lingerOutsideParty: linger ? { id: linger.id, hp: linger.hp, maxHP: linger.maxHP } : null,
        doctorTrigger: script.behaviors.entities.s010?.e191?.trigger?.selection?.value ?? null,
        cash: money,
        items: inventory
          .filter(({ count }) => count > 0)
          .map(({ itemId, count }) => [String(itemId), count])
          .sort(([a], [b]) => a.localeCompare(b)),
      }
    }, game)
    report.partyHealth.push({ label, scene: getScene(), atMs: view.atMs, ...view })
    return view
  }
  const forbidShop = async () => {
    assert.equal(
      await page.evaluate(() => window.__sideStoryUi.readShop() ?? null),
      null,
      'no shop may draw during treatment',
    )
  }
  const takeAHit = async (position) => {
    setPhase('natural-hillside-encounter-to-produce-injury')
    const read = () =>
      page.evaluate(async (game) => {
        if (game) {
          const gs = window.__tpgs
          const battle = gs.battleState
          const roles =
            battle &&
            (await import('/src/core/battle/battle-runtime-context.ts')).getBattleResources(gs)
              ?.playerRoles.roles
          const enemy = gs.npcs.find(({ id }) => id === 150)
          return {
            atMs: performance.now(),
            ready: window.__routeGameReadiness(gs).routeReady,
            starts: window.__battleStartCount ?? 0,
            team: window.__lastBattleEnemyTeam ?? null,
            owner: gs.postBattleResume?.triggerOwnerId ?? null,
            cooldown: enemy?.sVanishTime ?? null,
            battle: battle && {
              phase: battle.phase,
              round: battle.turn,
              slot: battle.selectingPlayerIdx,
              menu:
                battle.phase === 'selectAction' &&
                battle.uiState === 'selectMove' &&
                battle.menuState === 'main',
              enemies: battle.enemies.map(({ objectId }) => objectId),
              hp: gs.partyMembers.map((id) => [roles[id].hp, roles[id].maxHP]),
            },
          }
        }
        const runtime = window.__tpObserve.readRuntime()
        const session = runtime.battleActive ? window.__rfBattle : null
        const world = window.__rfWorld
        const phase = session?.debugReadiness().phase
        return {
          atMs: performance.now(),
          ready:
            !runtime.battleActive &&
            !window.__tpE2e.dumpMotionState().hostileBusy &&
            !runtime.scriptRunning &&
            !runtime.presentationBusy,
          starts: null,
          team: null,
          owner: null,
          cooldown: world.entityLifecycles?.s006?.e150?.remainingTicks ?? null,
          battle: session && {
            phase,
            round: session.state.turn,
            slot: session.nextSelecting(),
            menu: phase === 'menu',
            enemies: session.enemySlotDefs().map(({ id }) => id),
            hp: session
              .debugPlayers()
              .map(({ roleId, hp }) => [hp, world.party.find(({ id }) => id === roleId)?.maxHP]),
          },
        }
      }, game)
    const menus = new Set()
    const start = await until(
      read,
      ({ battle }) => battle?.menu,
      'actual hillside battle menu',
      15_000,
    )
    if (game) assert.deepEqual([start.starts, start.team, start.owner], [1, 1, 150])
    report.injuryBattle = { start, actions: [] }
    for (;;) {
      const state = await until(
        read,
        ({ ready, battle }) =>
          ready || (battle?.menu && !menus.has(`${battle.round}:${battle.slot}`)),
        'the next real battle menu or return to the hillside',
        20_000,
      )
      if (state.ready) {
        report.injuryBattle.end = state
        break
      }
      const { battle } = state
      assert(battle.round < 8, 'ordinary retreat did not complete within eight rounds')
      assert(
        battle.hp.every(([hp]) => hp > 0),
        'encounter incapacitated a party member',
      )
      const damaged = battle.hp.some(([hp, maxHP]) => hp < maxHP)
      const key = damaged ? 'KeyQ' : 'KeyD'
      menus.add(`${battle.round}:${battle.slot}`)
      report.injuryBattle.actions.push({ key, ...state })
      await press(
        key,
        damaged ? 'retreat after a documented enemy hit' : 'defend and let the enemy act',
      )
    }
    assert(
      report.injuryBattle.actions.some(({ key }) => key === 'KeyD'),
      'a natural enemy round must provide the injury',
    )
    assert(
      report.injuryBattle.actions.some(({ key }) => key === 'KeyQ'),
      'normal retreat must be requested',
    )
    const returned = await control()
    assert(at(returned, { scene: 's006', position }), 'return to the actual contact tile')
    const end = report.injuryBattle.end
    if (game) assert.equal(end.starts, 1, 'no second encounter was accepted')
    assert(game ? end.cooldown < 0 : end.cooldown > 0, 'retreat marks the actual hostile suspended')
  }
  return { observeParty, forbidShop, takeAHit }
}
