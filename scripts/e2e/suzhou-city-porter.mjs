import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// L7102 and L7162 replay an idle beat on a hit. The retry count is local
// to each engine. Keep it separate from authored holds and stair steps.
// A slow walk is registered one tick before its first step in RF.
function program(commands) {
  const chance = (ip) => `p${101 - commands[ip].operands[0]}`
  const hold = (ip) => 100 * commands[ip].operands[0]
  const move = 'moveEntity',
    shift = 'nudgeEntity',
    gait = 'animEntity'
  const legs = (count) => Array.from({ length: count }, () => [move, 100]).flat()
  const stairs = (down) => [
    200,
    'repeat',
    shift,
    gait,
    down ? 100 : 200,
    shift,
    gait,
    ...(down ? [] : [100]),
  ]
  return [
    100,
    chance(7102),
    100,
    move,
    200,
    'down',
    'f0',
    hold(7106),
    ...legs(2),
    move,
    ...stairs(true),
    ...legs(3),
    move,
    200,
    chance(7162),
    hold(7163),
    ...legs(8),
    'left',
    'f0',
    hold(7173),
    ...legs(3),
    move,
    ...stairs(false),
    ...legs(1),
    move,
    hold(7229),
    move,
    hold(7231),
    ...legs(3),
    move,
    200,
  ]
}

function token(c) {
  if (c.kind === 'loop') {
    if (c.mode === 'while' && c.cond.kind === 'chance') return `p${c.cond.percent}`
    return c.mode
  }
  if (c.kind === 'repeat') {
    assert.equal(c.count, 11, 'porter stair count')
    return c.kind
  }
  if (c.kind === 'wait') return c.ms
  assert.deepEqual(c.target, { scene: 's025', entity: 'e480' }, 'wrong porter target')
  if (c.kind === 'setEntityFacing') return c.facing
  if (c.kind === 'setEntityFrame') return `f${c.frame}`
  return c.kind
}

function route({ commands, story }, trace) {
  const body = program(commands)
  const words = trace.filter((q) => q.phase === 'command')
  const saved = story.restoreCommits[0].payload.sceneRuntime.s025?.automatic?.e480
  if (saved)
    assert.deepEqual(
      saved.cursor.resume.frames,
      [{ index: 0, control: { kind: 'loop', phase: 'body' } }, { index: 3 }],
      'unproven porter resume',
    )
  const rolls = [0, 0]
  let index = 0
  const accept = (path, value) => {
    const e = words[index++]
    if (!e) return
    const o = e.occurrence
    const cmd = o.command.command ?? o.command
    assert.deepEqual([o.path, token(cmd)], [path, value], `wrong e480 action at ${e.tick}`)
    const next = words[index]
    if (!next) return
    const phase =
      cmd.kind === 'moveEntity' ? 'motion-slot-committed' : cmd.kind === 'wait' ? 'wait-end' : null
    const end = phase ? trace.find((q) => q.phase === phase && q.occurrence.id === o.id) : e
    assert(
      end && end.order < next.order && end.clock.frameId === next.clock.frameId,
      `delayed e480 action at ${e.tick}`,
    )
  }
  accept(['initial', 0], 'forever')
  for (let i = saved ? 3 : 0; index < words.length; i = (i + 1) % body.length) {
    const path = ['initial', 0, 'body', i]
    const value = body[i]
    accept(path, value)
    if (typeof value === 'string' && value.startsWith('p')) {
      const leaf = [...path, 'body', 0]
      while (equal(words[index]?.occurrence.path, leaf)) {
        accept(leaf, 100)
        rolls[Number(i !== 1)]++
      }
    }
    if (value === 'repeat')
      for (let j = 0; j < 11 && index < words.length; j++) {
        const stair = ['nudgeEntity', 'animEntity', 200]
        for (let k = 0; k < 6; k++) accept([...path, 'body', k], stair[k % 3])
      }
  }
  const last = trace.at(-1)
  assert(
    ['motion-slot-registered', 'runtime-wait-consumed', 'wait-remaining'].includes(last.phase) ||
      (last.phase === 'run-ended' &&
        trace.at(-2).phase === 'move-end' &&
        trace.at(-3).phase === 'motion-slot-cancelled'),
    'truncated e480',
  )
  return rolls
}

// PAL's 0x6C offsets and advances the pose in one operation. The RF
// nudge/animation pair must commit in that order in the same refresh.
// Require the new foot on the first actual paint, even while culled.
function stairs(game, trace, moves, views) {
  const offsets = moves.filter((m) => m.shift)
  if (!offsets.length) return []
  const words = trace.filter((q) => q.phase === 'command')
  const nudges = words.flatMap((q, i) =>
    q.occurrence.command.command?.kind === 'nudgeEntity' ? [i] : [],
  )
  const frames = []
  for (const [i, m] of offsets.entries()) {
    const down = m.ip < 7160
    const start = down ? 7109 : 7177
    const j = i % 24
    assert.equal(m.ip, start + (down && j === 23 ? 47 : 2 * (j + 1)), 'wrong e480 stair order')
    const phase = (j + 1) % 4
    const dir = down ? 3 : 1
    const pose = 3 * dir + cycle[phase]
    const key = `e480 split stair L_${m.ip}`
    const view = views.find((v) => v.pass.order > m.order)
    if (!game) {
      const n = nudges[i]
      const e = words[n],
        a = words[n + 1]
      assert(
        e &&
          a &&
          a.occurrence.command.command?.kind === 'animEntity' &&
          e.order < m.order &&
          m.order < a.order &&
          a.order < view?.pass.order &&
          e.tick === m.tick &&
          a.tick === m.tick &&
          e.clock.frameId === a.clock.frameId &&
          equal(a.clock, view.pass.causalFrame) &&
          view.pass.tick === m.tick,
        key,
      )
    }
    assert(view && view.pass.order < (offsets[i + 1]?.order ?? Infinity), key)
    checkPose(view, game, 'e480', m.point, dir, pose)
    frames.push([m.ip, view.row.id, pose, view.row.cast.some((a) => a.id === 'e480')])
  }
  return frames
}

export function porter(ctx, initial, moves, calls, views) {
  const { scene, game, story } = ctx
  assert.equal(scene, 's025')
  const trace = game
    ? []
    : story.causes.filter(
        (c) => c.occurrence?.self?.entity === 'e480' && c.occurrence.timing === 'auto',
      )
  const rolls = game
    ? [7102, 7162].map(
        (ip) =>
          calls.filter(
            (c, i) => c.ip === ip && calls[i + 1]?.ip === ip - 1 && calls[i + 1].tick === c.tick,
          ).length,
      )
    : route(ctx, trace)
  const windows = []
  for (const { row } of views) {
    if (!row.cast.some((a) => a.id === 'e480')) continue
    if (windows.at(-1)?.[1] === row.id - 1) windows.at(-1)[1] = row.id
    else windows.push([row.id, row.id])
  }
  const mark = (m) => [m.ip, m.tick, ...m.point]
  return {
    scene,
    initial,
    end: moves.at(-1)?.point ?? initial,
    rolls,
    landings: moves.filter((m) => m.arrived).map(mark),
    shifts: moves.filter((m) => m.shift).map(mark),
    stairFrames: stairs(game, trace, moves, views),
    windows,
  }
}
