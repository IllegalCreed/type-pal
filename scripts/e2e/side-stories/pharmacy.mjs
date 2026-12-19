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
  const exit = SUZHOU_ROUTE.village
  const threshold = [136, 73]
  const innDoor = {
    ...exit,
    id: 'approach-inn-door',
    holds: exit.holds.slice(0, -2),
    completion: { scene: exit.scene, position: threshold, mode: 'ready' },
  }
  const leaveInn = { ...exit, start: threshold, holds: exit.holds.slice(-2) }
  const hill = NIGHT_CASES.story.route.at(-1)
  const villagePath = sideLeg(
    'return-to-the-village-path',
    village,
    [95, 19],
    [['U', 2]],
    village,
    [95, 17],
  )
  const approach = sideLeg(
    'approach-the-hillside-encounter',
    hillside,
    [175, 63],
    [
      ['L', 22],
      ['U', 7],
    ],
    hillside,
    contact,
  )
  const retreat = sideLeg(
    'leave-the-hillside',
    hillside,
    contact,
    [
      ['D', 7],
      ['R', 24],
    ],
    village,
    [93, 79],
  )
  const door = sideLeg(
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
  )
  const enter = sideLeg(
    'enter-the-open-pharmacy',
    village,
    [137, 59],
    [['L', 1]],
    pharmacy,
    [127, 65],
  )
  const counter = sideLeg(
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
  )

  return {
    walks: [
      SUZHOU_ROUTE.approachLinger,
      SUZHOU_ROUTE.leaveRoom,
      innDoor,
      leaveInn,
      villagePath,
      hill,
      approach,
      retreat,
      door,
      enter,
      counter,
    ],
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
      await walk(innDoor)
      await walk(leaveInn, engine === 'game' ? { standingGait: 2 } : undefined)
      await speak('departure-on-the-village-road', null, ['我自由了'])
      const rested = await observeParty('after-the-authored-departure-heal')
      assert(rested.active.every(fullHealth))

      await walk(villagePath)
      await walk(hill)
      await walk(approach)
      await takeAHit(contact)
      const injured = await observeParty('after-fleeing-a-real-hillside-encounter')
      assert(injured.active.some(({ hp, maxHP }) => hp > 0 && hp < maxHP))
      assert.equal(injured.cash, rested.cash)
      assert.deepEqual(injured.items, rested.items)
      await walk(retreat)
      await walk(door)
      await waitHidden(103)
      await waitHidden(104)
      await walk(enter)
      await walk(counter)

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
