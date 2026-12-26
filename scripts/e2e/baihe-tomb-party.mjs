import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { contactSample, doorSample } from './baihe-tomb-occupancy.mjs'
import { formation } from './jade-gate-party.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

export function tombFormation(ctx, source, rooms, restored, stairs = [], fights = []) {
  const game = ctx.r.engine === 'game'
  const { walks } = ctx.steps
  const clock = clocks(ctx.story, game, caveBeats(ctx.story, game, fights))
  const fresh = ctx.fresh && clocks(ctx.fresh, game, caveBeats(ctx.fresh, game, []))
  const crew = ['party', 'party-member-1', 'party-member-2']
  const initialFrom = (row) => crew.map((id) => sprite(row, id).position)
  const pathOf = (steps) =>
    steps.map((step) => ({
      pos: pixel(step.to, game),
      dir: directions.indexOf(step.key.slice(5).toLowerCase()),
      order: step.order,
    }))
  const path = walks.map(pathOf)
  let prior = 0
  const doorSamples = new Map()
  const onInputStep = (index, step) => {
    const sample = doorSample(step) ?? contactSample(step, fights)
    if (sample) doorSamples.set(index, sample)
  }
  const result = trackFormation(
    ctx,
    {
      config: { ...source, game },
      rooms,
      restored,
      onInputStep: ctx.r.fragment === '046' ? onInputStep : undefined,
    },
    (i) => {
      const reset = i === rooms.length
      const gait = stride(
        reset ? fresh : clock,
        reset ? restored[0] : rooms[i],
        reset ? [] : fights,
      )
      const last = stairs[i]?.i + 1 || walks.length - restored.length
      const first = prior
      prior = last
      const route = reset
        ? path.at(-1)
        : [...path.slice(first, last).flat(), ...(stairs[i]?.path ?? [])]
      const previous = reset && stairs.at(-1)?.i === last - 1 ? stairs.at(-1) : stairs[i - 1]
      if (reset && !previous) {
        const recent = path.slice(0, first).flat().slice(-3)
        const { pos: origin, dir } = recent.at(-1)
        const row = rooms.at(-1).at(-1).row
        return {
          origin,
          dir,
          path: route,
          gait,
          trail: recent,
          initial: initialFrom(row),
          rear: directions.indexOf(sprite(row, crew[1]).facing),
        }
      }
      const origin = previous ? foot(previous.arrival) : pixel(walks[0][0].from, game)
      if (rooms[0][0].pass.scene === 's059') {
        if (ctx.r.fragment === '049') return { origin, dir: 0, path: route, gait }
        const skull = ctx.r.fragment === '050-skull'
        if (!skull) assert.equal(ctx.r.fragment, '050')
        const dir = skull ? 1 : 0
        const trail = skull
          ? [37, 36, 35].map((x) => ({ pos: foot([x, -18]), dir }))
          : [
              { pos: foot([113, 46]), dir: 3 },
              { pos: foot([113, 47]), dir: 0 },
              { pos: origin, dir: 0 },
            ]
        assert.deepEqual(trail.at(-1).pos, origin)
        const actors = Map.groupBy(
          ctx.story.events.filter((e) => e.kind === 'actor'),
          (e) => e.id,
        )
        const terrain = source.terrain[source.scenes.s059.mapNum]
        const [initial, rear] = formation(trail, terrain, rooms[0][0].pass, game, actors)
        return { origin, dir, path: route, trail, initial, rear, gait }
      }
      const dir = previous?.path.at(-1).dir ?? 0
      return { origin, dir, path: route, gait, hangingStep: dir === 0 }
    },
  )
  assert.equal(result.timings.length, 3 * stairs.length)
  return { ...result, doorSamples }
}
