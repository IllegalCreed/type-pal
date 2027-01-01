import assert from 'node:assert/strict'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { foot } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'

const leaf = (event) => event.occurrence?.command?.command
function original(causes, run, ref, ip, look, rest) {
  const turn = causes.findLast((q) => q.order < run.order && q.phase === 'auto-explore-end')
  assert(turn && turn.tick === run.tick - 1)
  const next = causes.filter(
    (q) => q.phase === 'auto-step' && q.actor === ref.id && q.order > turn.order,
  )
  const prev = causes.findLast(
    (q) => q.phase === 'auto-step' && q.actor === ref.id && q.order < turn.order,
  )
  let cursor = prev?.after.ip ?? run.poses[`e${ref.id}`].state.autoIp
  for (const step of next.slice(0, 2)) {
    assert.equal(step.occurrence.ip, cursor)
    assert.equal(step.before.facing, look)
    if (cursor === ip) {
      assert.deepEqual([step.after.facing, step.after.ip], [rest, ip + 1])
      return [turn.order, step.order]
    }
    assert.equal(cursor, ip + 1)
    assert.equal(step.after.ip, ip)
    cursor = ip
  }
  assert.fail('missing return to post')
}
function resumed(story, run, rest, timers) {
  const events = story.causes
  const commands = events.filter((q) => q.runId === run.runId && q.phase === 'command')
  assert.deepEqual(
    commands.slice(0, 3).map((q) => leaf(q).kind),
    ['takeEntity', 'faceEntityToParty', 'setEntityFrame'],
  )
  const release = commands.at(-1)
  assert.equal(leaf(release).kind, 'releaseEntity')
  const owner = (q) =>
    q.occurrence?.timing === 'auto' && q.occurrence.self?.entity === run.self.entity
  const reset = events.find(
    (q) =>
      q.order > release.order &&
      q.phase === 'command' &&
      owner(q) &&
      leaf(q)?.kind === 'setEntityFacing',
  )
  assert(reset)
  assert.equal(leaf(reset).facing, rest)
  const end = events.findLast(
    (q) => q.phase === 'wait-end' && q.order < reset.order && q.runId === reset.runId,
  )
  const start = events.find((q) => q.phase === 'wait-start' && q.waitId === end?.waitId)
  assert(start && start.order < commands[0].order && end.order > release.order)
  assert.equal(leaf(start).ms, 200)
  verifyOpeningWaitReceipt(start, events, story.worldRenders, undefined, timers())
  return [commands[1].order, reset.order]
}

// Opcode 0x09 allows a native automatic step before the first line. It
// may either restore the stance or execute the jump back to that opcode.
// In Reforge the standing actor's own clock remains active during the wait.
function waitingTurn(story, steps, rest, timers, beats) {
  const actor = steps[0].occurrence.self
  const actorSteps = story.causes.filter(
    (q) =>
      q.occurrence?.timing === 'auto' &&
      q.occurrence.self?.entity === actor.entity &&
      q.sceneVisit === steps[0].sceneVisit,
  )
  assert.deepEqual(
    steps.slice(0, 3).map((q) => leaf(q).kind),
    ['faceEntityToParty', 'setEntityFrame', 'wait'],
  )
  assert.deepEqual(
    [leaf(steps[0]).target, leaf(steps[1]).target, leaf(steps[1]).frame, leaf(steps[2]).ms],
    [actor, actor, 0, beats * 100],
  )
  const start = actorSteps.findLast((q) => q.order < steps[0].order && q.phase === 'wait-start')
  assert(start && leaf(start).ms === 200)
  const end = actorSteps.find((q) => q.phase === 'wait-end' && q.waitId === start.waitId)
  assert(end && end.order > steps[0].order)
  verifyOpeningWaitReceipt(start, story.causes, story.worldRenders, undefined, timers())
  const [reset, stand] = actorSteps.filter((q) => q.order > steps[0].order && q.phase === 'command')
  assert(reset.order > end.order)
  assert.deepEqual(
    [leaf(reset).kind, leaf(reset).facing, leaf(stand).kind, leaf(stand).frame],
    ['setEntityFacing', rest, 'setEntityFrame', 0],
  )
  return [steps[0].order, reset.order]
}

