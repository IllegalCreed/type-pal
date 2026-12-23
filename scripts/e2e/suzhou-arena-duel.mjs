import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { activeWorldTicks, compact, pixel } from './suzhou-world-draws.mjs'

const ids = ['e547', 'e549']
const origin = [
  [1088, 688, 0],
  [1120, 704, 0],
]
const signed = (x) => (x >= 32768 ? x - 65536 : x)
function raw(c, id) {
  if (c.opcode === 20) return [id, c.operands[0]]
  if (c.opcode === 125) return [id, signed(c.operands[1]), signed(c.operands[2])]
  if (c.opcode === 71) return ['sound', c.operands[0]]
}
function authored(c) {
  if (c.kind === 'setEntityFacing') assert.equal(c.facing, 'down', 'arena facing')
  if (c.kind === 'setEntityFrame') return [c.target.entity, c.frame]
  if (c.kind === 'nudgeEntity') return [c.target.entity, c.dx, c.dy]
  if (c.kind === 'playSound') return ['sound', Number(c.asset.split('.').at(-1))]
}
function paint(state, actions) {
  const next = state.map((p) => p.slice())
  for (const [id, a, b] of actions) {
    if (id === 'sound') continue
    const p = next[ids.indexOf(id)]
    if (b === undefined) p[2] = a
    else {
      p[0] += a
      p[1] += b
    }
  }
  return next
}

// L_8150 launches the challenger in the same tick. A random retry of
// L_8148 costs one idle beat. L_8162/63 select either a reset or one of
// two shorter exchanges. Keep the two actors and weapon sounds together.
function exchanges(commands) {
  const action = (lin, opponent) =>
    [lin && raw(commands[lin], ids[0]), opponent && raw(commands[opponent], ids[1])].filter(Boolean)
  const open = [action(8148), [], action(8150, 8192)]
  for (let i = 0; i < 10; i++) open.push(action(8151 + i, i < 9 ? 8193 + i : null))
  open.push([])
  const parry = [
    [],
    [],
    action(8164, 8202),
    action(8165),
    action(8166),
    action(8167, 8205),
    action(8168, 8206),
    action(8169, 8207),
    action(null, 8208),
    [],
    action(null, 8210),
    [],
    action(8171),
    [],
  ]
  const jump = [
    [],
    action(8174, 8183),
    action(8175, 8184),
    action(8176, 8185),
    action(8177),
    action(null, 8187),
    action(null, 8188),
    action(null, 8189),
    action(8179, 8190),
    action(8180),
    [],
  ]
  // Each L_8162 chooses again, including when a save resumes in the
  // middle of an attack. Share the actual successors instead of stopping
  // after a fixed number of exchanges.
  const rounds = [open, parry, jump].map((sequence) =>
    sequence.map((actions) => ({ actions, next: [] })),
  )
  const [start, counter, leap] = rounds
  for (const beats of rounds) {
    for (let i = 1; i < beats.length; i++) beats[i - 1].next.push(beats[i])
    beats.at(-1).next.push(start[0])
  }
  start.at(-1).next.push(counter[0], leap[0])
  return rounds
}

function savedPoses(story, game) {
  const { payload: saved } = suzhouEntry(story, game)
  if (game)
    return ids.map((id) => {
      const e = saved.gs.allEventObjects[id.slice(1)]
      return [e.x, e.y, e.scriptedFrame]
    })
  return ids.map((id) => {
    const { col, row } = saved.world.script.entityPos.s032[id]
    return [...pixel([col, row], false), saved.sceneRuntime.s032.entities[id].fixedFrame ?? 0]
  })
}

function actions(story, commands, game, reload) {
  const calls = streetCommands(story, 'e547', game)
  if (!reload) {
    const retry = commands[8149].operands[0]
    if (game) {
      const gates = calls.filter((c) => c.ip === 8149)
      assert(
        gates.length && gates.every((c) => equal(c.command.operands, commands[8149].operands)),
        'wrong arena retry probability',
      )
    } else {
      const gates = calls.filter((c) => c.command.mode === 'while')
      const cond = { kind: 'not', cond: { kind: 'chance', percent: retry - 1 } }
      assert(
        gates.length && gates.every((c) => equal(c.command.cond, cond)),
        'wrong arena retry probability',
      )
    }
  }
  const stream = game
    ? story.causes
        .filter(
          (c) => c.phase === 'command' && c.channel === 'auto' && [547, 549].includes(c.actor),
        )
        .map((c) => ({ at: c.atMs, tick: c.tick, word: raw(c.command, `e${c.actor}`) }))
    : calls.map((c) => ({ ...c, word: authored(c.command) }))
  const groups = []
  for (const event of stream) {
    let beat = groups.at(-1)
    if (beat?.tick !== event.tick) {
      beat = { tick: event.tick, at: event.at, actions: [] }
      groups.push(beat)
    }
    if (event.word) {
      beat.actions.push(event.word)
      beat.at = event.at
    }
    // A long authored hold owns the intermediate native beat without
    // issuing a second command (L_8161 and the recovery pauses).
    if (!game && event.command.kind === 'wait') {
      for (let t = 100; t < event.command.ms; t += 100)
        groups.push({ tick: event.tick + t / 100, at: event.at + t, actions: [] })
    }
  }
  return groups
}

