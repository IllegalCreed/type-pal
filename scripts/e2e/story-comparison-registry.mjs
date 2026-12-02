// New story slices register here without changing the archived entry-point fingerprints.
export const storyComparators = new Map([
  [
    '017',
    async (game, reforge) => {
      const { compareTempleReturn } = await import('./temple-return-compare.mjs')
      return compareTempleReturn(game, reforge)
    },
  ],
])
