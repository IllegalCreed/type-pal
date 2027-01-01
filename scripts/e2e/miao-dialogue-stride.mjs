import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

// Game records the trigger cursor before ClearDialog can suspend it.
// Only a witnessed wait, input and retry defer the write. The actor must
// still have its old state on every intervening world submission.
export function pendingClear(causes, i) {
  const cmd = causes[i]
  if (cmd.channel !== 'trigger' || cmd.dialogue?.phase !== 'line-done') return false
  const end = causes[i + 1]
  if (end?.phase !== 'event-after' || end.dialogue?.phase !== 'waiting-page-key') return false
  assert.equal(end.runId, cmd.runId)
  const next = causes
    .slice(i + 2)
    .filter((c) => c.runId === cmd.runId && ['dialog-input', 'command'].includes(c.phase))
  const [input, retry] = next
  assert.equal(input.phase, 'dialog-input')
  assert.equal(input.ip, cmd.ip)
  assert.equal(retry.phase, 'command')
  assert.equal(retry.ip, cmd.ip)
  assert.deepEqual(retry.command, cmd.command)
  assert(!retry.dialogue && retry.actor === cmd.actor)
  return true
}
// 0x15 writes the common Game direction but replaces just one
// member's image. Reforge carries those directions independently.
function memberTurns(story, game) {
  const turns = []
  for (const [i, q] of story.causes.entries()) {
    if (q.phase !== 'command') continue
    const leaf = q.occurrence?.command?.command
    if (
      game
        ? q.command?.opcode !== 21 || pendingClear(story.causes, i)
        : leaf?.kind !== 'setPartyFacing'
    )
      continue
    const [dir, pose, slot] = game
      ? q.command.operands
      : [directions.indexOf(leaf.facing), leaf.frame ?? 0, leaf.member ?? 0]
    assert(directions[dir] && pose === 0 && (slot === 0 || slot === 1))
    turns.push({ dir, slot, order: q.order })
  }
  return turns
}

