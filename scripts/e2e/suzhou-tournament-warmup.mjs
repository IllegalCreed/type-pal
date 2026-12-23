import assert from 'node:assert/strict'
import { readRingOpening } from './boss-entrances/ring-opening-presentation.mjs'
import { inspectRingWarmup } from './boss-entrances/ring-warmup.mjs'
import { inspectArenaDuel } from './suzhou-arena-duel.mjs'
import { arenaCursors, arenaRefreshes } from './suzhou-city-arena.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'

// Game does not advance automatic actors on most dialogue ticks. Its
// auto batches, rather than every scene tick, are the independent clock.
function gameRounds(story, commands, stop) {
  const rounds = [],
    causes = []
  let batch
  for (const c of story.causes) {
    if (c.order >= stop.order) {
      assert(
        !(c.phase === 'command' && c.channel === 'auto' && [547, 549].includes(c.actor)),
        'arena loop resumed',
      )
      continue
    }
    if (c.scene !== 's032') continue
    if (c.phase === 'auto-batch-start') {
      assert(!batch, 'nested arena batch')
      batch = { at: c.atMs, frame: c.tick, commands: [] }
      rounds.push(batch)
    } else if (c.phase === 'auto-batch-end') {
      assert(batch?.frame === c.tick && batch.commands.length, 'empty arena batch')
      batch = null
    } else if (c.phase === 'command' && c.channel === 'auto' && [547, 549].includes(c.actor)) {
      assert(batch?.frame === c.tick, 'arena command outside batch')
      batch.commands.push(c)
      // L_7752 starts a second batch on the same outer tick. Bind its
      // cursor to the distinct batch while retaining the real paint ID.
      causes.push({ ...c, tick: rounds.length })
    }
  }
  assert(!batch)
  arenaCursors({ ...story, causes }, commands, suzhouEntry(story, true).payload)
  return rounds
}

export function warmup(rows, passes, story, source, game) {
  const opening = readRingOpening(source.commands, source.scenes.s032.eventObjects)
  const stop = story.causes.find((c) => {
    if (c.phase !== 'command') return false
    if (game) return c.channel === 'trigger' && c.actor === 550 && c.ip === 7754
    const op = c.occurrence?.command?.command
    return (
      c.occurrence?.self?.entity === 'e550' &&
      op?.kind === 'selectEntityBehavior' &&
      op.target.entity === 'e547' &&
      op.selection.kind === 'disabled'
    )
  })
  assert(stop, 'missing warm-up handoff')
  const before = rows.filter((r) => passes.get(r).order < stop.order)
  const ring = new Map(before.map((row) => [row, passes.get(row)]))
  const rounds = game
    ? gameRounds(story, source.commands, stop)
    : arenaRefreshes(story, ring, source.commands, { stop })
  const duel = inspectArenaDuel(ring, story, source.commands, game, true, rounds)
  const first = before.findIndex((row) => row.world.camera[0] === 1040 + opening.dx)
  const last = before.findIndex((row) => row.world.camera[0] === 1040 + opening.steps * opening.dx)
  assert(first > 0 && last > first)
  const frames = before.slice(first, last + 1).map((row) => ({
    actors: Object.fromEntries(row.cast.map((a) => [a.id, a])),
    order: row.id,
    atMs: row.atMs,
    camera: row.world.camera,
  }))
  const run = inspectRingWarmup(frames, opening.warmupSequences)
  assert.deepEqual(run.issues, [], 'wrong tournament warm-up cycle')
  return {
    count: before.length,
    beats: duel.beats,
    final: duel.final,
    cycles: run.completeExchanges,
    pan: before[first],
    arrival: before[last],
  }
}
