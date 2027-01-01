import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { ascent } from './miao-ascent.mjs'
import { forestAudio } from './miao-audio.mjs'
import { fieldGestures } from './miao-field-gestures.mjs'
import { existing, solo } from './miao-home-compare.mjs'
import { panSamples, treeRoute, verifyPan } from './miao-pans.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { heroes } from './suzhou-cave-gains.mjs'

const scene = 's192'
function review(ctx, src, views) {
  const { spec } = src
  const { bird } = spec
  const code = bird === 3298 ? 25180 : 25207
  const second = bird === 3299
  const program = [...(second ? [[scene, 3271, 25773]] : []), [scene, bird, code]]
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  const prior = JSON.parse(ctx.original)
  const kit = solo(prior)
  assert.deepEqual(ctx.r.before, kit)
  assert.deepEqual(ctx.r.after, kit)
  assert.deepEqual(solo(ctx.save), kit)
  assert.deepEqual(heroes(ctx.save, kit.party, [0]), heroes(prior, kit.party, [0]))
  const { emitted } = forestAudio(ctx, src)
  const animals = wildlife(ctx, src, views)
  let approach
  if (second) {
    const beats = []
    const { watch, records } = fieldGestures(src, ctx.r.engine === 'game', 25773)
    const path = treeRoute(src.commands, 25773, [103, 28], [97, 26], beats)
    const approachRows = views[0].rooms[0]
      .filter(({ pass }) => pass.order < runs[1].order)
      .map(({ row }) => row)
    approach = verifyPan(
      approachRows,
      path,
      25773,
      panSamples(ctx.story, approachRows, ctx.r.engine === 'game'),
      (row, index) => watch(row, beats[index], path[index].slice(2, 4)),
    )
    approach.gestures = records
  }
  const { watch, records } = fieldGestures(src, ctx.r.engine === 'game', code)
  const { points, ...flight } = ascent(ctx, src, views[0].rooms[0], runs.at(-1), src.foot, watch)
  flight.gestures = records
  return { shared: { kit, points }, animals, emitted, flight, approach }
}
export async function compareFlight(spec, game, reforge) {
  return compareSide(game, reforge, await sideSource(spec, []), (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    const id = `e${spec.bird}`
    const touch = spec.bird === 3298 ? [121, 21, 0] : [97, 26, 0]
    const disappear = ctx.story.events.filter(
      (q) => q.kind === 'actor' && q.id === id && q.before && q.before.visible !== q.state.visible,
    )
    assert.deepEqual(
      disappear.map((e) => e.state.visible),
      [false],
    )
    return inspectScene(
      ctx,
      { ...src, foot: touch },
      {
        inputs: [],
        lengths: [spec.bird === 3298 ? 1 : 50, ...(ctx.fresh ? [1] : [])],
        ports: [],
        track: spec.track,
        contacts: [
          ...(spec.bird === 3299 ? [[scene, 'e3271', [103, 28, 0]]] : []),
          [scene, id, touch],
        ],
        active: (who, row, pass, i) => {
          if (who === id) return !i && pass.order < disappear[0].order
          const w = i ? ctx.save : prior
          return existing(w, src, who, row)
        },
        special: review,
      },
    )
  })
}
