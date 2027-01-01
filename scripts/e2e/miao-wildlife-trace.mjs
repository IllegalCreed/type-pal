import assert from 'node:assert/strict'

// Observe the single native roll. Do not seed, replace or resample either random source.
export function watchWildlife(plugin) {
  function instrument(output, anchor, body) {
    assert.equal(output.code.split(anchor).length, 2, 'wildlife random source changed')
    output.code = output.code.replace(anchor, body)
  }
  return {
    ...plugin,
    transform(source, id) {
      const out = plugin.transform(source, id)
      if (!out) return out
      const file = id.split('?')[0]
      if (file.endsWith('/packages/game/src/core/event-system.ts')) {
        instrument(
          out,
          'if (Math.floor(Math.random() * 100) + 1 >= rate) {',
          `const wildlifeSample = Math.random()
          if (gs.wNumScene === 193 && (npc.id === 3300 || npc.id === 3301))
            globalThis.__openingCauseGame?.(gs, 'wildlife-roll', cursor,
              {channel:'auto', actor:npc.id, sample:wildlifeSample, rate, target, ip:cursor.ip})
          if (Math.floor(wildlifeSample * 100) + 1 >= rate) {`,
        )
      }
      if (file.endsWith('/packages/reforge/src/script-project-core.ts')) {
        // The battle probe owns the preceding arm. Wrap only the ambient fallback.
        instrument(
          out,
          ': this.options.random,',
          `: _context.timing === 'auto' && condition.kind === 'chance' &&
              _context.self?.scene === 's192' &&
              (_context.self.entity === 'e3300' || _context.self.entity === 'e3301')
            ? () => {
              const sample=(this.options.random ?? Math.random)()
              globalThis.__openingCauseLifecycle?.('wildlife-roll',
                {entity:_context.self.entity, sample, percent:condition.percent})
              return sample
            } : this.options.random,`,
        )
      }
      return out
    },
  }
}
