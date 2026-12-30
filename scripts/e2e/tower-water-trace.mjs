import assert from 'node:assert/strict'

// Wrap exactly the original draw, once. Do not replace the PRNG or prescribe
// an outcome. Scope this Vite transform to the registered tower observer.
export function watchTowerWater(plugin) {
  function insert(code, target, body) {
    assert.equal(code.split(target).length, 2, 'tower random observation anchor changed')
    return code.replace(target, body)
  }
  return {
    ...plugin,
    transform(source, id) {
      const out = plugin.transform(source, id)
      if (!out) return out
      const path = id.split('?')[0]
      if (path.endsWith('/packages/game/src/core/event-system.ts')) {
        out.code = insert(
          out.code,
          'if (Math.floor(Math.random() * 100) + 1 >= rate) {',
          `const waterValue = Math.random()
          if (cursor.ip === 36569 && (gs.wNumScene === 157 || gs.wNumScene === 169))
            globalThis.__openingCauseGame?.(gs, 'water-draw', cursor,
              {channel:'auto', actor:npc.id, sample:waterValue, rate, target})
          if (Math.floor(waterValue * 100) + 1 >= rate) {`,
        )
      }
      if (path.endsWith('/packages/reforge/src/script-project-core.ts')) {
        out.code = insert(
          out.code,
          // The preceding battle plugin already handles interactive drops.
          ': this.options.random,',
          `: _context.timing === 'auto' && condition.kind === 'chance' &&
              ['s156','s168'].includes(_context.self?.scene) &&
              /^e(?:254[1-9]|255[0-2]|282[4-9]|283[0-9]|284[0-8])$/u.test(_context.self?.entity)
            ? () => {
              const sample=(this.options.random ?? Math.random)()
              globalThis.__openingCauseLifecycle?.('water-draw',
                {entity:_context.self.entity, sample, percent:condition.percent})
              return sample
            } : this.options.random,`,
        )
      }
      return out
    },
  }
}
