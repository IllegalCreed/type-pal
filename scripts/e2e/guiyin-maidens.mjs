import { fieldLeg } from './baihe-bridges-route.mjs'
import { residents, runHouseholds } from './baihe-revisit.mjs'
import { directStoryCommand } from './story-journey.mjs'

// L10869 / L10878 remain available after the Red King. Visit both houses
// on a fork of the village save, without replaying the market interactions.
export const maidens = {
  ...residents,
  fragment: '053-maidens',
  name: 'guiyin-maidens',
  entry: 'guiyin-maidens',
  endEvent: 'survivors-thanked',
  contacts: [
    ['s049', 807, 804],
    ['s051', 879, 874, 880],
  ],
  walks: [
    ...residents.walks.slice(0, 2),
    fieldLeg('meet-maiden', [80, -23], 'L11 U2 L1', [68, -25], 'ready', 's051'),
    fieldLeg('leave-maiden', [68, -25], 'D2 R13', [130, 48], 'ready', 's051', 's049'),
    fieldLeg('south-home', [130, 48], 'D8 L22 D6 L6', [88, 47], 'ready', 's049', 's051'),
    fieldLeg('meet-villager', [88, 47], 'L14 U3 L2', [72, 44], 'ready', 's051'),
  ],
  visits: [
    { leg: 2, owner: 879, pages: 2, first: 10869, last: 10877 },
    { leg: 5, owner: 880, pages: 2, first: 10878, last: 10885 },
  ],
  end: { scene: 's051', position: [72, 44], facing: 'left' },
  freshStep: fieldLeg('leave-villager', [72, 44], 'R1', [73, 44], 'ready', 's051'),
}
if (directStoryCommand(import.meta.url)) await runHouseholds(maidens, process.argv.slice(2))
