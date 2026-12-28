import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { exorcism, stairExit } from './capital-exorcism.mjs'
import { marketState, stairs, waiter } from './capital-market-evidence.mjs'
import { poses } from './capital-motion.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { taoist } from './capital-taoist.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows, compact, leader } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  scripts: [
    [19311, 19363, 's128'],
    [19364, 19445, 's119'],
    [19446, 19607, 's126'],
  ],
  scenes: ['s127', 's128', 's119', 's126'],
  ports: [15685],
  lengths: [17, 21],
  heldAfter: [10, 23],
  repeats: { 15685: [3] },
  prompts: [19352],
  answers: { 19311: { yes: true, delta: -15000 } },
  calls: [
    ['s127', 2222, 15685],
    ['s128', 2245, 19311, 'legacy-001'],
    ['s119', null, 19364, 'legacy-001'],
    ['s126', null, 19446],
  ],
  contacts: [
    ['s127', 'e2222', [57, 13, 0]],
    ['s128', 'e2245', [119, 65, 0]],
  ],
  input: [
    ['ask-exorcist', 0, 's128', 2245],
    ['hefty-fee', 8, 's128', null, 'hire-exorcist'],
    ['deal', 1, 's128'],
    ['at-the-estate', 13, 's119'],
    ['failed-exorcism', 21, 's126'],
  ],
}
function transfers({ commands, game }, rows, scenes) {
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 3)
  const masked = new Set()
  const fades = cuts.map((cut, i) => {
    const [load, place, x, y] = [
      [15686, 15687, 800, 464],
      [19359, 19372, 864, 1472],
      [19443, 19446, 512, 640],
    ][i]
    assert.equal(commands[load].sceneId, Number(scenes[i + 1].slice(1)) + 1)
    assert.equal(commands[place].opcode, 70)
    const full = rows[cut.to + 1]
    const incoming = cameraAt(destination(commands[place].operands))
    return inspectCurtain({
      game,
      rows,
      cut,
      masked,
      ip: load,
      scenes: scenes.slice(i, i + 2),
      departing: cameraAt([x, y]),
      incoming,
      hold: i > 0,
      firstFullInk: i === 1 ? () => [full.slots, full.marks] : undefined,
      fullCamera: i === 2 ? [660, 442] : incoming,
    })
  })
  return { masked, fades }
}
function cameraOk(q) {
  const [x, y] = q.world.camera
  if (q.world.scene === 's126') return x >= 656 && x <= 696 && x - 656 === 2 * (y - 440)
  assert.deepEqual([x, y], cameraAt(leader(q).position))
  return true
}
function castState(ctx, game, resumed) {
  const marks = ctx.story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.command.opcode === 73 : c.occurrence.command.command?.kind === 'setEntityState'),
  )
  return (id, _row, pass, i) => {
    if (i && id === 'e2216') return resumed.active(pass)
    if (['e2174', 'e2177', 'e2178', 'e2179', 'e2180', 'e2181'].includes(id)) return true
    if (['e2175', 'e2176'].includes(id)) return false
    if (['e2217', 'e2218', 'e2219', 'e2220'].includes(id)) {
      const q = marks
        .filter((c, j) => !game || marks[j + 1]?.ip !== c.ip)
        .findLast(
          (c) =>
            (i || c.order < pass.order) &&
            (game
              ? `e${c.command.operands[0] === 65535 ? c.actor : c.command.operands[0] - 1}`
              : c.occurrence.command.command.target?.entity) === id,
        )
      if (q) return !!(game ? q.command.operands[1] : q.occurrence.command.command.state)
      return id === 'e2217' || id === 'e2218'
    }
  }
}
// L35710 retries an idle pose at random. Bind each glass lift to its
// own command instead of assuming the patron always chooses the same arm.
function patron(ctx, room, src, game) {
  const id = 'e2242'
  const commands = ctx.story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 2242 && c.command.opcode === 20
        : c.occurrence?.command?.command?.target?.entity === id &&
          c.occurrence.command.command.kind === 'setEntityFrame'),
  )
  assert(commands.length)
  let p = 0,
    f = 0
  for (const v of room) {
    while (commands[p]?.order < v.pass.order) {
      const q = commands[p++]
      if (game) assert([35709, 35712, 35715, 35717, 35719, 35721].includes(q.ip))
      f = game ? src.commands[q.ip].operands[0] : q.occurrence.command.command.frame
      assert(Number.isInteger(f) && f >= 0 && f <= 3)
    }
    checkPose(v, game, id, [912, 1400], 0, f)
  }
  return p
}
function held(ctx) {
  const { save } = ctx
  const values = [],
    prior = JSON.parse(ctx.original)
  for (const [s, n, before, after] of [
    [128, 2245, 2, 0],
    [108, 2002, 2, 0],
    [119, 2174, 1, 1],
    [119, 2175, 2, 0],
    [119, 2176, 2, 0],
    [126, 2217, 1, 0],
    [126, 2218, 1, 0],
    [126, 2219, 0, 0],
    [135, 2326, 0, 2],
  ]) {
    const read = (w) => objectState(w, `s${s}`, n, [2245, 2217, 2218].includes(n) ? before : 0)
    assert.deepEqual([read(prior), read(save)], [before, after], `L19603: e${n}`)
    values.push([n, after])
  }
  if (save.gs) assert.equal(save.gs.sceneOnEnterOverride[109], 19695)
  else
    assert.deepEqual(save.world.script.behaviors.scenes.s108.onEnter.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
  return values
}

export const taoistSource = () => requestSource({ ...taoist, cameraOk }, stage)
export async function inspectTaoist(ctx, source) {
  const { r } = ctx,
    game = r.engine === 'game'
  const { painted, plain, runs, asked } = await requestPages(ctx, source)
  const resumed = ctx.fresh && stairExit(ctx.fresh, ctx.save, game, false)
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    heldAfter: [9, 22],
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    interactions: () => runs,
    track: 53,
    trackAt: (q) =>
      q.world.scene === 's128' && q.fading && q.effects.held
        ? 0
        : ['s127', 's128'].includes(q.world.scene)
          ? 53
          : 32,
    musicChanges: [
      ['music-stop', 53],
      ['music-start', 32],
    ],
    transitions: transfers,
    active: castState(ctx, game, resumed),
    special(c, src, views, actors, pages) {
      const [tavern, upper, chamber, ritual] = views[0].rooms
      const excluded = [
        'e2223',
        'e2245',
        'e2242',
        'e2181',
        'e2216',
        'e2217',
        'e2218',
        'e2219',
        'e2220',
      ]
      const fixed = fieldCast(views, actors, src, game, new Set(excluded))
      const steps = stairs(tavern, true)
      const residents = capitalResidents(c, src, views, actors)
      const waiterRoute = waiter(tavern, game, src.commands)
      const cast = exorcism(c, ritual, chamber, pages)
      if (resumed) cast.restored = resumed.inspect(views[1].rooms[0])
      const client = patron(c, upper, src, game)
      const facing = poses(upper, game, 'e2245', [
        [880, 1480, 3, 3],
        [880, 1480, 1, 1],
      ])
      assert(facing[1].id <= pages[0].frame)
      const path = [tavern, upper, ...(views[1]?.rooms ?? [])].map((room) =>
        compact(room, (v) => partyAt(v.row, [7, 2])),
      )
      const flags = held(c)
      const state = marketState(c)
      assert.deepEqual(r.after, { ...r.before, money: r.before.money - 15000 })
      return { shared: { state, steps, path, flags }, client, fixed, waiterRoute, residents, cast }
    },
  })
  const [q] = asked
  result.side.witnesses.push({ id: `fee-${q.ids[0]}`, frame: q.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareTaoist = async (g, r) => compareSide(g, r, await taoistSource(), inspectTaoist)
