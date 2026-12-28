import { fieldLeg } from './baihe-bridges-route.mjs'
import { playCapital, quay } from './capital-quay.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { askKey, point } from './yangzhou-visits.mjs'

export const cityStreet = [100, 1800, 1841, 105]
export const ferry = {
  fragment: '098',
  name: 'capital-ferry',
  entry: 'capital-ferry',
  start: quay.end,
  startEvent: quay.endEvent,
  endEvent: 'arrive-at-capital-street',
  track: 12,
  ranges: [[111, 2071, 2085], cityStreet.slice(0, 3)],
  maps: { s111: 'map-103', s100: 'map-105' },
  walks: [],
  visits: [],
  traceConfig: quay.traceConfig,
  readStart: fromSegment(quay),
  verifyStart: quay.verifyStart,
  freshFacing: 'left',
  freshStep: fieldLeg('street-readback', [34, 7], 'L1', [33, 7], 'ready', 's100'),
  pages: 19,
  actor: 'e2071',
  contacts: [['s111', 'e2071']],
  end: point('s100', 34, 7, 'left'),
}
export const runFerry = (args = process.argv.slice(2), live) =>
  playCapital(ferry, args, live, async ({ engine, press, advance, control, page }) => {
    // This slice starts on an interaction. Close the restore input phase first.
    await advance('hail', 0, 's111')
    await press(askKey(engine), 'ask e2071')
    await advance('dock', 10, 's111')
    await advance('arrival', 9, 's100')
    await control(ferry.end)
    // The last steps to the gate run after control returns. Do not save
    // or start the next route in the middle of the attendants' exit.
    await page.waitForFunction(
      () => {
        const { frames, worlds } = window.__palacePresentation.read()
        const last = frames.at(-1)
        const world = worlds[last?.world]
        return (
          last?.painted &&
          world?.scene === 's100' &&
          !world.cast.some((a) => ['e1805', 'e1806', 'e1807'].includes(a.id))
        )
      },
      undefined,
      { timeout: 6000 },
    )
  })
if (directStoryCommand(import.meta.url)) await runFerry()
