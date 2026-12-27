import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'
import { morningInn } from './yangzhou-laments-compare.mjs'
import { mansion } from './yangzhou-mansion.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { mansionMotion } from './yangzhou-pursuit-motion.mjs'

export function mansionDay(id) {
  const n = Number(id.slice(1))
  if (n === 1782 || n === 1649) return false
  if (n === 1607 || n === 1608 || (n >= 1650 && n <= 1658)) return true
  return morningInn(id)
}
export function caseHandoff({ r, save, original }, start, end, states) {
  const before = JSON.parse(original)
  assert.deepEqual(r.before.party, start)
  assert.deepEqual(r.after, { ...r.before, party: end })
  assert.deepEqual(stock(save), stock(before))
  for (const [data, team] of [
    [before, start],
    [save, end],
  ]) {
    if (data.gs)
      assert.deepEqual(
        data.gs.partyMembers,
        team.map((t) => (t === 'li-xiaoyao' ? 0 : 2)),
      )
    else
      assert.deepEqual(
        data.world.party.map((m) => m.id),
        team,
      )
    assert.equal(data.gs?.dwCash ?? data.world.money, r.before.money)
  }
  for (const [scene, n, id] of states) {
    const value = save.gs
      ? save.gs.allEventObjects[n].sState
      : save.world.script.entityState[scene]?.[`e${n}`]
    assert.equal(value, id, `${scene} e${n} state`)
  }
  return { ...r.after, states }
}

function inspection(ctx, source, views, actors, pages) {
  const { story, save, r } = ctx,
    game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  const owners = [1780, 1731, 1723, 1545, 1578, 1650]
  assert.deepEqual(
    runs.map((q) => (game ? q.actor : Number(q.author.entity.slice(1)))),
    owners,
  )
  if (game) {
    assert.deepEqual(
      runs.map((q) => q.ip),
      [13111, 35682, 12986, 12966, 13087, 13887],
    )
    assert.equal(save.gs.sceneOnEnterOverride[85], 14024)
    assert.equal(save.gs.allEventObjects[1650].triggerResume.ip, 14020)
  }
  const kit = caseHandoff(
    ctx,
    ['li-xiaoyao', 'lin-yueru'],
    ['li-xiaoyao'],
    [
      ['s089', 1659, 0],
      ['s084', 1614, 2],
      ['s086', 1631, 2],
    ],
  )
  const walk = views[0].rooms.slice(0, -1).map((room) => compact(room, ({ row }) => partyAt(row)))
  if (ctx.fresh) walk.push(compact(views[1].rooms[0], ({ row }) => partyAt(row, [2])))
  const { shared, ...details } = mansionMotion(ctx, source, views, actors, pages)
  return { shared: { walk, kit, ...shared }, ...details }
}
export function inspectMansion(ctx, source) {
  return inspectScene(ctx, source, {
    inputs: [
      ['face-ji', 'ask e1650'],
      ...Array(27).fill(['question-ji', 'confirm the fully drawn story page']),
    ],
    lengths: [5, 42, 32, 66, 60, 14, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s097', 'e1780', [69, -13, 0]],
      ['s093', 'e1731', [53, 27, 0]],
      ['s093', 'e1723', [81, 33, 0]],
      ['s082', 'e1545', [80, -28, 0]],
      ['s084', 'e1578', [63, -8, 0]],
      ['s089', 'e1650', [102, 37, 0]],
    ],
    track: 54,
    ports: [13111, 12986, 12966, 13087],
    transferLegs: [0, 2, 3, 4],
    active: changesFor(ctx, { e1659: [false, true, false] }, mansionDay),
    special: inspection,
  })
}
export async function compareMansion(game, reforge) {
  return compareSide(game, reforge, await sideSource(mansion, [[13887, 14019]]), inspectMansion)
}