// The save and the actual free ticks determine the leading foot independently
// for each engine. Never deduce it from the first image under review.
export function dialogueStride(story, game, room, visits, program) {
  const first = room[0].pass
  const { free } = freeClock(story, game)(first.scene, first.sceneVisit)
  const initial = suzhouEntry(story, game)
  const moves = story.events.filter(
    (e) =>
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.before &&
      e.order > initial.order &&
      e.sceneVisit === first.sceneVisit &&
      !equal(e.before.position, e.state.position),
  )
  const manual = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const author = game ? 'commit:applyRawOpcode' : 'commit:nudgeParty'
  const steps = moves.filter((e) => e.source === manual || e.source === author)
  const pushes = steps.filter((e) => e.source === author)
  const expected = program.flatMap(({ first }) => {
    if (first === 26793) return [26803, 26805, 26807]
    if (first === 27111) return [27145]
    return []
  })
  assert.equal(pushes.length, expected.length)
  let phase = initial.stepFrame,
    previous
  const landings = []
  for (const move of steps) {
    for (const tick of free)
      if (tick > (previous?.tick ?? -1) && tick < move.tick) phase = settle(phase)
    for (const [i, visit] of visits.entries()) {
      if (
        (!game || program[i].touch) &&
        visit.order > (previous?.order ?? initial.order) &&
        visit.order < move.order
      )
        phase = settle(phase)
    }
    if (move.source === manual) assert(free.has(move.tick))
    else {
      const from = pixel(move.before.position, game)
      const ip = expected[pushes.indexOf(move)]
      const dx = ip === 27145 ? 16 : -16
      assert.deepEqual(pixel(move.state.position, game), [from[0] + dx, from[1] - 8])
      const before = story.causes.findLast(
        (q) =>
          q.phase === 'command' &&
          q.order < move.order &&
          (game ? q.command.opcode === 110 : q.occurrence?.command.command?.kind === 'nudgeParty'),
      )
      assert(before && before.tick === move.tick)
      if (game)
        assert.deepEqual([before.ip, before.command.operands], [ip, [dx & 0xffff, 65528, 0]])
      else {
        const effect = before.occurrence.command.command
        assert.deepEqual([effect.dx, effect.dy], [dx, -8])
      }
    }
    phase = (phase + 1) % 4
    const painted = room.find(({ pass }) => pass.order > move.order)
    assert(painted && painted.pass.tick === move.tick, 'movement without a landing draw')
    assert.deepEqual(leader(painted.row).position, pixel(move.state.position, game))
    landings.push({ id: painted.row.id, foot: cycle[phase], tick: move.tick, order: move.order })
    previous = move
  }
  // L27145 advances once toward the scholar and clears the dialogue.
  // Only the three steps at L26803 lead into a held turn.
  const lastPush = pushes[expected.indexOf(26807)]
  const turn =
    lastPush &&
    story.causes.find(
      (q) =>
        q.order > lastPush.order &&
        q.phase === 'command' &&
        (game ? q.ip === 26809 : q.occurrence?.command.command?.kind === 'setPartyFacing'),
    )
  if (lastPush)
    assert(turn && turn.tick - lastPush.tick === 4, 'hold the final nudge through L26808')
  const touchHolds = new Map()
  let resting
  if (expected.includes(27145)) {
    const nudge = landings.find((q) => q.order === pushes[expected.indexOf(27145)].order)
    const release = story.events.find(
      (t) => t.kind === 'control' && t.state && t.order > nudge.order,
    )
    assert(release && release.tick > nudge.tick)
    // Each host submits the last raised foot when clearing the text. The
    // first free input update is a clock frame, even between world steps.
    const next = story.causes.find((t) => t.phase === 'clock' && t.order > release.order)
    const paint = room.find(({ pass }) => pass.order > release.order)
    assert(paint && (!next || paint.pass.order < next.order))
    assert.equal(paint.row.slots.length + paint.row.marks.length, 0)
    resting = { release: release.order, paint: paint.row.id, next: next?.order }
    touchHolds.set(nudge, { order: next?.order ?? Infinity })
  }
  if (!game)
    for (const [i, visit] of visits.entries()) {
      const landing = landings.findLast((q) => q.order < visit.order)
      // A manual search can open between two paints of the landing tick.
      // Its synchronous party refresh settles the walk before the next draw.
      if (!program[i].touch) {
        if (landing?.tick === visit.tick && !touchHolds.has(landing))
          touchHolds.set(landing, { order: visit.order })
        continue
      }
      const turn = story.causes.find(
        (q) =>
          q.runId === visit.runId &&
          q.phase === 'wait-start' &&
          q.occurrence?.command?.command?.kind === 'faceEntityToParty',
      )
      if (!turn) {
        assert.notEqual(program[i].first, 27111, 'missing scholar touch turn')
        continue
      }
      const end = story.causes.find((q) => q.phase === 'wait-end' && q.waitId === turn.waitId)
      assert(landing && end && turn.order > visit.order)
      const due = story.causes.find(
        (q) => q.phase === 'clock' && q.order > turn.order && q.now >= turn.deadline,
      )
      assert.deepEqual(
        [turn.ms, turn.deadline, end.reason, end.now, end.clock.frameId],
        [100, turn.now + 100, 'deadline', due.now, due.clock.frameId],
      )
      assert.equal(turn.occurrence.command.command.target.entity, `e${program[i].owner}`)
      touchHolds.set(landing, { order: end.order })
    }
  const turns = memberTurns(story, game)
  const facing = []
  let logical
  const mapped = new Map()
  let cursor = 0,
    last
  for (const { row, pass } of room) {
    const step = landings[cursor]
    if (step?.id === row.id) {
      cursor++
      last = step
      facing.length = 0
      logical = undefined
    }
    while (turns[0]?.order < pass.order) {
      const { slot, dir } = turns.shift()
      facing[slot] = dir
      logical = dir
    }
    const held = turn && last?.order === lastPush.order && pass.order < turn.order
    const turnHold = touchHolds.get(last)
    const lifted = turnHold ? pass.order < turnHold.order : last?.tick === pass.tick
    const foot = lifted || held ? last.foot : 0
    for (const actor of [leader(row), row.cast.find((q) => q.id === escort)]) {
      const dir = directions.indexOf(actor.facing)
      assert(dir >= 0)
      const slot = actor.id === escort ? 1 : 0
      if (facing[slot] !== undefined) {
        assert.equal(
          dir,
          game && slot === 0 ? logical : facing[slot],
          `member heading at ${row.id}`,
        )
        assert.equal(foot, 0)
      }
      assert.equal(
        actor.frame,
        (facing[slot] ?? dir) * 3 + foot,
        `dialogue stride ${actor.id} at ${row.id} tick ${pass.tick}`,
      )
    }
    mapped.set(row, foot)
  }
  assert.equal(turns.length, 0)
  assert.equal(cursor, steps.length)
  return { mapped, landings, free, resting }
}

