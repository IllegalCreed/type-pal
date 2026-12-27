import assert from 'node:assert/strict'
import { guiyinMain } from './guiyin-chapter.mjs'
import { doors } from './guiyin-doors.mjs'
import { guide } from './guiyin-guide.mjs'
import { maidens } from './guiyin-maidens.mjs'
import { plea } from './guiyin-plea.mjs'

const checks = {
  async rescue(_spec, game, reforge) {
    const { compareRescue } = await import('./guiyin-rescue-compare.mjs')
    return compareRescue(game, reforge)
  },
  async elder(_spec, game, reforge) {
    const { compareElder } = await import('./guiyin-elder-compare.mjs')
    return compareElder(game, reforge)
  },
  async outpost(_spec, game, reforge) {
    const { compareOutpost } = await import('./guiyin-outpost-compare.mjs')
    return compareOutpost(game, reforge)
  },
  async hike(spec, game, reforge) {
    const { compareHike } = await import('./guiyin-hike-compare.mjs')
    return compareHike(spec, game, reforge)
  },
}

// Visits share the checkpoint but must never become continuous inputs.
export const guiyinComparators = new Map(
  guiyinMain.map(([spec, , kind]) => {
    const compare = checks[kind]
    assert.equal(typeof compare, 'function', spec.fragment)
    return [spec.fragment, (game, reforge) => compare(spec, game, reforge)]
  }),
)
for (const { fragment } of [plea, maidens]) {
  assert(!guiyinComparators.has(fragment))
  guiyinComparators.set(fragment, async (game, reforge) => {
    const { compareVisits } = await import('./guiyin-visits-compare.mjs')
    return compareVisits(fragment, game, reforge)
  })
}

for (const { fragment } of [doors, guide]) {
  assert(!guiyinComparators.has(fragment))
  guiyinComparators.set(fragment, async (game, reforge) => {
    const { compareDetours } = await import('./guiyin-detours-compare.mjs')
    return compareDetours(fragment, game, reforge)
  })
}