// L29424 turns the speaker towards the river for two entire pages.
// L29435 restores the standing direction before the final answer.
function riverTurn(room, steps, game, source, rest, causes) {
  const commands = steps.filter((t) =>
    game ? [29424, 29435].includes(t.ip) : leaf(t)?.kind === 'setEntityFacing',
  )
  // Game first attempts the opcode while the preceding page is waiting
  // and dispatches it on the confirmation tick. Capture holds the page for reading.
  if (game) {
    assert.deepEqual(
      commands.map((q) => q.ip),
      [29424, 29424, 29435, 29435],
    )
    for (const n of [0, 2]) {
      const first = commands[n],
        next = commands[n + 1]
      const inputs = causes.filter(
        (q) => q.phase === 'dialog-input' && q.order > first.order && q.order < next.order,
      )
      assert.equal(inputs.length, 1)
      const [input] = inputs
      assert.deepEqual(
        [input.ip, input.runId, input.result, input.tick],
        [first.ip, first.runId, 'page-advance', next.tick],
      )
      assert.deepEqual(first.command, next.command)
      const held = room.filter((q) => first.order < q.pass.order && q.pass.order < next.order)
      assert(
        held.length &&
          held.every((q) => q.row.dialogueWait === 'top' && q.pass.order < input.order),
      )
      assert.deepEqual(
        held.map((q) => q.pass.tick),
        Array.from({ length: next.tick - first.tick }, (_, i) => first.tick + i),
      )
    }
  }
  const turns = game ? [commands[1], commands[3]] : commands
  assert.equal(turns.length, 2)
  const [start, end] = turns
  const target = { scene: 's208', entity: 'e3553' }
  for (const [i, ip] of [29424, 29435].entries()) {
    const turn = turns[i]
    const facing = i ? rest : 'left'
    assert.deepEqual(
      [source[ip].opcode, source[ip].operands],
      [15, [directions.indexOf(facing), 0, 0]],
    )
    if (game) assert.deepEqual(turn.command, source[ip])
    else {
      const n = steps.indexOf(turn)
      assert.deepEqual(leaf(turn), { kind: 'setEntityFacing', target, facing })
      assert.deepEqual(leaf(steps[n + 1]), { kind: 'setEntityFrame', target, frame: 0 })
      assert.deepEqual(leaf(steps[i ? n + 2 : n - 1]), {
        kind: i ? 'releaseEntity' : 'takeEntity',
        target,
      })
    }
  }
  const held = room.filter((t) => t.pass.order > start.order && t.pass.order < end.order)
  assert.deepEqual(
    [...new Set(held.map((v) => v.row.dialogueWait).filter(Boolean))],
    ['bottom', 'top'],
  )
  return { look: 'left', rest, a: start.order, b: end.order }
}

// The saved page can describe a stationary child. Once another actor
// starts the chase the cursor belongs to that walk, even during a pause.
function patrolSpeaker(story, room, run, actor, plan, steps, game, commands) {
  const id = `e${actor.id}`
  const position = foot(plan.awaitActor)
  const look = directions[(directions.indexOf(plan.at.facing) + 2) % 4]
  const end = steps.at(-1)
  if (game) {
    const v = run.poses[id].state
    assert.deepEqual([run.ip, v.position, v.facing, v.frame], [plan.first, position, look, 0])
    const next = story.causes.find(
      (q) => q.order > run.order && q.phase === 'auto-step' && q.actor === actor.id,
    )
    assert(next.order > end.order && next.sceneVisit === run.sceneVisit)
    const { before, after, occurrence } = next
    assert.deepEqual(
      [before.position, before.facing, before.frame, before.ip],
      [position, look, 0, v.autoIp],
    )
    assert.deepEqual([occurrence.ip, occurrence.command], [v.autoIp, commands[v.autoIp]])
    if (occurrence.command.opcode === 9) {
      const done = before.idle + 1 === occurrence.command.operands[0]
      assert.deepEqual(
        [after.idle, after.ip, after.position, after.facing, after.frame],
        [done ? 0 : before.idle + 1, before.ip + Number(done), position, look, 0],
      )
    }
  } else {
    const target = { scene: run.scene, entity: id }
    assert.deepEqual(
      steps.map((q) => leaf(q).kind),
      ['takeEntity', 'faceEntityToParty', 'setEntityFrame', 'dialog', 'releaseEntity'],
    )
    for (const q of [steps[0], steps[1], steps[2], end]) assert.deepEqual(leaf(q).target, target)
    assert.equal(leaf(steps[2]).frame, 0)
    const own = (q) => q.occurrence?.timing === 'auto' && q.occurrence.self?.entity === id
    const next = story.causes.find((q) => q.order > end.order && own(q))
    assert(next && next.sceneVisit === run.sceneVisit)
    const pause = story.causes.findLast(
      (q) => q.order < end.order && own(q) && q.phase === 'wait-pause',
    )
    if (pause) {
      assert.deepEqual(
        [next.phase, next.waitId, next.runId],
        ['wait-resume', pause.waitId, pause.runId],
      )
      assert(pause.order < steps[1].order)
    } else {
      assert.equal(next.phase, 'command')
    }
    assert(!story.causes.some((q) => q.order > steps[1].order && q.order < end.order && own(q)))
  }
  const spoken = room.filter((q) => q.pass.order > run.order && q.pass.order < end.order)
  assert(
    spoken.some((q) => q.row.dialogueWait),
    `${id} missing conversation`,
  )
  for (const { row } of spoken) {
    const a = row.cast.find((t) => t.id === id)
    assert.deepEqual(
      [a?.asset, a?.position, a?.facing, a?.frame],
      [actor.spriteNum, position, look, actor.nSpriteFrames * directions.indexOf(look)],
      `${id} speaking at ${row.id}`,
    )
  }
}

