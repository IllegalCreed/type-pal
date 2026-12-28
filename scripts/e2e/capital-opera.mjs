import { approach, gateRooms, playCapital, readCapitalGate } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { capital } from './yangzhou-capital.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const stage = 's112'
const visits = [
  ['children', 2, 2106, 'right', 20945, 20962, 5],
  ['good-view', 3, 2105, 'up', 20942, 20944, 1],
  ['white-snake', 4, 2107, 'left', 20963, 20966, 1],
  ['audience', 5, 2108, 'left', 20967, 20972, 1],
  ['encounter', 6, 2110, 'left', 21577, 21591, 4],
  ['introduction', 6, 2110, 'left', 21592, 21614, 5],
  ['umbrella', 6, 2110, 'left', 21615, 21642, 6],
  ['chorus', 6, 2110, 'left', 21643, 21646, 1],
].map(([id, leg, owner, face, first, last, pages]) => ({
  id,
  scene: stage,
  leg,
  owner,
  face,
  first,
  last,
  pages,
}))

// The four verses have separate returns to control. The opening and third
// verse each contain a fifth body line that must receive a fresh page.
export const opera = {
  ...branch(capital, {
    fragment: '097-opera',
    name: 'capital-opera',
    endEvent: 'white-snake-chorus',
    track: 12,
    ranges: gateRooms,
    legs: [
      ...approach,
      ['face-children', 'U7 L29 D4 R1', [123, 64]],
      ['face-first-child', 'U2', [123, 62]],
      ['face-child', 'D4 L1', [122, 66]],
      ['face-audience', 'D1 L2', [120, 67]],
      ['face-stage', 'U1 L2 U2 L2 U1 L1', [115, 63]],
    ],
    visits,
    end: point(stage, 115, 63, 'left'),
    step: ['R1', [116, 63], 'right'],
  }),
  readStart: readCapitalGate,
  traceConfig: 'scripts/e2e/capital.config.mts',
}

export const runOpera = (args = process.argv.slice(2), live) => playCapital(opera, args, live)
if (directStoryCommand(import.meta.url)) await runOpera()
