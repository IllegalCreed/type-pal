import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { entryTracks, forestAudio } from './miao-audio.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { gatePatrol } from './miao-idle-strip.mjs'
import { patrols } from './miao-trails-compare.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, directions, member } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const hill = ['s186', null, 27679]
const intoFog = ['s186', 3133, 25164]
const afterWind = ['s186', 3133, 25168, 'c8-ada8a05f3c2f', 'main']
const intoWoods = ['s180', null, 27547, 'default', 'after-checkpoint']
const out = ['s180', 2959, 25176]
const enterVillage = ['s180', 2960, 25100, 'legacy-002']
const live = ['s175', null, 26785]
const onward = ['s175', 2893, 25108]
const northern = ['s190', null, 27551]
const toPeak = ['s190', 3195, 25116]
const turns = {
  194: [[107], [[105, 32]], [intoFog]],
  '194-warning': [
    [4, 6, 3],
    [
      [154, 54],
      [161, 54],
      [105, 32],
    ],
    [['s178', 2948, 27536], ['s178', 2947, 25172], hill, intoFog],
  ],
  '195-return': [
    [3, 3],
    [
      [161, 54],
      [105, 32],
    ],
    [out, hill, afterWind, intoWoods],
  ],
  198: [[1], [[94, -19]], [['s180', 2970, 27689]]],
  204: [[1], [[101, -13]], [['s189', 3161, 27701], intoWoods]],
  206: [[1], [[60, 3]], [enterVillage, live]],
  '206-return': [
    [3, 2],
    [
      [151, 59],
      [60, 3],
    ],
    [['s175', 2892, 25104], intoWoods, enterVillage, live],
  ],
  209: [[15], [[107, 94]], [onward, northern]],
  '209-return': [
    [2, 2],
    [
      [149, 88],
      [107, 92],
    ],
    [['s190', 3196, 25112], live, onward, northern],
  ],
  216: [[8], [[102, -6]], [toPeak, ['s181', null, 27200]]],
  '216-return': [
    [2, 2],
    [
      [168, 69],
      [102, -8],
    ],
    [['s181', 2977, 25120], northern, toPeak, ['s181', null, 27202]],
  ],
  '198-return': [
    [2, 3],
    [
      [139, 103],
      [94, -19],
    ],
    [['s189', 3160, 27693], intoWoods, ['s180', 2970, 27689]],
  ],
  '204-return': [
    [2, 2],
    [
      [87, 75],
      [100, -13],
    ],
    [['s180', 2971, 27697], ['s189', 3161, 27701], intoWoods],
  ],
  '218-gone': [
    [49, 2],
    [
      [151, 59],
      [60, 3],
    ],
    [['s182', 2983, 25104], intoWoods, ['s180', 2960, 25096, 'legacy-001'], ['s182', null, 27535]],
  ],
  217: [[48], [], []],
  '219-return': [
    [3, 3],
    [
      [105, 32],
      [161, 54],
    ],
    [afterWind, intoWoods, out, hill],
  ],
  220: [[39], [], []],
}

