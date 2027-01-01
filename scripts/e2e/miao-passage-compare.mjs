import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { auditDoor } from './baihe-tomb-doors.mjs'
import { forestAudio } from './miao-audio.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { patrols } from './miao-trails-compare.mjs'
import { objectState, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact, member } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const enter = ['s187', null, 27686]
const resume = ['s184', null, 26636, 'default', 'after-checkpoint']
const routes = {
  '187-return': {
    lengths: [3, 2],
    contacts: [
      ['s184', 'e3011', [49, 31, 0]],
      ['s188', 'e3155', [109, 31, 0]],
    ],
    ports: [25088, 25092],
    scenes: ['s184', 's188', 's184'],
    program: [['s184', 3011, 25088], ['s188', null, 26591], ['s188', 3155, 25092], resume],
  },
  192: {
    lengths: [44, 59, 5],
    contacts: [
      ['s184', 'e3010', [98, 76, 0]],
      ['s187', 'e3154', [104, 21, 0]],
    ],
    ports: [25084],
    scenes: ['s184', 's187'],
    program: [['s184', 3010, 25084], enter, ['s187', 3154, 26593]],
  },
  193: {
    lengths: [7],
    contacts: [['s187', 'e3150', [110, 15, 0]]],
    ports: [25076],
    scenes: ['s187', 's186'],
    program: [
      ['s187', 3150, 25076],
      ['s186', null, 27679],
    ],
  },
  '193-return': {
    lengths: [2, 70, 1],
    contacts: [
      ['s186', 'e3134', [94, 80, 0]],
      ['s187', 'e3151', [91, 67, 0]],
      ['s184', 'e3010', [98, 78, 0]],
    ],
    ports: [25072, 25080, 25084],
    scenes: ['s186', 's187', 's184', 's187'],
    program: [
      ['s186', 3134, 25072],
      enter,
      ['s187', 3151, 25080],
      resume,
      ['s184', 3010, 25084],
      enter,
    ],
  },
}

function frame(save, scene, n, base) {
  return save.gs
    ? save.gs.allEventObjects[n].scriptedFrame
    : (save.sceneRuntime[scene]?.entities?.[`e${n}`]?.fixedFrame ?? base)
}

function progress(save, open) {
  const scene = 's187'
  const disabled = save.gs
    ? save.gs.allEventObjects[3154].triggerMode === 0
    : save.world.script.behaviors?.entities?.s187?.e3154?.triggerActivation?.kind === 'disabled'
  assert.equal(disabled, open)
  assert.deepEqual(
    [
      objectState(save, scene, 3152, 2),
      objectState(save, scene, 3153, 2),
      frame(save, scene, 3152, 0),
      frame(save, scene, 3154, 0),
    ],
    open ? [1, 0, 4, 1] : [2, 2, 0, 0],
  )
}

// The mechanism uses the same five cadence phases as the tomb doors.
// It consumes the plate before starting the motor. The return crosses
// both the other door cell and the spent plate without replaying it.
function opening(ctx, src, game, views) {
  const { fragment } = src.spec
  const open = fragment === '192'
  const groups = Map.groupBy(
    ctx.story.causes.filter((c) => c.phase === 'command'),
    (c) => (game ? `e${c.actor}` : c.occurrence.self?.entity),
  )
  let gate
  if (open) {
    gate = auditDoor(
      ctx,
      { config: { game, commands: src.commands }, fights: [] },
      groups,
      3154,
      26593,
      ctx.steps.walks[1].at(-1),
      ctx.steps.walks[2][0],
    )
    const { requests, sounds } = bindBattleSounds(ctx.recording.events)
    assert.deepEqual(
      requests.map((e) => e.asset),
      [113],
    )
    assert.deepEqual(
      sounds.map((e) => [e.cue, e.context, e.frames]),
      [[requests[0].cue, 'running', 46582]],
    )
    assert(requests[0].atMs >= gate.sound.atMs && requests[0].atMs < gate.frames[0].atMs)
    assert(gate.frames.at(-1).order < ctx.steps.walks[2][0].order)
  } else {
    assert(!groups.has('e3154'))
    for (const c of groups.get('e3152') ?? []) assert(game && c.ip === 36523)
  }
  const seen = new Map([
    ['e3152', new Set()],
    ['e3154', new Set()],
  ])
  for (const [index, view] of views.entries())
    for (const room of view.rooms)
      for (const v of room) {
        if (v.pass.scene !== 's187') continue
        for (const [id, pos, count] of [
          ['e3152', [1424, 968], 4],
          ['e3154', [1328, 1000], 1],
        ]) {
          const edits = gate && (id === 'e3152' ? gate.frames : [gate.pressed])
          const expected =
            edits && !index ? edits.filter((c) => c.order < v.pass.order).length : count
          if (checkPose(v, game, id, pos, 0, expected)) seen.get(id).add(expected)
        }
      }
  assert.deepEqual([...seen.get('e3152')], open ? [0, 1, 2, 3, 4] : [4])
  assert.deepEqual([...seen.get('e3154')], open ? [0, 1] : [1])
  return gate ? [gate.pressed, ...[gate.sound, ...gate.frames]].map((c) => c.tick) : []
}

