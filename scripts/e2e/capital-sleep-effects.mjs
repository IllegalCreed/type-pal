import assert from 'node:assert/strict'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows } from './suzhou-world-draws.mjs'

const rooms = ['s108', 's116', 's115', 's118', 's114']
// L19747..67 changes object state, not the sprite frame. Read the indexed
// event object for its resting pose, even when the change was off camera.
const asleep = [
  [114, 2132],
  [114, 2133],
  [115, 2147],
  [118, 2170],
  [121, 2198],
  [108, 2007],
  [108, 2008],
  [119, 2183],
  [119, 2184],
  [119, 2185],
]
const awake = [
  [108, 1998],
  [108, 1999],
  [114, 2130],
  [114, 2131],
  [116, 2150],
  [118, 2164],
  [118, 2165],
  [118, 2166],
  [121, 2197],
  [119, 2174],
]
export const sleepActors = [...asleep, ...awake].map(([, n]) => `e${n}`)

function switches(ctx, source, begin) {
  const commands = begin ? ctx.story.causes.filter((c) => c.phase === 'command') : []
  const result = new Map()
  const prior = JSON.parse(ctx.original)
  for (const [i, [s, n]] of [...asleep, ...awake].entries()) {
    const scene = `s${s}`,
      id = `e${n}`
    const state = i < asleep.length ? 2 : 0
    const initial = state || n === 2174 ? 0 : 2
    const ip = 19747 + i + Number(i >= 14)
    assert.deepEqual(source.commands[ip], { op: 'raw', opcode: 73, operands: [n + 1, state, 0] })
    const before = objectState(prior, scene, n, initial)
    if (!begin) assert.equal(before, state, `missing sleep state ${id}`)
    else if (state) assert.equal(before, 0, `premature sleeper ${id}`)
    assert.equal(objectState(ctx.save, scene, n, initial), state, `sleep persistence ${id}`)
    let order
    if (begin) {
      const matches = commands.filter((c) => {
        if (ctx.r.engine === 'game') return c.ip === ip
        const q = c.occurrence.command.command
        return (
          q?.kind === 'setEntityState' &&
          q.target.scene === scene &&
          q.target.entity === id &&
          q.state === state
        )
      })
      // L19747 is first touched while closing the last page. Game re-enters
      // that same opcode on confirmation before the state writes begin.
      if (ctx.r.engine === 'game' && ip === 19747) {
        assert.equal(matches.length, 2)
        assert.equal(matches[1].runId, matches[0].runId)
      } else assert.equal(matches.length, 1, `missing sleep switch ${id}`)
      order = matches.at(-1).order
    }
    result.set(id, { scene, before, state, order })
  }
  return result
}

