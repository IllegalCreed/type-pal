import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { partyAt, stairCurtain } from './yangzhou-field-cast.mjs'
import { caseHandoff, mansionDay } from './yangzhou-mansion-compare.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { crossing, stairGait, stepsDown } from './yangzhou-pickup-compare.mjs'
import { scored } from './yangzhou-pursuit-compare.mjs'
import { well } from './yangzhou-well.mjs'

const team = ['lin-yueru', 'li-xiaoyao']
const assets = [7, 2]
const feet = (q) => partyAt(q, assets)
function stairs(commands) {
  const op = script(commands)
  assert.deepEqual(op(13045, 4), [36365 - 65536, 0, 0])
  // L13045 starts at the first cell inside the stair's touch area,
  // one tile west of e1688's anchor. No implicit snap to the anchor.
  let x = 1504,
    y = 1168
  const poses = [[x, y]]
  for (let k = 0; k < 3; k++) {
    const ip = 36365 + 9 * k
    assert.deepEqual(op(ip, 21), [2, 0, 0])
    for (let n = 1; n <= 4; n++) {
      const [dx, dy] = op(ip + 2 * n - 1, 110)
      assert.deepEqual(op(ip + 2 * n, 9), [0, 0, 0])
      x += dx
      y += dy
      poses.push([x, y])
    }
  }
  assert.deepEqual(poses.at(-1), [1600, 1072])
  return poses
}
function transfers(config, rows, scenes) {
  const path = stairs(config.commands)
  // L15365 draws Li's portrait and title on Game's very first
  // fully bright frame. No glyph or prior dialogue may cross the fade.
  const firstFullInk = (ip) =>
    ip === 13411 && config.game
      ? [
          [{ slot: 'top', speaker: '李逍遥∶', portrait: 2, lines: [], portraitLayout: true }],
          [
            ['portrait', 2, 9, 10, 78, 91],
            ['title', '李逍遥∶', 80, 8],
          ],
        ]
      : [[], []]
  return crossing(
    { ...config, firstFullInk, faceAfterLanding: new Map([[13411, 3]]) },
    rows,
    [...scenes, 's092'],
    [
      [13411, [544, 288]],
      [13047, path.at(-1)],
    ],
    assets,
  )
}
function checkWell(ctx, source, views, _, pages) {
  const game = ctx.r.engine === 'game'
  for (const phase of ['back-to-the-street', 'upper-well-stairs']) {
    const leg = ctx.r.route.legs.find((q) => q.phase === phase)
    assert.equal(
      standingInputFinding(leg, ctx.story.inputs, ctx.r.standingInputs?.[phase], 2),
      null,
    )
  }
  const calls = interactiveRuns(ctx.story, game)
  assert.deepEqual(
    calls.map((q) => (game ? q.ip : q.author?.entity)),
    game ? [12940, 14040, 13409, 15363, 13045] : ['e1625', 'e1609', undefined, 'e1688', undefined],
  )
  // The street entry L14040 is empty. The second staircase stays on
  // the same map. Only Reforge re-enters the music-only hook, without
  // restarting 81. The track transitions and caller are both checked.
  assert.deepEqual(source.commands[14040], { op: 'end', label: 'L_14040' })
  if (!game) {
    const hook = calls.at(-1)
    assert.deepEqual([hook.scene, hook.stage], ['s092', 'legacy-002'])
    assert.deepEqual(
      ctx.story.causes
        .filter((c) => c.phase === 'command' && c.runId === hook.runId)
        .map((c) => c.occurrence.command.command),
      [{ asset: 'music.pal.081', kind: 'playMusic' }],
    )
  }
  const kit = caseHandoff(ctx, team, team, [['s084', 1609, 0]])
  // The gourd is outside the viewport at the stair landing. Reforge
  // stores only overrides. Check its actual materialization and the
  // absence of a write, rather than assuming a missing key means visible.
  const gourd = ctx.story.events.filter(
    (q) => q.scene === 's092' && q.kind === 'actor' && q.id === 'e1690' && q.state,
  )
  assert(gourd.length)
  for (const { state: q } of gourd)
    assert.deepEqual(
      [q.position, q.visible, q.state, q.sprite, q.frame],
      [game ? [848, 1528] : [122, 69, 0], true, 1, 381, 0],
    )
  if (game) assert.equal(ctx.save.gs.allEventObjects[1690].sState, 1)
  else assert.equal(ctx.save.world.script.entityState.s092?.e1690, undefined)
  const { emitted } = eavesAudio(ctx, source)
  const rooms = views[0].rooms
  const wall = stepsDown(source, rooms, assets)
  const wellFrames = rooms.at(-1).map((w) => w.row)
  const moves = changeRows(wellFrames, (q) => leader(q).position)
  const expected = stairs(source.commands)
  const climb = moves.slice(-expected.length - 1, -1)
  assert.deepEqual(
    climb.map((q) => leader(q).position),
    expected,
  )
  assert.equal(wall.firstFoot, 1)
  assert.equal(stairGait(rooms.at(-1), climb, 'up'), 2)
  for (const [i, row] of climb.entries()) {
    if (!i) continue
    assert.equal(leader(row).facing, 'up')
    const dt = row.atMs - climb[i - 1].atMs
    assert(Math.abs(dt - (i === 1 ? 200 : 100)) < 80, `L36365 step ${i} at ${dt}`)
  }
  const entrance = wellFrames[0],
    landing = moves.at(-1)
  // L13411 seeds the trail with the approach facing. L13412 turns
  // only Yueru. Li must retain the original trail until she clears it.
  assert.deepEqual(leader(entrance).position, [512, 304])
  assert.deepEqual(compact(wellFrames, feet).slice(0, 4), [
    [
      [512, 304, 'right'],
      [528, 312, 'left'],
    ],
    [
      [528, 312, 'right'],
      [528, 312, 'left'],
    ],
    [
      [544, 320, 'right'],
      [496, 296, 'left'],
    ],
    [
      [560, 328, 'right'],
      [512, 304, 'right'],
    ],
  ])
  assert.deepEqual(leader(landing).position, [544, 1696])
  assert.equal(leader(landing).facing, 'up')
  for (const p of pages)
    assert.deepEqual(leader(wellFrames.find((q) => q.id === p.frame)).position, [512, 304])
  const party = views.flatMap((v) => v.rooms.map((room) => compact(room, ({ row }) => feet(row))))
  return {
    shared: { kit, party },
    wall,
    climb: climb.map((q) => q.id),
    landing: landing.id,
    emitted,
  }
}
export function inspectWell(ctx, source) {
  const outgoing = stairCurtain(
    ctx.r.engine === 'game',
    ctx.rows,
    1,
    [1440, 960],
    [384, 1584],
    ctx.story,
  )
  return inspectScene(ctx, source, {
    inputs: [
      ['search-the-well', 'search e1609'],
      ...Array(2).fill(['well-entrance', 'confirm the fully drawn story page']),
    ],
    lengths: [98, 93, 148, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s086', 'e1625', [89, -8, 0]],
      ['s084', 'e1609', [35, 1, 0]],
      ['s092', 'e1688', [120, 26, 0]],
    ],
    ...scored(ctx, [11, 81]),
    ports: [],
    transitions: transfers,
    beforeReveal: (prior) => outgoing.has(prior),
    active: changesFor(ctx, { e1609: [true, false] }, mansionDay),
    special: checkWell,
  })
}
export async function compareWell(g, r) {
  return compareSide(g, r, await sideSource(well, [[15363, 15373]]), inspectWell)
}
