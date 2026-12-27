import { directStoryCommand } from './story-journey.mjs'
import { inn } from './yangzhou-inn.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

export const rooftopWindow = branch(inn, {
  fragment: '070',
  name: 'yangzhou-window',
  endEvent: 'night-patrol-entrance',
  track: 36,
  end: point('s087', 116, 95, 'left'),
  ranges: [
    [93, 1723, 1759, 86],
    [85, 1618, 1623, 92],
    [98, 1788, 1793, 91],
    [87, 1635, 1645, 81],
  ],
  legs: [
    ['open-window', 'D1 L2 U1', [53, 8], 1755],
    ['through-window', 'U2', [51, -6], 1724, 's085'],
    ['startle-animal', 'U6 L10 D2', [41, -10], 1622],
    ['animal-runs-back', 'D5 L15', [26, -5], 1622],
    ['western-stairs', 'L4', [53, 17], 1619, 's098'],
    ['reach-patrol', 'L10', [116, 95], 1788, 's087'],
  ],
  visits: [{ scene: 's093', owner: 1755, leg: 0, pages: 0, first: 13365, last: 13367 }],
  step: ['L1', [115, 95], 'left'],
})

// These contacts retire before the autonomous actor finishes. Waiting for
// the actual cursor avoids pushing through the first sighting or crossing a
// running animal on the stairs. The second completion persists on re-entry.
async function waitForAnimal(page, engine, second) {
  await page.waitForFunction(
    ({ game, second }) => {
      if (game) {
        const a = window.__tpgs.npcs.find((n) => n.id === 1622)
        return (
          a?.autoCursor?.ip === (second ? 13455 : 13450) &&
          a.triggerMode === (second ? 0 : 6) &&
          a.x === (second ? 1136 : 480) &&
          a.y === (second ? 360 : 144) &&
          (!second || a.scriptedFrame === 16)
        )
      }
      const s = window.__rfWorld.script
      const c = s.behaviors.entities.s085?.e1622?.auto?.cursor
      const p = s.entityPos.s085?.e1622
      return (
        c?.behavior === (second ? 'legacy-002' : 'legacy-001') &&
        c.at.kind === 'completed' &&
        p?.col === (second ? 58 : 24) &&
        p.row === (second ? -13 : -6)
      )
    },
    { game: engine === 'game', second },
    { timeout: 11000 },
  )
}

export function runWindow(args = process.argv.slice(2), live) {
  return playVisits(rooftopWindow, args, live, {
    async playLeg({ engine, control, press, page }, i) {
      if (i === 0) {
        const at = point('s093', 53, 8, 'up')
        await control(at)
        await press(askKey(engine), 'open e1755')
        await page.waitForFunction(
          (game) =>
            [1755, 1756].every((id) =>
              game
                ? window.__tpgs.npcs.find((n) => n.id === id)?.sState === 1
                : window.__rfWorld.script.entityState.s093?.[`e${id}`] === 1,
            ),
          engine === 'game',
          { timeout: 3000 },
        )
        await control(at)
      }
      if (i === 2 || i === 3) {
        await waitForAnimal(page, engine, i === 3)
        await control(rooftopWindow.walks[i].completion)
      }
      return true
    },
  })
}
if (directStoryCommand(import.meta.url)) await runWindow()