// Egress from the manor changes the active wave but keeps the nine
// entry hooks. The river scene restores only the guards who were sent
// from their normal posts to investigate the man in the water.
function sleepState(ctx, source, changes) {
  const begin = ctx.r.fragment === '113'
  const witnesses = ctx.r.fragment === '113-witnesses'
  const rescued = ctx.r.fragment === '114'
  const supplies = ctx.r.fragment === '115'
  const ritual = ctx.r.fragment === '116'
  assert(begin || witnesses || rescued || supplies || ritual)
  const prior = JSON.parse(ctx.original)
  const { save } = ctx
  const wave = (w) =>
    w.gs
      ? [w.gs.wScreenWave, w.gs.sWaveProgression]
      : [
          w.world.script.vars['sys:screenWave'] ?? 0,
          w.world.script.vars['sys:waveProgression'] ?? 0,
        ]
  assert.deepEqual(
    [wave(prior), wave(save)],
    [
      [begin || supplies ? 0 : 2, 0],
      [begin || supplies ? 2 : 0, 0],
    ],
  )
  const hooks = []
  for (let ip = 19782; ip <= 19790; ip++) {
    const op = source.commands[ip]
    assert.deepEqual([op.opcode, op.operands[1]], [109, 19792])
    const n = op.operands[0] - 1,
      id = `s${n}`
    if (ritual) {
      if (save.gs) assert.equal(save.gs.sceneOnEnterOverride[n + 1], 20697, id)
      else
        assert.deepEqual(
          save.world.script.behaviors.scenes[id].onEnter.selection,
          {
            kind: 'use',
            value: [114, 115, 118, 119, 123, 124].includes(n) ? 'legacy-003' : 'legacy-002',
          },
          id,
        )
    } else if (save.gs) {
      // Game consumes the override into the resident scene binding on entry.
      // Other rooms must still carry their queued change.
      const visited = (!begin && [114, 115, 116, 118].includes(n)) || (supplies && n === 119)
      const queued = save.gs.sceneOnEnterOverride[n + 1]
      if (visited) {
        assert.equal(queued, undefined, id)
        assert.equal(save.gs.sceneOnEnterIp[n + 1], 19792, id)
      } else assert.equal(queued, 19792, id)
    } else {
      const expected = [114, 118, 119, 123, 124].includes(n) ? 'legacy-002' : 'legacy-001'
      assert.deepEqual(
        save.world.script.behaviors.scenes[id].onEnter.selection,
        { kind: 'use', value: expected },
        id,
      )
    }
    hooks.push(id)
  }
  const poses = []
  for (const [s, n] of asleep) {
    const pose = save.gs
      ? save.gs.allEventObjects[n].scriptedFrame
      : save.sceneRuntime?.[`s${s}`]?.entities?.[`e${n}`]?.fixedFrame
    const expected = { 2007: 3, 2008: 1, 2132: 3, 2133: 4, 2170: 2, 2183: 5, 2184: 3 }[n] ?? 0
    assert.equal(pose ?? 0, expected, `persisted pose of e${n}`)
    poses.push([n, expected])
  }
  const street = []
  for (const [n, initial, before, sleep, after, ip] of [
    [1800, 1, 1, 0, 0],
    [1801, 1, 1, 0, 0],
    [1813, 2, 0, 0, 0],
    [1814, 0, 2, 0, 2, 20374],
    [1815, 2, 2, 0, 2, 20375],
    [1831, 2, 2, 0, 0],
    [1834, 0, 0, 2, 0, 20521],
    [1835, 0, 0, 2, 0, 20372],
    [1836, 0, 0, 2, 0, 20373],
    [1837, 0, 0, 1, 0, 20380],
    [1838, 0, 0, 0, 2, 20381],
    [2245, 2, 0, 0, 0],
    [2326, 0, 2, 2, 2],
  ]) {
    const scene = n === 2245 ? 's128' : n === 2326 ? 's135' : 's100',
      id = `e${n}`
    const pair = [prior, save].map((w) => objectState(w, scene, n, initial))
    const collected = ritual && n === 1838
    assert.deepEqual(
      pair,
      [
        begin ? before : supplies || ritual ? after : sleep,
        collected ? 0 : begin || witnesses ? sleep : after,
      ],
      id,
    )
    street.push([n, ...pair])
    if (begin || scene !== 's100') continue
    let order
    if ((rescued && ip) || collected) {
      const hit = ctx.story.causes.filter((c) => {
        if (c.phase !== 'command') return false
        if (save.gs) return c.ip === (collected ? 20536 : ip)
        const cmd = c.occurrence.command.command
        return cmd?.kind === 'setEntityState' && cmd.target.entity === id && cmd.state === pair[1]
      })
      // As at L19747, Game sees L20536 before and after confirmation.
      const waiting = save.gs && collected
      assert.equal(hit.length, waiting ? 2 : 1, `rescue switch ${id}`)
      if (waiting) assert.equal(hit[0].runId, hit[1].runId)
      order = hit.at(-1).order
    }
    changes.set(id, { scene, before: pair[0], state: pair[1], order })
  }
  return { poses, hooks, street }
}

