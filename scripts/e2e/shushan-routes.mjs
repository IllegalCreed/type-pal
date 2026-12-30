import assert from 'node:assert/strict'
import { shushanMain } from './shushan-chapter.mjs'
import { optional } from './shushan-detours.mjs'
import { halls } from './shushan-halls.mjs'
import { pillarVisits } from './shushan-pillar-visits.mjs'

// Optional detours start at their own verified parent. None is part of
// the controller's uninterrupted story sequence.
export const shushanStories = [
  ...shushanMain.map(({ spec }) => spec),
  ...Object.values(halls).filter((s) => s.fragment.includes('-')),
  ...Object.values(optional),
  ...Object.values(pillarVisits),
]
assert.equal(new Set(shushanStories.map((spec) => spec.fragment)).size, shushanStories.length)
