import assert from 'node:assert/strict'
import {
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { existing, solo } from './miao-home-compare.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { compact, member } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

// Random pauses are independent. Follow the allowed path from the saved
// phase, including off-camera strides, then bind each actual submitted frame.
export function patrols(ctx, src, views) {
  const game = ctx.r.engine === 'game'
  const owns = (_id, a) => ['L_35725', 'L_35799'].includes(a.autoLabel)
  return views.map((view, index) => {
    const story = index ? ctx.fresh : ctx.story
    const tracks = baihePatrol(src, { r: ctx.r, story }, owns)
    const events = baiheEvents(story, game, tracks)
    const seen = new Map()
    let i = 0
    for (const room of view.rooms)
      for (const { row, pass } of room) {
        while (events[i]?.order <= pass.order || events[i]?.renderId === pass.renderId) {
          const e = events[i++]
          observeBaiheActor(tracks.get(e.id), e, game)
        }
        for (const [id, track] of tracks) {
          if (track.scene !== pass.scene) continue
          const pose = checkBaiheActor(track, row, pass, id, game, src)
          if (!pose.drawn) continue
          if (!seen.has(id)) seen.set(id, new Set())
          seen.get(id).add(pose.f)
        }
      }
    return Object.fromEntries(
      [...seen].map(([id, frames]) => [id, { drawn: [...frames], steps: tracks.get(id).moves }]),
    )
  })
}
const routes = {
  176: {
    length: 9,
    contact: ['s192', 'e3297', [23, 12, 0]],
    camera: [752, 1240],
    runs: [['s192', 3297, 25615]],
  },
  '176-return': {
    length: 2,
    contact: ['s185', 'e3043', [115, 56, 0]],
    camera: [32, 176],
    runs: [
      ['s185', 3043, 25611],
      ['s192', null, 27683],
    ],
  },
  '158-return': {
    length: 2,
    contact: ['s176', 'e2916', [89, -2, 0]],
    camera: [544, 512],
    runs: [['s176', 2916, 27729]],
  },
  160: {
    length: 73,
    contact: ['s176', 'e2915', [68, 47, 0]],
    camera: [1648, 1048],
    runs: [
      ['s176', 2915, 27705],
      ['s186', null, 27679],
    ],
  },
  161: {
    length: 80,
    facing: 0,
    contact: ['s186', 'e3132', [91, 52, 0]],
    camera: [1328, 1400],
    runs: [
      ['s186', 3132, 25965],
      ['s192', null, 27683],
    ],
  },
}
function crossing(ctx, src, views, actors) {
  const back = src.spec.fragment === '158-return'
  const route = routes[src.spec.fragment]
  const program = [...route.runs]
  if (back && ctx.r.engine === 'game') program.push(['s174', null, 27954])
  checkProgram(ctx, src, runOrder(ctx, program), program)
  const { emitted } = forestAudio(ctx, src)
  const prior = JSON.parse(ctx.original)
  const kit = solo(prior)
  assert.deepEqual(ctx.r.before, kit)
  assert.deepEqual(ctx.r.after, kit)
  assert.deepEqual(solo(ctx.save), kit)
  assert.deepEqual(heroes(ctx.save, kit.party, [0]), heroes(prior, kit.party, [0]))
  const first = views[0].rooms[1][0].row
  assert.deepEqual(first.world.camera, route.camera)
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => {
        for (const a of row.cast) {
          if (member(a.id)) continue
          const actor = actors.get(row.world.scene).get(a.id)
          if (actor.autoLabel && a.id !== 'e2869' && a.id !== 'e2875') continue
          const frame = a.id === 'e2869' ? 4 : a.id === 'e2931' && !back ? 1 : actor.currentFrameNum
          assert.deepEqual(
            [a.position, a.facing, a.frame],
            [[actor.x, actor.y], 'down', frame],
            a.id,
          )
        }
        return partyAt(row, [2])
      }),
    ),
  )
  return {
    shared: { kit, path },
    emitted,
    patrols: patrols(ctx, src, views),
    ...(['161', '176-return'].includes(src.spec.fragment)
      ? { wildlife: wildlife(ctx, src, views) }
      : {}),
    ...(src.spec.fragment === '176' ? { wildlife: wildlife(ctx, src, views.slice(0, 1)) } : {}),
  }
}
export async function compareCrossing(spec, game, reforge) {
  const route = routes[spec.fragment]
  return compareSide(game, reforge, await sideSource(spec, []), (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    return inspectScene(ctx, src, {
      inputs: [],
      lengths: [route.length, ...(ctx.fresh ? [1] : [])],
      contacts: [route.contact],
      transitions: (source, rows, scenes, ports) =>
        caveTransfers(
          {
            ...source,
            faceAfterLanding:
              route.facing === undefined
                ? undefined
                : new Map([[route.runs[0][2] + 1, route.facing]]),
          },
          rows,
          scenes,
          ports,
        ),
      ports: [route.runs[0][2]],
      track: 70,
      active: (id, row) => existing(prior, src, id, row),
      special: crossing,
    })
  })
}
