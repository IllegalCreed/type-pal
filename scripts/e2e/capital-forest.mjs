import { butterfly } from './capital-butterfly.mjs'
import { hike, runHike } from './guiyin-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'

// L41743–62 are ordinary encounters. The contact at L21672 is a
// separate story sequence and must never enter this list.
const stats = {
  411: [586, 7, 42],
  412: [625, 13, 40],
  508: [700, 38, 50],
  514: [500, 23, 45],
}
const rosters = {
  139: [411],
  141: [411, 411, 411],
  142: [412, 412, 412],
  143: [508, 508, 508],
  144: [514],
  145: [514, 514],
  146: [412, 514, 412],
  147: [508, 514, 508],
  148: [412, 508, 412],
}
const lineup = [139, 143, 145, 148, 146, 147, 141, 145, 142, 144]
export const spiderFights = {
  field: { 139: 11 },
  fightTrack: 39,
  roles: ['lin-yueru', 'li-xiaoyao'],
  gameParty: [2, 0],
  encounters: lineup.map((team, i) => {
    const ids = rosters[team]
    const sum = (k) => ids.reduce((total, id) => total + stats[id][k], 0)
    return [
      139,
      2348 + i,
      41743 + 2 * (team - 139),
      team,
      ids.map((id) => [id, stats[id][0]]),
      sum(1),
      sum(2),
    ]
  }),
}
export const forest = {
  // The final stride can release control before either idle frame is drawn.
  terminalFrames: [
    ['party', 3],
    ['party-member-1', 3],
  ],
  pages: 0,
  ...hike(butterfly, {
    fragment: '118',
    name: 'capital-forest',
    endEvent: 'before-spider-ambush',
    music: 32,
    ranges: [
      ['s108', 1995, 2034, 'map-108'],
      ['s117', 2151, 2159, 'map-109'],
      ['s139', 2344, 2370, 'map-129'],
    ],
    legs: [
      ['leave-flower-beds', 'L10 U39', 's117', [125, 109]],
      ['enter-spider-forest', 'L3 U22', 's139', [128, 98]],
      [
        'through-forest',
        'U23 R21 U15 L2 U9 L10 U6 L11 U5 L24 D1 L3 D4 L5 D4 L13 U12 L6 U6 L5',
        's139',
        [70, 31],
      ],
    ],
    step: ['left', 'R1', [71, 31], 'right'],
    fights: spiderFights,
  }),
}
export const runForest = (args = process.argv.slice(2), live) => runHike(forest, args, live)
if (directStoryCommand(import.meta.url)) await runForest()
