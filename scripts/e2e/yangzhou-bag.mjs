import assert from 'node:assert/strict'
import { fieldLeg } from './baihe-bridges-route.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'

export const bagMerchant = { scene: 's097', position: [69, -18], facing: 'up' }
export const bagReturned = { ...bagMerchant, facing: 'down' }
export const useBag = 'return the cloth bundle to the antiques merchant'
export const bagDialogue = 'return-bundle'
export const bagSources = [
  'data/extracted/data/items.json',
  'data/extracted/data/scene/89.json',
  'projects/pal/content/scenes/s089.json',
]
export const bagObserver = (observation) => `${observation};(${installTravelDrawWitness})()`

// From the inn entrance. The stairs move the party nine columns before the
// second walk begins. The bedroom touch point is one tile short of its icon.
export const merchantWalks = [
  fieldLeg('climb-back-upstairs', [82, 31], 'U6 L13 D5 L8', [52, 27], 'ready', 's093'),
  fieldLeg('merchant-room-door', [52, 27], 'L1 U3 R3 U15 R17 U1', [71, 8], 'ready', 's093'),
  fieldLeg('enter-merchant-room', [71, 8], 'U2', [69, -15], 'ready', 's093', 's097'),
  fieldLeg('face-merchant', [69, -15], 'U3', [69, -18], 'ready', 's097'),
]
export const merchantExitStep = fieldLeg(
  'leave-merchant',
  [69, -18],
  'D1',
  [69, -17],
  'ready',
  's097',
)

export async function visitMerchant(ctx) {
  const { engine, page, walk, control, press } = ctx
  const [stairs, door, enter, meet] = merchantWalks
  await walk(stairs)
  await walk(door)
  await control({ ...door.completion, facing: 'up' })
  await press(engine === 'game' ? 'Space' : 'Enter', 'open both leaves of the merchant room door')
  await page.waitForFunction(
    (game) =>
      [1751, 1752].every((n) =>
        game
          ? window.__tpgs.npcs.find((q) => q.id === n)?.sState === 1
          : window.__rfWorld.script.entityState.s093?.[`e${n}`] === 1,
      ),
    engine === 'game',
    { timeout: 3000 },
  )
  await control({ ...door.completion, facing: 'up' })
  await walk(enter)
  await walk(meet)
  await giveBag(ctx)
}

export async function giveBag({ engine, page, control, press, until, report, capture, advance }) {
  const game = engine === 'game'
  await control(bagMerchant)
  const before = await readTravelKit(page, engine)
  assert.equal(before.inventory['271'], 1)
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    item: '271',
    panel: 'use',
    record: (q) => inputs.push(q),
  })
  await page.waitForFunction(
    (cursor) => {
      const draw = window.__readTravelDraw()
      return (
        draw?.item === '271' &&
        draw.panel === 'use' &&
        draw.phase === 'list' &&
        draw.cursor === cursor
      )
    },
    selected.cursor,
    { timeout: 3000 },
  )
  const marker = await page.evaluate(() => window.__readTravelDraw())
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  const item = { before, inputs, selected, marker }
  report.bag = item
  await press('Enter', useBag)
  await page.waitForFunction(
    (game) => (game ? !window.__tpgs.menuStack.length : !window.__observeTravelMenu().active),
    game,
    { timeout: 5000 },
  )
  item.closed = await readTravelMenu(page, engine)
  // L39717 returns to the scene. The contact it armed launches L14063.
  // A second search would invalidate the use-item route.
  await advance(bagDialogue, 11)
  await control(bagReturned)
  item.after = await readTravelKit(page, engine)
  assert.equal(item.after.inventory['271'] ?? 0, 0)
}
