import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { canal } from './capital-canal.mjs'
import {
  checkStreet,
  contacts,
  marketCalls,
  marketState,
  streetActive,
  streetActors,
} from './capital-market-evidence.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stages = ['initial', 'legacy-002', 'legacy-003', 'legacy-004']
const visits = canal.visits.map((v, i) => {
  const n = canal.visits.slice(0, i).filter((q) => q.owner === v.owner).length
  return { ...v, stage: stages[n], at: canal.walks[v.leg].completion }
})

function cast(c, src, views, sources, pages) {
  const game = c.r.engine === 'game'
  const except = new Set([...streetActors, 'e1805', 'e1806', 'e1807'])
  const locals = fieldCast(views, sources, src, game, except)
  const observations = views.map((v) => checkStreet(v.rooms[0], sources, game))
  const path = views.map((v) => compact(v.rooms[0], ({ row }) => partyAt(row, [7, 2])))
  const poses = pages.map((p, i) => {
    const row = c.rows.find((q) => q.id === p.frame)
    const actor = (id) => row.cast.find((q) => q.id === id)
    if (i < 6) {
      const boy = actor('e1831')
      assert(boy.position[0] >= 352 && boy.position[0] <= 384)
      assert.deepEqual([boy.facing, boy.frame], ['up', 6])
      return [boy.asset, boy.facing, boy.frame]
    }
    if (i < 10) {
      const guest = actor('e1829')
      assert.deepEqual([guest.facing, guest.frame], ['down', 0])
      return [guest.asset, guest.facing, guest.frame]
    }
    const target = i < 13 ? actor('e1830') : actor('e1833')
    assert.deepEqual([target.facing, target.frame], ['left', 1])
    return [target.asset, target.facing, target.frame]
  })
  return { shared: { state: marketState(c), path, poses }, locals, observations }
}
// L35624's idle gesture is not reset by Search. The native phase may
// differ on arrival, but must be held across every page of a conversation.
function frozenTalk(ctx, runs) {
  const phases = []
  for (const [i, v] of visits.entries()) {
    const { at, ended } = runs[i]
    const ink = ctx.rows.filter((q) => q.atMs >= at && q.atMs <= ended && q.slots.length)
    assert(ink.length, v.id)
    if (v.owner === 1831) {
      const child = compact(ink, (q) => {
        const a = q.cast.find((x) => x.id === 'e1831')
        assert(a && a.facing === 'up' && a.frame === 6, 'moving boy during conversation')
        return a.position
      })
      assert.equal(child.length, 1, v.id)
    }
    if (v.owner !== 1832 && v.owner !== 1833) continue
    const phase = compact(ink, (q) => {
      const a = q.cast.find((x) => x.id === 'e1832')
      assert(a && a.facing === 'down' && [0, 1].includes(a.frame), v.id)
      return a.frame
    })
    assert.equal(phase.length, 1, `scholar moved during ${v.id}`)
    phases.push(phase[0])
  }
  return phases
}
export function inspectCapitalCanal(ctx, source) {
  const runs = marketCalls(ctx, source, visits)
  const actions = [...ctx.steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const key = ctx.r.engine === 'game' ? 'Space' : 'Enter'
  const groups = []
  let next = 0
  for (const [i, v] of visits.entries()) {
    const run = runs[i]
    function take(reason) {
      const [a, e] = actions[next++]
      assert.deepEqual([a.key, e.key, a.scene, a.reason], [key, key, v.scene, reason])
      return e.atMs
    }
    assert(take(`ask e${v.owner}`) <= run.at)
    for (let page = 0; page < v.pages; page++) {
      const t = take(confirm)
      assert(run.at < t && t <= run.ended)
      const q = source.groups[groups.length]
      assert(q.rows.every((row) => row.ip >= v.first && row.ip <= v.last))
      groups.push({ ...q, visit: v.id })
    }
  }
  assert.equal(next, actions.length)
  assert.equal(groups.length, source.groups.length)
  assert.deepEqual(ctx.r.before, ctx.r.after)
  return inspectScene(
    ctx,
    { ...source, groups },
    {
      track: 53,
      lengths: [18, 27, 4, 101, 2, 1],
      ports: [],
      contacts: contacts(visits),
      active: streetActive,
      interactions: () => runs,
      special: (...args) => ({ ...cast(...args), runs, phases: frozenTalk(ctx, runs) }),
    },
  )
}
export async function compareCapitalCanal(g, r) {
  return compareSide(
    g,
    r,
    await sideSource(
      canal,
      visits.map((v) => [v.first, v.last, v.scene]),
    ),
    inspectCapitalCanal,
  )
}
