import { hike, runHike } from './guiyin-hike.mjs'
import { maze } from './guiyin-maze.mjs'
import { directStoryCommand } from './story-journey.mjs'

// One step short of e1342. A fresh read must move away from the ambush,
// so neither opening the stone door nor starting the encounter is implicit.
export const hall = hike(maze, {
  fragment: '061',
  name: 'guiyin-hall',
  endEvent: 'before-ambush',
  music: 19,
  ranges: [['s067', 1339, 1356, 'map-073']],
  legs: [['approach-elder', 'L23 U25 L7 U32 R1', 's067', [103, 24]]],
  step: ['right', 'L1', [102, 24], 'left'],
  fights: {
    field: {},
    gameParty: [0, 1, 2],
    roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    encounters: [],
  },
})
export function runHall(args = process.argv.slice(2), live) {
  return runHike(hall, args, live)
}
if (directStoryCommand(import.meta.url)) await runHall()
