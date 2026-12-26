import { PASSAGE, PASSAGE_BATTLES, PASSAGE_END, PASSAGE_STEP } from './baihe-passage-route.mjs'
import { verifyCaveTraversal } from './suzhou-cave-walk.mjs'
import { fieldBoundary } from './suzhou-fixed-walk.mjs'

export const PASSAGE_GATES = [
  [944, 11114],
  [924, 9716],
  [1175, 11847],
  [1205, 11856],
]
export function passageWalk(r, story, fresh, source) {
  return verifyCaveTraversal(r, story, fresh, source, {
    ...PASSAGE_BATTLES,
    route: PASSAGE,
    freshStep: PASSAGE_STEP,
    terminal: PASSAGE_END,
    contacts: [
      [],
      [],
      [[1182, 88]],
      [
        [1213, 112],
        [1217, 194],
      ],
    ],
    gates: PASSAGE_GATES,
    entries: [
      [11107, true],
      [12506, true],
      [12510, true],
      [12512, true],
    ],
    boundary: fieldBoundary(PASSAGE_STEP, 'up'),
    lengths: [189, 70, 152, 271],
    triggerOwners: [],
  })
}