function crossing(ctx, src, views, actors) {
  const game = ctx.r.engine === 'game'
  const { fragment } = src.spec
  const early = fragment === '187-return'
  const program = routes[fragment].program.filter(([, , ip]) => game || ip !== 26591)
  checkProgram(ctx, src, runOrder(ctx, program), program)
  const prior = JSON.parse(ctx.original)
  const roles = early ? [4, 0] : [0, 4]
  const kit = travelKit(prior, roles)
  assert.deepEqual([ctx.r.before, ctx.r.after, travelKit(ctx.save, roles)], [kit, kit, kit])
  assert.deepEqual(heroes(ctx.save, kit.party, roles), heroes(prior, kit.party, roles))
  progress(prior, !early && fragment !== '192')
  progress(ctx.save, !early)
  for (const save of [prior, ctx.save]) {
    assert.equal(objectState(save, 's184', 3013, 1), early ? 1 : 0)
    assert.equal(frame(save, 's184', 3012, 0), early ? 0 : 1)
    for (let n = 3027; n <= 3042; n++) {
      const initial = [3036, 3040, 3041].includes(n) ? 2 : 0
      assert.equal(frame(save, 's184', n, 0), n === 3030 && !early ? 1 : initial, `e${n}`)
    }
  }
  const gate = early ? [] : opening(ctx, src, game, views)
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => {
        for (const a of row.cast) {
          if (member(a.id)) continue
          const raw = actors.get(row.world.scene).get(a.id)
          if (raw.autoLabel || a.id === 'e3152' || a.id === 'e3154') continue
          const f = frame(prior, row.world.scene, raw.id, raw.currentFrameNum)
          assert.deepEqual(
            [a.asset, ...a.position, a.facing, a.frame],
            [raw.spriteNum, raw.x, raw.y, 'down', f],
            a.id,
          )
        }
        return partyAt(row, early ? [5, 2] : [2, 5])
      }),
    ),
  )
  return {
    shared: { kit, path },
    gate,
    emitted: fragment === '192' ? [] : forestAudio(ctx, src).emitted,
    patrols: src.spec.maps.s186 ? patrols(ctx, src, views) : [],
  }
}

export async function comparePassage(spec, game, reforge) {
  const route = routes[spec.fragment]
  const target = spec.end.scene === 's186' ? 70 : 36
  // L27680 and L27687 replace the current track directly on entry.
  const musicChanges = target === spec.track ? [] : [['music-start', target]]
  return compareSide(game, reforge, await sideSource(spec, []), (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    return inspectScene(ctx, src, {
      inputs: [],
      lengths: [...route.lengths, ...(ctx.fresh ? [1] : [])],
      contacts: route.contacts,
      scenes: route.scenes,
      ports: route.ports,
      track: spec.track,
      musicChanges,
      trackAt: (q) => (q.world.scene === 's186' ? 70 : 36),
      active: (id, row, _pass, i) => existing(i ? ctx.save : prior, src, id, row),
      special: crossing,
    })
  })
}
