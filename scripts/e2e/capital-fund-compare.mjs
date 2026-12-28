import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { family } from './capital-family.mjs'
import { fund } from './capital-fund.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { marketState } from './capital-market-evidence.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  answers: { 19253: { delta: 30000 } },
  scripts: [
    [19054, 19198, 's108'],
    [19253, 19265, 's108'],
  ],
  scenes: ['s108'],
  ports: [],
  lengths: [30, 23],
  calls: [
    ['s108', 2005, 19054],
    ['s108', 2002, 19253],
  ],
  contacts: [
    ['s108', 'e2005', [107, 66, 0]],
    ['s108', 'e2002', [100, 59, 0]],
  ],
  input: [
    ['ask-for-help', 19, 's108'],
    ['request-funds', 1, 's108', 2002],
    ['aunts-trust', 1, 's108'],
  ],
}
function home(story, game) {
  const changes = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.command.opcode === 73 : c.occurrence?.command?.command?.kind === 'setEntityState'),
  )
  return (id, _row, pass, i) => {
    if (!['e2002', 'e2003', 'e2004', 'e2005'].includes(id)) return
    if (i) return id === 'e2002'
    const list = changes.filter((c) =>
      game
        ? (c.command.operands[0] === 65535 ? `e${c.actor}` : `e${c.command.operands[0] - 1}`) === id
        : c.occurrence.command.command.target.entity === id,
    )
    const shown = id === 'e2005' || pass.order > list[0].order
    return shown && (id === 'e2002' || pass.order < list.at(-1).order)
  }
}
export const fundSource = () => requestSource(fund, stage)
export async function inspectFund(ctx, source) {
  const { r, story } = ctx,
    game = r.engine === 'game'
  const { painted, plain, timed, runs } = await requestPages(ctx, source)
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    interactions: () => runs,
    track: 52,
    active: home(story, game),
    special(c, src, views, actors, pages) {
      const states = dispatch(c)
      const extra = new Set(butterflies)
      const fixed = fieldCast(views, actors, src, game, extra)
      const garden = gardenCast(c, src, views, actors)
      const cast = family(c, src, views, actors, pages)
      const pose = views.flatMap((v) =>
        v.rooms.map((room) => compact(room, (x) => partyAt(x.row, [7, 2]))),
      )
      const state = marketState(c)
      assert.deepEqual(r.after, { ...r.before, money: r.before.money + 30000 })
      return { shared: { pose, state, states }, garden, fixed, timed, cast }
    },
  })
  for (const p of timed) result.side.witnesses.push({ id: `notice-${p.ids[0]}`, frame: p.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareFund = async (g, r) => compareSide(g, r, await fundSource(), inspectFund)

// The household is sent away at L19191–97. The next room and both
// servants must point to this visit, and the grant cannot be taken twice.
function dispatch(ctx) {
  const { save } = ctx
  const old = JSON.parse(ctx.original)
  const states = []
  for (const [scene, first, slots] of [
    [
      's108',
      2002,
      [
        [0, 2],
        [0, 0],
        [0, 0],
        [2, 0],
      ],
    ],
    [
      's119',
      2174,
      [
        [0, 1],
        [0, 2],
        [0, 2],
      ],
    ],
  ]) {
    for (const [j, pair] of slots.entries()) {
      const n = first + j
      const values = [old, save].map((w) => objectState(w, scene, n, 0))
      assert.deepEqual(values, pair, `e${n}`)
      states.push([n, ...values])
    }
  }
  for (const [scene, n, ip] of [
    ['s108', 1998, 19199],
    ['s108', 1999, 19211],
    ['s128', 2245, 19311],
  ]) {
    if (save.gs) assert.equal(save.gs.allEventObjects[n].triggerLabel, `L_${ip}`)
    else
      assert.deepEqual(save.world.script.behaviors.entities[scene][`e${n}`].trigger.selection, {
        kind: 'use',
        value: 'legacy-001',
      })
  }
  if (save.gs) {
    const actors = save.gs.allEventObjects
    assert.deepEqual([actors[2005].triggerMode, actors[2002].triggerResume.ip], [0, 19266])
  } else {
    const actors = save.world.script.behaviors.entities.s108
    assert.deepEqual(actors.e2005.triggerActivation, { kind: 'disabled' })
    assert.deepEqual(actors.e2002.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: 'phase-002' },
    })
  }
  return states
}
