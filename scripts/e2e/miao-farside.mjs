import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { twig } from './miao-twig.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const entry = 'miao-farside'
export const nestRange = [185, 3043, 3129, 152]
export const farSide = {
  ...branch(twig, {
    fragment: '176',
    name: entry,
    endEvent: 'far-canopy',
    track: 70,
    ranges: [canopyRange, nestRange],
    visits: [],
    legs: [['cross-to-the-nest', 'L2 D4 L3', [113, 56], 3297, 's185']],
    end: point('s185', 113, 56, 'left'),
    step: ['L1', [112, 56], 'left'],
  }),
  entry,
}
export const retrace = {
  ...branch(farSide, {
    fragment: '176-return',
    name: 'miao-retrace',
    endEvent: 'back-to-the-treetops',
    track: 70,
    ranges: [nestRange, canopyRange],
    visits: [],
    legs: [['back-to-the-branch', 'R2', [24, 12], 3043, 's192']],
    end: point('s192', 24, 12, 'right'),
    step: ['R1', [25, 12], 'right'],
  }),
  entry,
}
export const farRoutes = [farSide, retrace]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const spec = farRoutes.find((t) => t.fragment === id)
  assert(spec)
  await playCapital(spec, args)
}
