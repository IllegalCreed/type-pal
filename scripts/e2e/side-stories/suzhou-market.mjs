import assert from 'node:assert/strict'
import { readTravelKit } from '../suzhou-arrival-menu.mjs'

const street = 's023'
const entrance = [95, 41]
const child = [88, 25]
const stall = [87, 23]
const sweets = [90, 29]
const corner = [89, 22]

function transactions({ report, page, engine, recording, press, until, control, now }) {
  const kit = () => readTravelKit(page, engine)
  const record = async (phase, money, cake, fruit, egg) => {
    const { inventory, money: cash } = await kit()
    const food = [76, 80, 78].map((id) => inventory[id] ?? 0)
    assert.deepEqual([cash, ...food], [money, cake, fruit, egg], phase)
    report.market.push({ phase, money: cash, food, inventory, atMs: await now() })
  }
  const show = async ({ atMs }) => {
    if (recording) await page.waitForFunction((time) => performance.now() >= time, atMs + 450)
  }
  const purchase = async (initial) => {
    const select = async (key, cursor, phase = 'list', yes = false) => {
      const before = await now()
      await press(key, `buy list row ${cursor + 1} → ${phase}`)
      const seen = await until(
        () => page.evaluate(() => window.__sideStoryUi.readShop()),
        (s) =>
          s.atMs > before &&
          s.cursor === cursor &&
          s.phase === phase &&
          (phase === 'list' || s.confirmYes === yes),
        `native shop row ${cursor + 1} ${phase} ${yes}`,
      )
      report.purchases.push(seen)
      return seen
    }
    assert.deepEqual(
      [initial.cursor, initial.phase, initial.products],
      [0, 'list', ['93', '86', '78', '92', '76']],
    )
    await show(initial)
    for (const row of [2, 4]) {
      await select('ArrowDown', row - 1)
      await show(await select('ArrowDown', row))
      await select('Enter', row, 'confirm')
      await show(await select('ArrowRight', row, 'confirm', true))
      await show(await select('Enter', row))
      if (row === 2) await record('egg', 2043, 0, 0, 1)
      else await record('cake', 1943, 1, 0, 1)
    }
  }
  const accept = async () => {
    const choice = () => page.evaluate(() => window.__sideStoryUi.readChoice())
    const prompt = '买糖葫芦吗'
    // L_7568 opens the confirmation directly. An extra key would hide a script defect.
    const no = await until(choice, (v) => v.id && v.selectedYes === false, 'default No')
    await show(no)
    await press('ArrowRight', 'select Yes')
    const yes = await until(choice, (v) => v.id === no.id && v.selectedYes, 'drawn Yes')
    await show(yes)
    report.choices.push({ scene: street, prompt, default: no, yes, questionAck: false })
    await press('Enter', 'buy one candied fruit')
    return control()
  }
  report.market = []
  report.purchases = []
  return { record, purchase, accept }
}

export function suzhouBranches(leg) {
  const start = { scene: 's022', position: [95, 67], facing: 'up' }
  const cross = leg('cross-city', start.scene, start.position, [['U', 26]], street, entrance)
  const local = (id, from, holds, to) => leg(id, street, from, holds, street, to)
  const base = { preceding: '026', scenes: [start.scene, street], suzhou: true, start }
  return {
    '027-market': {
      ...base,
      shopId: 4,
      async play(api) {
        const { walk, interact, shop, speak } = api
        const { record, purchase, accept } = transactions(api)
        await record('start', 2083, 0, 0, 0)
        await walk(cross)
        await walk(
          local(
            'find-hungry-child',
            entrance,
            [
              ['U', 16],
              ['L', 7],
            ],
            child,
          ),
        )
        await interact('empty-bag', 427, ['肚子好饿'])
        await record('empty-bag', 2083, 0, 0, 0)
        await walk(
          local(
            'approach-food-stall',
            child,
            [
              ['U', 1],
              ['L', 1],
              ['U', 1],
            ],
            stall,
          ),
        )
        await shop(
          'food-stall',
          426,
          ['最近咱们', '说起上回', '我不该说这些的', '俩位要买什么吗'],
          purchase,
        )
        await walk(
          local(
            'approach-fruit-vendor',
            stall,
            [
              ['D', 1],
              ['R', 4],
              ['D', 5],
              ['L', 1],
            ],
            sweets,
          ),
        )
        await speak('candied-fruit', 437, [], { start: true, finish: accept })
        await record('candied-fruit', 1923, 1, 1, 1)
        await walk(
          local(
            'return-to-child',
            sweets,
            [
              ['U', 4],
              ['L', 2],
            ],
            child,
          ),
        )
        await interact('give-cake', 427, ['姊姊', '真的那么饿啊'])
        await record('give-cake', 1923, 0, 1, 1)
        await interact('give-fruit', 427, ['好想吃糖葫芦', '还不够'])
        await record('give-fruit', 1923, 0, 0, 1)
        await interact('give-egg', 427, ['还想吃茶叶蛋', '还不够啊'])
        await record('give-egg', 1923, 0, 0, 0)
        await interact('still-hungry', 427, ['肚子好饿'])
        await record('still-hungry', 1923, 0, 0, 0)
      },
      fresh: local('market-readback', child, [['R', 1]], [89, 25]),
    },
    '027-errand': {
      ...base,
      async play({ walk, interact }) {
        await walk(cross)
        await walk(
          local(
            'wait-at-corner',
            entrance,
            [
              ['U', 13],
              ['L', 6],
              ['U', 6],
            ],
            corner,
          ),
        )
        await interact(
          'grocery-list',
          429,
          ['两斤猪肉', '念念有词', '我娘叫我', '真是对不起'],
          [[89, 21]],
        )
        await interact('reversed-weights', 429, ['四两猪肉'], [[89, 21]])
      },
      fresh: local('errand-readback', corner, [['R', 1]], [90, 22]),
    },
  }
}