// L29169 first waits for the last line. Only its second dispatch can
// commit the automatic script. Check the commit before accepting motion.
export function sentryRelease(causes) {
  const commands = causes.filter(
    (q) => q.phase === 'command' && q.actor === 3471 && q.channel === 'trigger' && q.ip === 29169,
  )
  assert.equal(commands.length, 2)
  const [held, action] = commands
  const page = causes.filter(
    (q) => q.phase === 'dialog-input' && q.order > held.order && q.order < action.order,
  )
  assert.equal(page.length, 1)
  const [input] = page
  assert.deepEqual(
    [held.command, held.runId, held.sceneVisit],
    [action.command, action.runId, action.sceneVisit],
  )
  assert.deepEqual(
    [input.runId, input.ip, input.result, input.tick],
    [action.runId, 29169, 'page-advance', action.tick],
  )
  const committed = causes.filter(
    (q) =>
      q.phase === 'auto-selection-committed' &&
      q.entity === 3471 &&
      q.sceneVisit === action.sceneVisit,
  )
  assert.equal(committed.length, 1)
  const [effect] = committed
  assert.deepEqual(
    [effect.operand, effect.entry, effect.label, effect.cursor, effect.tick],
    [65535, 29181, 'L_29181', { ip: 29181 }, action.tick],
  )
  const wait = causes.find(
    (q) => q.runId === action.runId && q.phase === 'command' && q.order > action.order,
  )
  const first = causes.find(
    (q) => q.phase === 'auto-step' && q.actor === 3471 && q.order > held.order,
  )
  assert.equal(wait.ip, 29170)
  assert(action.order < effect.order && effect.order < wait.order && wait.order < first.order)
  assert.deepEqual(
    [first.sceneVisit, first.tick, first.occurrence.ip],
    [action.sceneVisit, action.tick + 1, 29181],
  )
  return { action, effect, first }
}