function candidates(rounds, initial, reload) {
  const [open, parry, jump] = rounds
  if (!reload) return equal(origin, initial) ? [open[0]] : []
  // A direct restart leaves the challenger holding the last frame. Check
  // this entry as well as the poses after both optional exchanges.
  const options = new Set()
  function visit(beats, before) {
    for (const node of beats) {
      if (equal(before, initial)) options.add(node)
      before = paint(before, node.actions)
    }
    return before
  }
  const end = visit(open, origin)
  visit(open, end)
  visit(open, visit(parry, end))
  visit(open, visit(jump, end))
  return [...options]
}

export function inspectArenaDuel(ringside, story, commands, game, reload, refreshes) {
  const frames = [...ringside.keys()]
  let state = reload ? savedPoses(story, game) : origin
  const rounds = exchanges(commands)
  let possible = candidates(rounds, state, reload)
  assert(possible.length, 'illegal restored arena pose')
  const lastFrame = frames.at(-1)
  let events
  if (refreshes) {
    assert(reload && refreshes.length, 'missing arena loop')
    events = refreshes.map(({ at, frame, commands }, tick) => ({
      at,
      frame,
      tick,
      actions: commands
        .map((c) => (game ? raw(c.command, `e${c.actor}`) : authored(c)))
        .filter(Boolean),
    }))
  } else {
    events = actions(story, commands, game, reload)
    // Include the warm-up ticks before the first captured picture. In Game,
    // the automatic updates cease when Liu claims the foreground. Reforge
    // issues each operation from the pre-step tick and runs through dialogue.
    const lastRender = ringside.get(lastFrame).tick
    const ticks = [...activeWorldTicks(story, game, 's032')].filter((t) => t <= lastRender)
    assert(ticks.length, 'missing arena clock')
    const start = ticks[0] - Number(!game)
    const last = ticks.at(-1) - Number(!game)
    const updates = events.filter((e) => e.at <= lastFrame.atMs && e.tick <= last)
    assert.equal(updates[0]?.tick, start, 'arena loop must start at entry')
    assert.equal(updates.at(-1)?.tick, last, 'arena loop stopped before handoff')
    assert(
      updates.every((e, i) => e.tick === start + i),
      'skipped arena beat',
    )
  }
  const timeline = [{ at: -Infinity, frame: -Infinity, state }]
  for (const event of events) {
    if (!refreshes && event.at > lastFrame.atMs) break
    // The restored clock can begin mid-wait. Only the residual wait
    // before the first action is outside the fresh animation sequence.
    if (!refreshes && reload && timeline.length === 1 && !event.actions.length) continue
    const options = new Set()
    for (const node of possible) {
      if (equal(node.actions, event.actions)) for (const next of node.next) options.add(next)
      if (node === rounds[0][1] && equal(event.actions, rounds[0][0].actions)) options.add(node)
    }
    assert(options.size, `wrong arena command at ${event.tick} ${JSON.stringify(event.actions)}`)
    possible = [...options]
    state = paint(state, event.actions)
    timeline.push({ at: event.at, frame: event.frame, state })
  }
  const observed = frames.map((row) => {
    const sample = timeline.findLast((e) =>
      refreshes ? e.frame <= ringside.get(row).causalFrame.frameId : e.at <= row.atMs,
    )
    return ids.map((id, i) => {
      const actor = row.cast.find((a) => a.id === id)
      if (!actor) {
        const tap = ringside.get(row).actors.get(id)
        assert.deepEqual(
          pixel(tap.position, game),
          sample.state[i].slice(0, 2),
          `${id} moved out of view`,
        )
        if (tap.frame != null || !game)
          assert.equal(
            tap.frame ?? tap.viewportCull?.frame,
            sample.state[i][2],
            `${id} wrong clipped frame`,
          )
        return null
      }
      const actual = [...actor.position, actor.frame]
      assert.equal(actor.facing, 'down')
      assert.deepEqual(actual, sample.state[i], `${id} out of step at ${row.id}`)
      return actual
    })
  })
  for (const i of [0, 1])
    assert(
      observed.some((pair) => pair[i]),
      `missing ${ids[i]}`,
    )
  return { beats: timeline.length - 1, poses: compact(observed, (p) => p), final: state }
}
