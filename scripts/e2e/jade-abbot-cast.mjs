import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { abbotStride } from './jade-abbot-stride.mjs'
import { presses } from './story-dialogue-paint.mjs'
import {
  actorPose,
  asset,
  cameraAt,
  compact,
  hasInk,
  sprite,
  witness,
} from './story-world-frames.mjs'
import { explicitDissolves } from './suzhou-cave-stage.mjs'

const major = [
  'party',
  'party-member-1',
  'party-member-2',
  ...Array.from({ length: 15 }, (_, i) => `e${958 + i}`),
]
const candles = Array.from({ length: 7 }, (_, i) => `e${946 + i}`)
const pose = (row, id) => (sprite(row, id) ? actorPose(sprite(row, id)) : null)
const point = (p) => (p ? [...p.position, p.frame] : null)
function changes(frames, pick) {
  const out = []
  for (const row of frames) {
    const value = pick(row)
    if (!out.length || !same(out.at(-1).value, value)) out.push({ row, value })
  }
  return out
}
function lamps(frames, source) {
  const path = []
  for (const id of candles) {
    const obj = source.scenes.s058.eventObjects.find((o) => `e${o.id}` === id)
    const phase = Number(obj.autoLabel.slice(2)) - 35650
    const { opcode, operands } = source.commands[phase + 35650]
    assert.deepEqual([opcode, operands[0]], [20, phase + 1])
    const turns = changes(frames, (row) => sprite(row, id)?.frame ?? null)
    for (const { value: v } of turns) assert([null, 1, 2, 3].includes(v))
    for (const [i, { value: v }] of turns.entries()) {
      const prev = turns[i - 1]?.value
      if (v && prev) assert.equal(v, (prev % 3) + 1, `skipped or reversed lamp frame ${id}`)
    }
    // The PAL world clock pauses in a text wait. The independently rendered
    // clock keeps advancing. Compare visibility and test the full cycle on
    // each clock, including the relative phases of all seven lamps.
    assert.deepEqual(compact(turns.map(({ value: v }) => !!v)), [true, false, true, false])
    assert(turns.length > 4)
    for (const row of frames) {
      const p = sprite(row, id)
      if (!p) continue
      const { x, y } = obj
      const center = sprite(row, 'e949')
      assert(center)
      assert.deepEqual(actorPose(p), {
        id,
        position: [x, y],
        frame: ((center.frame - 1 + phase) % 3) + 1,
        facing: 'down',
        asset: 8,
        rect: [x - 7, y - 14, 14, 21],
      })
    }
    path.push({
      id,
      phase,
      turns: turns.length,
      visibility: changes(frames, (row) => !!sprite(row, id)).map(({ row, value }) => [
        row.world.scene,
        row.world.camera,
        value,
      ]),
    })
  }
  return path
}
function dissolves(ctx, frames, pages, game) {
  const layers = []
  let pass
  for (const row of frames) {
    if (row.effects.dither === null) {
      pass = undefined
      continue
    }
    if (!pass) {
      pass = []
      layers.push(pass)
    }
    pass.push(row)
  }
  assert.equal(layers.length, 4)
  // Only the first three are explicit commands. The temple exit is a scene entry.
  const targets = game ? [] : explicitDissolves(ctx, layers.slice(0, 3), 720)
  return layers.map((a, i) => {
    const first = a[0],
      last = targets[i] ?? a.at(-1)
    const caller = [11526, 11555, 11673, 11812][i]
    const next = [23, 27, 49, 56][i]
    const position = [
      [912, 1128],
      [704, 1024],
      [704, 1024],
      [1184, 560],
    ][i]
    assert.equal(pages.findIndex((p) => p.readyFrame >= first.id) + 1, next)
    assert.equal(first.effects.dither, 0)
    if (!targets[i]) assert(last.effects.dither >= 69 && last.effects.dither <= 72)
    for (const [j, row] of a.entries()) {
      if (game) assert.equal(row.effects.caller, caller)
      if (j) assert(row.effects.dither >= a[j - 1].effects.dither)
      assert(!hasInk(row))
      assert.deepEqual(
        [row.world.camera, sprite(row).position, row.world.scene],
        [cameraAt(position), position, i === 3 ? 's057' : 's058'],
      )
    }
    const ms = last.atMs - first.atMs
    // Opcode 0073 traverses 72 phases. PAL also presents phase 72 and
    // dispatches on a different clock than requestAnimationFrame.
    const target = i === 3 ? 2160 : 720
    assert(Math.abs(ms - target) <= 100, `L${caller} dissolve ${ms}`)
    return { caller, first: first.id, last: last.id, ms }
  })
}
function choreography(paths) {
  const values = (id) => paths[id].map((a) => point(a.value))
  assert.deepEqual(values('e958'), [[656, 1000, 1], [656, 1000, 3], null, [656, 1000, 3], null])
  assert.deepEqual(values('e960'), [
    null,
    [832, 1088, 3],
    [816, 1080, 5],
    [800, 1072, 3],
    [784, 1064, 4],
    [768, 1056, 3],
    null,
  ])
  assert.deepEqual(values('e961'), [null, [656, 1000, 9], null])
  assert.deepEqual(values('e962'), [null, ...[0, 1, 0, 1].map((f) => [656, 1000, f]), null])
  assert.deepEqual(values('e963'), [null, [656, 1000, 0], null])
  assert.deepEqual(values('e972'), [null, [976, 1160, 1], null])
  const at = (id, i) => paths[id].at(i).row.atMs
  const cadence = (id, from, to, count) => {
    const ms = at(id, to) - at(id, from)
    assert(Math.abs(ms - count * 100) < 65, `${id} move ${from}→${to}: ${ms}`)
  }
  assert.equal(paths.e959.length, 40)
  cadence('e959', 2, -1, 37)
  cadence('e960', 1, 5, 4)
  // L11461 and L11463 overlap the guide's walk. The hero turns up then
  // faces left again while the guide leaves. Compare the two clocks.
  assert(Math.abs(at('party', 1) - at('e959', 2) - 1500) < 65)
  cadence('party', 1, 2, 22)
  for (const [id, len, enter, exit] of [
    ['e968', 15, 6, 6],
    ['e969', 37, 14, 18],
    ['e970', 38, 16, 19],
    ['e971', 38, 16, 19],
  ]) {
    assert.equal(paths[id].length, len, id)
    cadence(id, 1, 1 + enter, enter)
    cadence(id, -1 - exit, -1, exit)
  }
}
// A pose can slip by one presentation without changing its compressed path.
// Anchor the PAL commands to the actual key deliveries on each clock.
function verifyBows({ r, steps }, frames, raw) {
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([raw[11608].opcode, raw[11610].operands], [5, [963, 1, 0]])
  const changes = [
    [36, 11610, 0],
    [38, 11621, 1],
    [41, 11639, 0],
    [47, 11666, 1],
    [48, 11671, undefined],
  ].map(([page, ip, pose]) => {
    const { opcode, operands } = raw[ip]
    if (ip === 11671) assert.deepEqual([opcode, operands], [73, [963, 0, 0]])
    else if (ip !== 11610) assert.deepEqual([opcode, operands], [22, [963, 0, pose]])
    const key = keys[page - 1]
    const next = frames.findIndex((f) => f.atMs > key.atMs)
    assert(next > 0 && frames[next - 1].id >= r.pages[page - 1].readyFrame)
    assert(!hasInk(frames[next]), `L${ip} clear`)
    // L11608 presents the old actor once before L11610 in Game.
    const first = next + Number(ip === 11610 && r.engine === 'game')
    return { first, ip, pose }
  })
  let state
  for (const [i, row] of frames.entries()) {
    if (i === changes[0]?.first) state = changes.shift()
    assert.equal(sprite(row, 'e962')?.frame, state?.pose, `L${state?.ip} e962 frame ${row.id}`)
  }
  assert.equal(changes.length, 0)
}
export function abbotCast(ctx, source) {
  const { rows, r } = ctx
  const visible = rows.filter((f) => f.lit)
  const game = r.engine === 'game'
  assert.deepEqual(compact(visible.map((f) => [f.world.scene, asset(f.effects.music) ?? 0])), [
    ['s058', 10],
    ['s058', 0],
    ['s057', 0],
    ['s057', 78],
  ])
  for (const row of rows) {
    assert(!row.black && !row.backdropBlack, `black frame ${row.id}`)
    if (!row.world) {
      assert(row.effects.battle || row.slots.some((t) => t.slot === 'narration'))
      continue
    }
    if (row.effects.held) {
      assert(game && !row.painted && !hasInk(row) && row.world.scene === 's058')
      continue
    }
    assert(
      row.lit &&
        !row.fading &&
        !row.effects.nightPalette &&
        !row.effects.shake &&
        !row.effects.wave,
    )
    if (!game) assert.deepEqual(row.effects.tint, [255, 255, 255])
    assert.deepEqual(row.world.camera, cameraAt(sprite(row).position))
    assert.equal(row.world.map, row.world.scene === 's058' ? 'map-071' : 'map-125')
    for (const p of row.cast)
      assert(major.includes(p.id) || candles.includes(p.id), `unexpected ${p.id}`)
  }
  const after = visible.filter((f) => f.world.scene === 's057')
  for (const row of after) {
    assert.equal(row.cast.length, 3)
    assert.deepEqual(
      major.slice(0, 3).map((id) => point(sprite(row, id))),
      [
        [1184, 560, 9],
        [1168, 552, 9],
        [1152, 544, 9],
      ],
    )
  }
  const fades = dissolves(ctx, visible, r.pages, game)
  assert.equal(fades.at(-1).first, after[0].id)
  const paths = Object.fromEntries(major.map((id) => [id, changes(visible, (f) => pose(f, id))]))
  verifyBows(ctx, visible, source.commands)
  choreography(paths)
  const stride = abbotStride(ctx, source.commands, paths, visible)
  const actorPaths = major.map((id) => [
    id,
    paths[id].map(({ row, value }) => [
      r.pages.findIndex((p) => p.readyFrame >= row.id) + 1,
      major.indexOf(id) < 3 && value && value.frame % 3 && stride.launch === 0
        ? { ...value, frame: value.frame + (value.frame % 3 === 1 ? 1 : -1) }
        : value,
    ]),
  ])
  const snapshots = r.pages.map((p) => visible.find((f) => f.id === p.readyFrame))
  const tableau = snapshots.map((f) => [
    f.world.scene,
    f.world.camera,
    major.map((id) => pose(f, id)),
  ])
  const lampsById = lamps(visible, source)
  const camera = compact(visible.map((f) => f.world.camera))
  assert.equal(camera.length, 33)
  const occlusion = compact(visible.map((f) => witness(f).occlusion))
  const crossings = visible.filter(
    (f) =>
      same(sprite(f).position, [720, 1032]) &&
      same(sprite(f, 'party-member-1')?.position, [720, 1032]),
  )
  assert(crossings.length)
  for (const f of crossings)
    assert(
      sprite(f).drawOrder < sprite(f, 'party-member-1').drawOrder,
      `Zhao must cover Li at frame ${f.id}`,
    )
  return {
    shared: {
      camera,
      actorPaths,
      tableau,
      occlusion,
      candleWindows: lampsById.map((x) => x.visibility),
    },
    cast: {
      stride,
      fades,
      lamps: lampsById,
      overlap: crossings[0].id,
      observed: visible.length,
      paths: major.map((id) => [id, paths[id].length]),
    },
  }
}
export function verifyAbbotState({ save }) {
  if (!save) return
  const expected = [...Array(18).fill(0), 1]
  const gs = save.gs
  if (gs) {
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.partyMembers,
        gs.party,
        gs.sceneOnEnterIp[58],
        gs.allEventObjects[926].triggerLabel,
      ],
      [58, 78, [0, 1, 2], { x: 1184, y: 560, facing: 'right' }, 11817, 'L_9700'],
    )
    assert.deepEqual(
      expected.map((_, i) => gs.allEventObjects[954 + i].sState),
      expected,
    )
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 1184 - 16 * i, y: 560 - 8 * i, dir: 'right' })),
    )
  } else {
    const { script } = save.world
    assert.deepEqual(save.position, {
      sceneId: 's057',
      pos: { col: 72, row: -2, height: 0 },
      facing: 'right',
    })
    assert.deepEqual(
      expected.map((_, i) => script.entityState.s058[`e${954 + i}`]),
      expected,
    )
    assert.deepEqual(script.behaviors.entities.s054.e926.trigger.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
    assert.deepEqual(
      save.formation.trail.map(({ pos, dir }) => [pos.col, pos.row, pos.height, dir]),
      Array.from({ length: 6 }, (_, i) => [72 - i, -2, 0, 'right']),
    )
  }
}