// The controller's key goes down between paints. Check every stationary
// pre-key paint against the last landing, independently of the turn that
// must appear on the search itself. A second conversation has no new walk.
export function searchPoses(story, game, room, visits, program, stride, snapshot) {
  const { landings, mapped, free } = stride
  const idle = new Set()
  const records = []
  for (const [i, visit] of visits.entries()) {
    if (program[i].touch) continue
    const { owner, after } = program[i]
    const key = story.inputs.findLast((x) => x.order < visit.order && x.type === 'keydown')
    assert(key?.trusted && !key.repeat && key.key === (game ? 'Space' : 'Enter'))
    const step = landings.findLast((x) => x.order < key.order)
    assert(step && key.order > (visits[i - 1]?.order ?? step.order))
    const anchor = room.find(({ row }) => row.id === step.id)
    const pose = snapshot(anchor.row, mapped)
    const resting = pose.map(([id, asset, x, y, dir, frame]) => [
      id,
      asset,
      x,
      y,
      dir,
      frame === 'raised' ? directions.indexOf(dir) * 3 : frame,
    ])
    const first = room.find(({ pass }) => pass.order > visit.order)
    const expected = directions[(directions.indexOf(after.facing) + 2) % 4]
    const actor = `e${owner}`
    const turn = snapshot(first.row, mapped)
    for (const id of ['party', escort, actor]) {
      const target = id === actor ? expected : after.facing
      assert.deepEqual(
        turn.find(([name]) => name === id)?.slice(4),
        [target, directions.indexOf(target) * 3],
        `first search draw ${id} at ${first.row.id}`,
      )
    }
    if (step.order < visits[i - 1]?.order) continue
    const at = []
    for (const { pass, row } of room) {
      if (pass.order <= step.order || pass.order >= key.order || pass.tick <= step.tick) continue
      assert(free.has(pass.tick) && !row.slots.length && !row.marks.length)
      assert.deepEqual(snapshot(row, mapped), resting, `pre-search idle at ${row.id}`)
      at.push(row.id)
      idle.add(row)
    }
    records.push({ actor, at, landing: step.id, key: key.order, first: first.row.id })
  }
  return { idle, records }
}

// The one-step restore probe stops after the landing. Only if a further
// free update was actually painted may that probe show the settled pose.
export function readbackRelease(trace, game, room, stride, snapshot) {
  const { landings, mapped } = stride
  assert.equal(landings.length, 1)
  const [step] = landings
  const anchor = room.find(({ row }) => row.id === step.id)
  const release = trace.inputs.at(-1)
  assert.equal(release.type, 'keyup')
  assert(release.order > step.order)
  const { free } = freeClock(trace, game)(anchor.pass.scene, anchor.pass.sceneVisit)
  const next = [...free].find((t) => t > step.tick)
  const after = room.filter(({ pass }) => pass.tick > step.tick)
  if (!after.length) return null
  assert.equal(after[0].pass.tick, next)
  const expected = snapshot(anchor.row, mapped).map(([id, asset, x, y, face, frame]) => [
    id,
    asset,
    x,
    y,
    face,
    id === 'party' || id === escort ? directions.indexOf(face) * 3 : frame,
  ])
  for (const { row, pass } of after) {
    assert(
      free.has(pass.tick) && pass.order > release.order && !row.slots.length && !row.marks.length,
    )
    assert.deepEqual(snapshot(row, mapped), expected)
  }
  return { at: next, first: after[0].row.id, count: after.length, expected }
}