// A dismissed guard never returns to his sentry loop. Prove the handoff
// from speech to the departure, including the run beyond the right edge.
// The shared cast trajectory compares each submitted pose during the escape.
function dismissGuard(story, room, run, game, commands) {
  const target = { scene: 's206', entity: 'e3471' }
  const sequence = story.causes.filter((q) => q.phase === 'command' && q.runId === run.runId)
  const unlock = sequence.findLast((q) =>
    game ? q.occurrence.ip === 29169 : leaf(q)?.kind === 'selectEntityBehavior',
  )
  assert(unlock)
  // One native update advances one step. A frame sampled after a corner
  // must not insert another hold. Track the final two steps off screen too.
  const changes = story.events.filter(
    (q) =>
      q.kind === 'actor' &&
      q.id === target.entity &&
      q.order > unlock.order &&
      q.before &&
      (q.before.visible !== q.state.visible ||
        String(q.before.position) !== String(q.state.position)),
  )
  const trail = [
    [1562, 1027],
    [1552, 1032],
    [1558, 1035],
    [1568, 1040],
    [1562, 1043],
    [1556, 1046],
    [1550, 1049],
    [1544, 1052],
    [1536, 1056],
    ...Array.from({ length: 14 }, (_, i) => [1552 + i * 16, 1064 + i * 8]),
    [1760, 1168],
  ]
  assert.deepEqual(
    changes.map((q) => [q.tick - unlock.tick, pixel(q.state.position, game), q.state.visible]),
    trail.map((point, i) => [i + 1, point, i < 23]),
    'guard departure beats',
  )
  const turns = sequence.filter(
    (q) =>
      q.order > unlock.order &&
      (game ? q.command.opcode === 21 : leaf(q)?.kind === 'setPartyFacing'),
  )
  assert.deepEqual(
    turns.map((q) => q.tick - unlock.tick),
    [16, 20, 28],
  )
  // A correct command tick can still show the previous direction for
  // one refresh. Check every submitted picture from the first turn on.
  const seen = new Set()
  for (const { row, pass } of room) {
    const beat = pass.tick - unlock.tick
    if (beat < 16 || beat > 28) continue
    seen.add(beat)
    const follower = row.cast.find((a) => a.id === 'party-member-1')
    assert.deepEqual(
      [leader(row)?.facing, follower?.facing],
      [beat < 28 ? 'down' : 'right', beat < 20 ? 'left' : 'down'],
      `guard departure turn at beat ${beat}, draw ${row.id}`,
    )
  }
  assert.equal(seen.size, 13, 'missing guard turn beat')
  const atPost = room.filter((q) => q.pass.order > run.order && q.pass.order < unlock.order)
  assert(atPost.some((q) => q.row.dialogueWait))
  for (const { row } of atPost) {
    const guard = row.cast.find((t) => t.id === target.entity)
    assert.deepEqual([guard?.position, guard?.facing, guard?.frame], [foot([113, 15]), 'down', 0])
  }
  if (game) {
    assert.equal(run.ip, 29126)
    assert.equal(sentryRelease(story.causes).action, unlock)
    assert.deepEqual([commands[29169].opcode, commands[29169].operands], [36, [65535, 29181, 0]])
    const walk = story.causes.filter(
      (q) =>
        q.phase === 'auto-step' &&
        q.actor === 3471 &&
        q.sceneVisit === run.sceneVisit &&
        q.order > unlock.order,
    )
    const order = [2, 2, 5, 14, 1].flatMap((n, i) => Array(n).fill(29181 + i))
    assert.deepEqual(
      walk.map((q) => q.occurrence.ip),
      order,
    )
    return
  }
  assert.deepEqual(leaf(sequence[0]), {
    kind: 'setEntityTriggerActivation',
    target,
    selection: { kind: 'disabled' },
  })
  assert.deepEqual(leaf(unlock), {
    kind: 'selectEntityBehavior',
    target,
    channel: 'auto',
    selection: { kind: 'use', value: 'legacy-001' },
  })
  const walk = story.causes.filter(
    (q) =>
      q.phase === 'command' &&
      q.occurrence?.timing === 'auto' &&
      q.occurrence.self?.entity === target.entity &&
      q.sceneVisit === run.sceneVisit &&
      q.order > unlock.order,
  )
  assert.deepEqual(leaf(sequence[sequence.indexOf(unlock) + 1]), {
    kind: 'wait',
    ms: 1600,
    alignWorldCadence: true,
  })
  const moves = [
    [113, 16],
    [114, 16],
    [114, 18],
    [128, 18],
  ]
  assert.deepEqual(walk.slice(0, -1).map(leaf), [
    ...moves.map(([col, row], i) => ({
      kind: 'moveEntity',
      speed: i === 3 ? 'run' : 'normal',
      to: { col, row, height: 0 },
      target,
    })),
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', target, state: 0 },
  ])
  assert.equal(walk.at(-1).occurrence.command.kind, 'finishStep')
}

