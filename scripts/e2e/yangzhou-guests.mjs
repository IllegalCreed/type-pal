import { directStoryCommand } from './story-journey.mjs'
import { lodging } from './yangzhou-lodging.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

const room = 's097'
const hall = 's093'
export const guests = branch(lodging, {
  fragment: '067-guests',
  name: 'yangzhou-guests',
  endEvent: 'merchant-worries',
  end: point(room, 68, -20, 'left'),
  ranges: [
    [93, 1723, 1759, 86],
    [97, 1779, 1787, 90],
  ],
  legs: [
    ['enter-lady-room', 'R3 U3', [89, 69], 1729, room],
    ['face-lady', 'U12', [89, 57]],
    ['leave-lady-room', 'D13', [62, 8], 1781, hall],
    ['merchant-door', 'D1 R9 U1', [71, 8], 1751],
    ['enter-merchant-room', 'U2', [69, -15], 1728, room],
    ['face-merchant', 'U5 L1', [68, -20]],
  ],
  visits: [
    {
      id: 'lady-explains',
      scene: room,
      leg: 1,
      owner: 1784,
      returnFrame: 6,
      face: 'up',
      first: 13597,
      last: 13600,
      pages: 1,
    },
    {
      id: 'lady-dismisses',
      scene: room,
      leg: 1,
      owner: 1784,
      returnFrame: 6,
      face: 'up',
      first: 13601,
      last: 13602,
      pages: 1,
    },
    {
      id: 'merchant-stranded',
      scene: room,
      leg: 5,
      owner: 1782,
      face: 'left',
      first: 14047,
      last: 14050,
      pages: 1,
    },
    {
      id: 'merchant-worried',
      scene: room,
      leg: 5,
      owner: 1782,
      face: 'left',
      first: 14051,
      last: 14054,
      pages: 1,
    },
  ],
  step: ['D1', [68, -19], 'down'],
})

export function runGuests(args = process.argv.slice(2), live) {
  return playVisits(guests, args, live, {
    async afterLeg({ engine, control, press, page }, i) {
      if (i !== 3) return
      const at = point(hall, 71, 8, 'up')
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
  })
}
if (directStoryCommand(import.meta.url)) await runGuests()
