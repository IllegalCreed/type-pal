import assert from 'node:assert/strict'
import {
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// L35858 and L35931 retry random stationary gestures, never a movement.
// A restored visit starts from its own native checkpoint, including the
// instruction phase at crossings. Account for off-camera advances too.
export const butterflies = Array.from({ length: 22 }, (_, i) => `e${2012 + i}`)
export function gardenCast(ctx, source, views, actors) {
  const game = ctx.r.engine === 'game'
  assert.equal(actors.get('s108').get('e2033').autoLabel, 'L_35858')
  return views.flatMap((view, i) => {
    const frames = view.rooms.filter((room) => room[0].pass.scene === 's108').flat()
    if (!frames.length) return []
    const story = i ? ctx.fresh : ctx.story
    const tracks = baihePatrol(source, { story, r: ctx.r }, (id) => butterflies.includes(id))
    assert.equal(tracks.size, butterflies.length)
    const events = baiheEvents(story, game, tracks)
    let at = 0
    for (const { row, pass } of frames) {
      while (events[at]?.order <= pass.order || events[at]?.renderId === pass.renderId) {
        const e = events[at++]
        observeBaiheActor(tracks.get(e.id), e, game)
      }
      for (const [id, t] of tracks) {
        const { drawn, f } = checkBaiheActor(t, row, pass, id, game, source)
        if (drawn) {
          t.draws = (t.draws ?? 0) + 1
          t.frames ??= new Set()
          t.frames.add(f)
        }
      }
    }
    return [...tracks].map(([id, t]) => {
      if (frames.at(-1).pass.tick - frames[0].pass.tick >= 60)
        assert(t.moves > 0, `stationary ${id}`)
      return {
        id,
        moves: t.moves,
        draws: t.draws ?? 0,
        frames: [...(t.frames ?? [])],
        last: t.point,
      }
    })
  })
}

// L36498 repeats the wait stochastically. Each sweep still has a source
// command, location and frame; neither duration nor phase is shared.
export function corridorCast(ctx, _source, views, _actors) {
  const game = ctx.r.engine === 'game'
  return views.flatMap((view, i) => {
    const trace = i ? ctx.fresh : ctx.story
    const calls = trace.causes.filter(
      (c) =>
        c.phase === 'command' &&
        (game
          ? c.actor === 2150 && [36500, 36502].includes(c.ip)
          : c.occurrence?.self?.entity === 'e2150' &&
            c.occurrence?.command?.command?.kind === 'setEntityFrame'),
    )
    let k = 0,
      frame
    const observed = []
    for (const room of view.rooms) {
      const scene = room[0].pass.scene
      if (scene === 's118' && room[0].pass.actors.get('e2167').visible)
        for (const v of room) checkPose(v, game, 'e2167', [1184, 496], 0, 0)
      if (scene !== 's116') continue
      for (const v of room) {
        while (calls[k]?.order < v.pass.order) {
          const c = calls[k++]
          const next = game ? c.command.operands[0] : c.occurrence.command.command.frame
          if (k > 1) assert.equal(next, 1 - frame)
          frame = next
        }
        if (frame === undefined) {
          const e = trace.events.find(
            (e) =>
              e.kind === 'actor' &&
              e.id === 'e2150' &&
              e.source !== 'commit:scene-materialization' &&
              e.order <= v.pass.order,
          )
          frame = e?.state.frame ?? 0
        }
        assert([0, 1].includes(frame))
        if (checkPose(v, game, 'e2150', [1552, 1672], 0, frame) && observed.at(-1) !== frame)
          observed.push(frame)
      }
    }
    return [{ sweeps: k, observed }]
  })
}
