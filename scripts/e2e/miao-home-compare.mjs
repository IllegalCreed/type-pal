import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { home } from './miao-home.mjs'
import { money, objectState, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, member } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

export const solo = (save) => travelKit(save, [0])
export function travelKit(save, roles) {
  const party = roles.map((id) => (id === 0 ? 'li-xiaoyao' : 'anu'))
  assert(roles.includes(0) && roles.every((id) => id === 0 || id === 4))
  const hero = heroes(save, party, roles)[roles.indexOf(0)]
  if (save.gs) assert.deepEqual(save.gs.partyMembers, roles)
  else
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      party,
    )
  return {
    money: money(save),
    inventory: Object.fromEntries(stock(save).map((v) => [v.itemId, v.count])),
    party,
    weapon: hero.equipment.weapon,
    skills: hero.known.toSorted(),
  }
}

export function existing(save, src, id, row) {
  const n = Number(id.slice(1))
  const scene = row.world.scene
  const actor = src.scenes[scene].eventObjects.find((a) => a.id === n)
  // A defeated patrol remains in the map definition, but its saved
  // lifecycle suppresses it even when no explicit state override exists.
  if (save.world?.entityLifecycles?.[scene]?.[id]?.phase === 'despawned') return false
  return objectState(save, scene, n, actor.sState) > 0
}

function porch(ctx, src, views, actors) {
  const program = [
    ['s174', 2868, 27725],
    ['s176', null, 28622],
  ]
  checkProgram(ctx, src, runOrder(ctx, program), program)
  const { emitted } = forestAudio(ctx, src)
  const seen = new Set()
  const path = views.flatMap((v) =>
    v.rooms.map((room) =>
      compact(room, ({ row }) => {
        const party = partyAt(row, [2])
        for (const a of row.cast) {
          if (member(a.id)) continue
          const actor = actors.get(row.world.scene).get(a.id)
          // The sickbed pose comes from the previous chapter, not the map default.
          const frame = a.id === 'e2869' ? 4 : actor.currentFrameNum
          assert.deepEqual(
            [a.asset, a.position, a.facing, a.frame],
            [actor.spriteNum, [actor.x, actor.y], 'down', frame],
            `${a.id} at ${row.id}`,
          )
          seen.add(a.id)
        }
        return party
      }),
    ),
  )
  assert.deepEqual(seen, new Set(['e2869', 'e2872', 'e2875', 'e2931']))
  const first = views[0].rooms[1][0].row
  assert.deepEqual(first.world.camera, [1264, 600])
  assert.deepEqual(partyAt(first, [2]), [[1424, 712, 'down']])
  const prior = JSON.parse(ctx.original)
  const kit = solo(prior)
  assert.deepEqual(ctx.r.before, kit)
  assert.deepEqual(ctx.r.after, kit)
  assert.deepEqual(solo(ctx.save), kit)
  assert.deepEqual(heroes(ctx.save, kit.party, [0]), heroes(prior, kit.party, [0]))
  return { shared: { kit, path }, entrance: first.id, emitted }
}

export async function compareHome(game, reforge) {
  return compareSide(game, reforge, await sideSource(home, []), (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    return inspectScene(ctx, src, {
      inputs: [],
      lengths: [20, ...(ctx.fresh ? [1] : [])],
      contacts: [['s174', 'e2868', [60, 19, 0]]],
      track: 0,
      trackAt: (q) => (q.world.scene === 's174' ? 0 : 70),
      musicChanges: [['music-start', 70]],
      ports: [27725],
      chapterEntry: true,
      active: (id, row) => existing(prior, src, id, row),
      special: porch,
    })
  })
}
