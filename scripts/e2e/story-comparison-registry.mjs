// New story slices register here without changing the archived entry-point fingerprints.
export const storyComparators = new Map([
  [
    '017',
    async (game, reforge) => {
      const { compareTempleReturn } = await import('./temple-return-compare.mjs')
      return compareTempleReturn(game, reforge)
    },
  ],
  [
    '018',
    async (game, reforge) => {
      const { compareInnRescue } = await import('./inn-rescue-compare.mjs')
      return compareInnRescue(game, reforge, 'story')
    },
  ],
  [
    '018-stairs',
    async (game, reforge) => {
      const { compareInnRescue } = await import('./inn-rescue-compare.mjs')
      return compareInnRescue(game, reforge, 'stairs')
    },
  ],
  [
    '019',
    async (game, reforge) => {
      const { compareIslandReturn } = await import('./island-return-compare.mjs')
      return compareIslandReturn(game, reforge)
    },
  ],
  [
    '020',
    async (game, reforge) => {
      const { comparePalaceFarewell } = await import('./palace-farewell-compare.mjs')
      return comparePalaceFarewell(game, reforge)
    },
  ],
  [
    '021',
    async (game, reforge) => {
      const { compareInnDoorReturn } = await import('./inn-door-return-compare.mjs')
      return compareInnDoorReturn(game, reforge)
    },
  ],
  [
    '022',
    async (game, reforge) => {
      const { compareInnAmbush } = await import('./inn-ambush-compare.mjs')
      return compareInnAmbush(game, reforge)
    },
  ],
  [
    '023',
    async (game, reforge) => {
      const { compareInnDeparture } = await import('./inn-departure-compare.mjs')
      return compareInnDeparture(game, reforge)
    },
  ],
  [
    '024',
    async (game, reforge) => {
      const { compareSuzhouArrival } = await import('./suzhou-arrival-compare.mjs')
      return compareSuzhouArrival(game, reforge)
    },
  ],
])