// On a Reforge entry with prepare, the outgoing curtain reuses the
// last composed image. No wave rows are drawn again on that canvas.
// Certify each reused frame from its actual waved source and require
// the very first new paint to carry the destination's own wave.
function heldWaves(rows, affected) {
  const held = new Set()
  for (const { from, firstBlack, end, to } of blackoutWindows(rows)) {
    const origin = rows[from - 1],
      target = rows[to + 1]
    if (
      !affected.includes(origin.world.scene) ||
      !affected.includes(target.world.scene) ||
      origin.world.scene === target.world.scene
    )
      continue
    const landing = rows.findIndex(
      (q, i) => i >= firstBlack && q.painted && q.world?.scene === target.world.scene,
    )
    assert(landing >= firstBlack && landing <= end + 1, 'missing estate wave reveal')
    for (const q of [origin, rows[landing]]) {
      assert(q.painted && !q.effects.held)
      assert.equal(q.effects.wave, 2)
      assert.equal(q.effects.fieldMotion.wave[0], 2)
    }
    for (const q of rows.slice(from, landing)) {
      const key = `held estate wave ${q.id}`
      assert(q.effects.held && !q.painted, key)
      assert.deepEqual(q.world, origin.world, key)
      assert.deepEqual(q.effects.fieldMotion, { wave: null, shift: 0 }, key)
      assert.equal(q.effects.wave, 0, key)
      const visible = 1 - q.effects.paletteFade
      // Canvas alpha and the two 8-bit luma samples round separately.
      assert(
        q.image.luma.every((v, i) => Math.abs(v - visible * origin.image.luma[i]) <= 2),
        key,
      )
      held.add(q.id)
    }
  }
  return held
}

export function sleepEffects(ctx, source) {
  const begin = ctx.r.fragment === '113'
  const game = ctx.r.engine === 'game'
  const changes = switches(ctx, source, begin)
  const state = sleepState(ctx, source, changes)
  function active(id, _row, pass, index) {
    const change = changes.get(id)
    if (change)
      return Boolean(
        change.order !== undefined && !index && pass.order < change.order
          ? change.before
          : change.state,
      )
  }
  const affected = begin
    ? rooms.slice(0, 1)
    : ctx.r.fragment === '115'
      ? ['s114', 's118', 's119']
      : ctx.r.fragment === '116'
        ? ['s119', 's118', 's114']
        : rooms
  const held = game ? new Set() : heldWaves(ctx.rows, affected)
  const waveAt = (q, i) => (affected.includes(q.world?.scene) && (i || !held.has(q.id)) ? 2 : 0)
  function audit(views, sources) {
    const waves = [],
      poses = []
    for (const [i, view] of views.entries()) {
      const rows = i ? ctx.reloaded : ctx.rows
      for (const q of rows) {
        assert.equal(q.effects.wave ?? 0, waveAt(q, i), `estate wave ${q.id}`)
        if (!waveAt(q, i) || q.effects.held || !q.painted) assert(!q.effects.fieldMotion?.wave)
        else assert.equal(q.effects.fieldMotion?.shift, 0)
      }
      for (const room of view.rooms) {
        const scene = room[0].row.world.scene
        if (!affected.includes(scene)) continue
        const cycles = waveCycle(rows.filter((q) => q.world?.scene === scene))
        assert(cycles > 0, `frozen wave in ${scene}`)
        waves.push([scene, cycles])
        for (const [id, change] of changes) {
          if (change.scene !== scene || !change.state || !sleepActors.includes(id)) continue
          const actor = sources.get(scene).get(id)
          assert.equal(actor.nSpriteFrames, 0)
          let draws = 0
          for (const v of room) {
            if (!active(id, v.row, v.pass, i)) continue
            if (checkPose(v, game, id, [actor.x, actor.y], actor.direction, actor.currentFrameNum))
              draws++
          }
          poses.push([id, actor.currentFrameNum, draws])
        }
      }
    }
    assert.deepEqual(
      waves.slice(0, affected.length).map(([scene]) => scene),
      affected,
    )
    return { waves, poses, sleepState: state }
  }
  return { active, waveAt, audit }
}