export function still(ctx, src, views, actors) {
  const prior = JSON.parse(ctx.original)
  const anuLeads = src.spec.fragment === '218-gone' || Number.parseInt(src.spec.fragment, 10) >= 219
  const roles = anuLeads ? [4, 0] : [0, 4]
  const kit = travelKit(prior, roles)
  assert.deepEqual([ctx.r.before, ctx.r.after, travelKit(ctx.save, roles)], [kit, kit, kit])
  assert.deepEqual(heroes(ctx.save, kit.party, roles), heroes(prior, kit.party, roles))
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => {
        for (const a of row.cast) {
          if (member(a.id)) continue
          const scene = row.world.scene
          const actor = actors.get(scene).get(a.id)
          if (
            actor.autoLabel ||
            src.definitions[scene].entities.find((e) => e.id === a.id)?.hostile
          )
            continue
          const state = prior.sceneRuntime?.[scene]?.entities?.[a.id]
          const original = prior.gs?.allEventObjects[actor.id]
          const relocated = prior.world?.script.entityPos[scene]?.[a.id]
          const point = original
            ? [original.x, original.y]
            : relocated
              ? foot([relocated.col, relocated.row])
              : [actor.x, actor.y]
          const facing = original ? original.facing : (state?.facing ?? directions[actor.direction])
          const f = original?.scriptedFrame ?? state?.fixedFrame ?? actor.currentFrameNum
          const frame = actor.nSpriteFrames
            ? actor.nSpriteFrames * directions.indexOf(facing) + f
            : f
          assert.deepEqual(
            [a.asset, a.position, a.facing, a.frame],
            [actor.spriteNum, point, facing, frame],
            `${a.id} at ${row.id}`,
          )
        }
        return partyAt(row, anuLeads ? [5, 2] : [2, 5])
      }),
    ),
  )
  return { shared: { kit, path }, patrols: src.spec.maps.s186 ? patrols(ctx, src, views) : [] }
}

function review(ctx, src, views, actors, pages) {
  const game = ctx.r.engine === 'game'
  const { fragment } = src.spec
  const [, , timeline] = turns[fragment]
  const program = timeline.filter(([, , ip]) => game || ![27202, 27535].includes(ip))
  checkProgram(ctx, src, runOrder(ctx, program), program)
  const { emitted } = forestAudio(ctx, src)
  if (fragment === '194-warning') {
    assert.deepEqual([src.commands[27538].opcode, src.commands[27538].operands], [110, [16, 8, 0]])
    const ready = ctx.rows.find((r) => r.id === pages[0].frame)
    assert.deepEqual(sprite(ready).position, foot([154, 54]))
    const path = compact(views[0].rooms[0], ({ row }) => sprite(row).position)
    assert.deepEqual(
      path,
      [158, 157, 156, 155, 154, 155, 156, 157, 158, 159, 160, 161].map((x) => foot([x, 54])),
    )
  }
  const entry = fragment === '206' || fragment === '206-return'
  return {
    ...still(ctx, src, views, actors),
    emitted,
    ...(entry ? { patrol: gatePatrol(ctx, src) } : {}),
  }
}
export async function comparePeachCrossing(spec, game, reforge) {
  const [lengths, feet, program] = turns[spec.fragment]
  const warning = spec.fragment === '194-warning'
  const src = await sideSource(spec, warning ? [[27536, 27539, 's178']] : [])
  const interactions = program.filter(([, n]) => n)
  const contacts = interactions.map(([s, n], i) => [s, `e${n}`, [...feet[i], 0]])
  const transfers = interactions.filter(([, n]) => n !== 2948)
  const ports = transfers.map(([, , ip]) => ip)
  const scenes = [spec.start.scene, ...ports.map((ip) => `s${src.commands[ip].sceneId - 1}`)]
  const music = (scene) =>
    scene === 's186' || scene === 's178' ? 70 : scene === 's180' || scene === 's189' ? 35 : 56
  const gone = spec.fragment === '218-gone'
  const tracks = scenes.map((s, i) => (gone && i === 2 ? 35 : music(s)))
  const hooks = program.flatMap(([, owner, ip]) => (owner === null ? [ip] : []))
  const musicChanges = entryTracks(src, hooks, tracks)
  return compareSide(game, reforge, src, (ctx, source) => {
    const prior = JSON.parse(ctx.original)
    return inspectScene(ctx, source, {
      lengths: [...lengths, ...(ctx.fresh ? [1] : [])],
      inputs: warning ? [['mist-warning', confirm]] : [],
      contacts,
      scenes,
      ports,
      transferLegs: warning ? [1, 2] : undefined,
      track: spec.track,
      musicChanges,
      trackAt: (q, i) =>
        gone && (i || q.id >= ctx.rows.find((w) => w.world?.scene === 's180').id)
          ? 35
          : music(q.world.scene),
      active: (id, row, _p, i) => existing(i ? ctx.save : prior, source, id, row),
      special: review,
    })
  })
}
