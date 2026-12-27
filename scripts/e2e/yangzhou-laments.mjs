import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { pickup } from './yangzhou-pickup.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

// The mainline uses item 271 directly. This independent return tests the
// two manual stages, including the cursor reset at L14061, with no item use.
const room = 's097'
export const laments = branch(pickup, {
  fragment: '073-laments',
  name: 'yangzhou-laments',
  endEvent: 'theft-confirmed',
  end: point(room, 69, -18, 'up'),
  ranges: [
    [93, 1723, 1759, 86],
    [97, 1779, 1787, 90],
  ],
  legs: [
    ['merchant-stairs', 'U6 L13 D5 L8', [52, 27], 1730],
    ['merchant-door', 'L1 U3 R3 U15 R17 U1', [71, 8], 1751],
    ['enter-merchant-room', 'U2', [69, -15], 1728, room],
    ['ask-merchant', 'U3', [69, -18]],
  ],
  visits: [
    {
      id: 'lost-bundle',
      scene: room,
      leg: 3,
      owner: 1782,
      face: 'up',
      first: 14055,
      last: 14058,
      pages: 1,
    },
    {
      id: 'lost-fortune',
      scene: room,
      leg: 3,
      owner: 1782,
      face: 'up',
      first: 14059,
      last: 14061,
      pages: 1,
    },
    {
      id: 'bundle-again',
      scene: room,
      leg: 3,
      owner: 1782,
      face: 'up',
      first: 14055,
      last: 14058,
      pages: 1,
    },
  ],
  step: ['D1', [69, -17], 'down'],
})

export function runLaments(args = process.argv.slice(2), live) {
  return playVisits(laments, args, live, {
    async afterLeg({ engine, control, press, page }, i) {
      if (i !== 1) return
      const at = point('s093', 71, 8, 'up')
      await control(at)
      await press(askKey(engine), 'open e1751')
      await page.waitForFunction(
        (game) =>
          [1751, 1752].every((id) =>
            game
              ? window.__tpgs.npcs.find((n) => n.id === id)?.sState === 1
              : window.__rfWorld.script.entityState.s093?.[`e${id}`] === 1,
          ),
        engine === 'game',
        { timeout: 3000 },
      )
      await control(at)
    },
    check({ before, after }) {
      assert.equal(before.inventory['271'], 1)
      assert.deepEqual(before, after)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runLaments()