// A standing sentry sets its facing every other native step. Only split
// facing out of the shared camera trajectory while a verified interaction
// owns it. Every draw still binds the same asset, foot point and presence.
export function postTurns(ctx, src, room, cast) {
  const { story } = ctx
  const game = ctx.r.engine === 'game'
  const { sceneVisit, scene } = room[0].pass
  const visits = interactiveRuns(story, game).filter(
    (q) => q.sceneVisit === sceneVisit && q.scene === scene,
  )
  let verified
  const timers = () => {
    verified ??= verifyRuntimeHandoffs(
      story,
      story.restoreCommits?.length ? { liveEntry: JSON.parse(ctx.original) } : {},
    )
    return verified
  }
  const turns = new Map()
  for (const run of visits) {
    const id = game ? `e${run.actor}` : run.self?.entity
    const actor = cast.get(id)
    if (!actor || actor.triggerMode > 3 || !actor.nSpriteFrames) continue
    const patrol = src.spec.dali.find(
      (q) =>
        q.awaitActor && q.owner === actor.id && (game ? q.first === run.ip : q.stage === run.stage),
    )
    if (patrol && scene === 's206') {
      const body = story.causes.filter((q) => q.phase === 'command' && q.runId === run.runId)
      patrolSpeaker(story, room, run, actor, patrol, body, game, src.commands)
      continue
    }
    // The prison sentry has no initial automatic routine. The interrogation
    // selects his standing loop before the player can talk to him.
    const assigned = id === 'e3456' && scene === 's205'
    if (assigned) {
      const select = src.commands[29731]
      assert.deepEqual([select.opcode, select.operands], [0x24, [actor.id + 1, 35630, 0]])
    }
    const ip = assigned ? 35630 : Number(actor.autoLabel?.slice(2))
    if (![35630, 35633, 35636, 35639].includes(ip)) continue
    const source = src.commands[ip]
    const next = src.commands[ip + 1]
    assert.deepEqual([source.opcode, next.op, next.resetTo], [15, 'end', ip])
    const rest = directions[source.operands[0]]
    const steps = story.causes.filter((q) => q.phase === 'command' && q.runId === run.runId)
    if (id === 'e3471' && scene === 's206' && src.spec.dali.some((e) => e.first === 29126)) {
      dismissGuard(story, room, run, game, src.commands)
      continue
    }
    const opening = id === 'e3553' ? 3 : 1
    const waiting = game ? run.command.opcode === 9 : leaf(steps[0])?.kind === 'faceEntityToParty'
    if (!game && !waiting) assert.equal(leaf(steps[0])?.kind, 'takeEntity')
    const approach = room.findLast((q) => q.pass.order < run.order)
    const p = leader(approach.row)
    const look = directions[(directions.indexOf(p.facing) + 2) % 4]
    if (look === rest) continue
    const [a, b] = game
      ? original(story.causes, run, actor, ip, look, rest)
      : waiting
        ? waitingTurn(story, steps, rest, timers, opening)
        : resumed(story, run, rest, timers)
    if (waiting && game) {
      assert.deepEqual(run.command.operands, [opening === 1 ? 0 : opening, 0, 0])
      const beats = story.causes.filter(
        (q) =>
          q.phase === 'auto-step' &&
          q.actor === actor.id &&
          q.order > run.order &&
          q.order < steps[1].order,
      )
      assert.equal(beats.length, opening)
      for (const [k, beat] of beats.entries()) {
        assert.equal(beat.after.facing, beat.order >= b ? rest : look)
        if (k) assert.equal(beat.tick, beats[k - 1].tick + 1)
      }
    }
    const speaking = room.filter((q) => q.pass.order > a && q.pass.order < b)
    assert(speaking.length && (waiting || speaking.some((q) => q.row.dialogue)), `${id} silent`)
    for (const { row } of speaking) {
      const speaker = row.cast.find((x) => x.id === id)
      assert.deepEqual(
        [speaker?.facing, speaker?.frame],
        [look, directions.indexOf(look) * actor.nSpriteFrames],
        `${id} guest`,
      )
    }
    if (!turns.has(id)) turns.set(id, [])
    turns.get(id).push({ look, rest, a, b })
    if (id === 'e3553' && (game ? run.ip === 29410 : run.stage === 'initial'))
      turns.get(id).push(riverTurn(room, steps, game, src.commands, rest, story.causes))
  }
  // A second search can turn the sentry again before the first reset is
  // painted. Game still executes the reset opcode. Reforge may pause the
  // same automatic wait twice. Check the next submitted frame in either case.
  for (const [id, intervals] of turns) {
    for (const [i, { look, rest, b }] of intervals.entries()) {
      const home = room.find((q) => q.pass.order > b)
      assert(home, `${id} no frame after turn`)
      const next = intervals[i + 1]
      if (next && next.a < home.pass.order) {
        if (next.a < b) assert.deepEqual([next.look, next.b], [look, b])
        assert(home.pass.order < next.b || next.b === b)
        if (home.pass.order < next.b) continue
      }
      const after = home.row.cast.find((x) => x.id === id)
      assert.deepEqual(
        [after?.facing, after?.frame],
        [rest, directions.indexOf(rest) * cast.get(id).nSpriteFrames],
        `${id} post`,
      )
    }
  }
  return (actor, pass) => {
    const q = turns.get(actor.id)
    if (!q) return
    const { rest } = q[0]
    const facing = q.find(({ a, b }) => a < pass.order && pass.order < b)?.look ?? rest
    const size = cast.get(actor.id).nSpriteFrames
    assert.deepEqual(
      [actor.facing, actor.frame],
      [facing, directions.indexOf(facing) * size],
      `${actor.id} post interval`,
    )
    return [rest, directions.indexOf(rest) * size]
  }
}
