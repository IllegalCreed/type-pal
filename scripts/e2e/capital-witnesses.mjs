import { playCapital } from './capital-quay.mjs'
import { estate, leaveEstate } from './capital-rumor.mjs'
import { sleep } from './capital-sleep.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const priest = point('s135', 38, 16, 'left')
const visits = [
  ['sleeping-servant', 0, 's108', 2007, 19982, 19984, 1, 'left'],
  ['fragrance', 6, 's100', 1811, 19857, 19864, 2, 'up', 'legacy-001'],
  ['fleeing-priest', 7, 's100', 1812, 19865, 19868, 1, 'down', 'legacy-001'],
  ['guard-orders', 7, 's100', 1812, 19869, 19872, 1, 'down', 'legacy-001', 'guard-orders'],
  ['drowned-drunk', 8, 's100', 1835, 20345, 20348, 1, 'down'],
  ['smells-of-wine', 9, 's100', 1836, 20349, 20351, 1, 'right'],
  ['stay-away', 9, 's100', 1836, 20352, 20354, 1, 'right', 'default', 'legacy-002'],
  ['river-child', 10, 's100', 1834, 20340, 20344, 1, 'down'],
  ['refund', 12, 's135', 2326, 19668, 19678, 3, 'left'],
  ['refused', 12, 's135', 2326, 19679, 19682, 1, 'left', 'default', 'legacy-002'],
].map(
  ([id, leg, scene, owner, first, last, pages, face, behavior = 'default', stage = 'initial']) => ({
    id,
    leg,
    scene,
    owner,
    first,
    last,
    pages,
    face,
    ...(id === 'smells-of-wine' ? { returnFrame: 0 } : {}),
    behavior,
    stage,
  }),
)
// This detour deliberately leaves the man in the river. Rescue removes
// the witnesses. Neither conversation with the Taoist returns the fee.
export const witnesses = {
  ...branch(sleep, {
    fragment: '113-witnesses',
    name: 'capital-witnesses',
    endEvent: 'refund-refused',
    track: 32,
    ranges: [...estate, [135, 2322, 2326, 122]],
    legs: [
      ['bedchamber-door', 'R2 D13 L1', [101, 56]],
      ['leave-garden', 'D14 R11 D26 R26', [113, 70], 1997, 's116'],
      ...leaveEstate,
      ['fragrant-gate', 'L2 U1', [31, 5]],
      ['other-guard', 'D1', [31, 6]],
      ['river-guard', 'R2 D8', [33, 14]],
      ['other-witness', 'R2', [35, 14]],
      ['summons', 'D1 R6 D1', [41, 16]],
      ['enter-forge', 'U5 R55 U4', [42, 17], 1821, 's135'],
      ['meet-taoist', 'U1 L4', priest.position],
    ],
    visits,
    end: priest,
    step: ['R1', [39, 16], 'right'],
  }),
  actor: 'e2326',
}
export const runWitnesses = (args = process.argv.slice(2), live) =>
  playCapital(witnesses, args, live)
if (directStoryCommand(import.meta.url)) await runWitnesses()
