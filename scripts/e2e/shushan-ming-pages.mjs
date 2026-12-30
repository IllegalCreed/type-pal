import assert from 'node:assert/strict'
import { sourceDialogueText } from './causal-recording-contract.mjs'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { hasInk } from './story-world-frames.mjs'

// T1: the awakened party is not installed yet. Only Ling'er falls to the first
// hostile action. The covering actor and L43445's two rolls select this reply.
export function friendPages(commands, roles, objects) {
  const cover = roles.roles[1].coveredBy
  assert.equal(cover, 0)
  assert.equal(objects.find((o) => o.id === 36 + cover).scriptOnFriendDeath, 43445)
  assert.equal(roles.roles[2].coveredBy, 0)
  assert.equal(objects.find((o) => o.id === 38).scriptOnDying, 43400)
  for (const [ip, rate, jump] of [
    [43400, 75, 43406],
    [43401, 66, 43409],
    [43445, 75, 43455],
    [43446, 66, 43462],
  ]) {
    assert.equal(commands[ip].opcode, 6)
    assert.deepEqual(commands[ip].operands, [rate, jump, 0])
  }
  function lines(ip, slot, portrait, count = 1) {
    const style = commands[ip - 1]
    assert.equal(
      style.op,
      {
        top: 'setDialogStyleTop',
        bottom: 'setDialogStyleBottom',
        narration: 'setDialogStyleNarration',
      }[slot],
    )
    assert.equal(style.arg0 ?? null, portrait)
    const rows = commands.slice(ip, ip + count).map(({ op, messageIndex, text }, j) => {
      assert.equal(op, 'showDialog')
      return { ip: ip + j, id: `dlg.${messageIndex}`, text: sourceDialogueText(text) }
    })
    return { scene: 's145', slot, portrait, portraitLayout: portrait !== null, speaker: null, rows }
  }
  assert.equal(commands[43414].opcode, 5)
  return {
    death: [lines(43463, 'bottom', 5), lines(43465, 'narration', null)],
    dying: [
      lines(43410, 'top', 22, 2),
      lines(43413, 'bottom', 8),
      lines(43416, 'top', 22),
      lines(43418, 'bottom', 10),
    ],
  }
}

export function friendReply(ctx, events, speech) {
  const game = ctx.r.engine === 'game'
  const entry = events.one('prepared').players
  assert.equal(entry[1].hp, 1, 'fallen Ling’er enters battle on one HP')
  const actions = events.of('action')
  for (const [turn, skill, start, end] of [
    [1, 319, 43463, 43465],
    [4, 330, 43410, 43418],
  ]) {
    const hit = actions.find(
      (a) => a.turn === turn && (game ? a.actor.isEnemy : a.action.side === 'enemy'),
    )
    assert.equal(String(game ? hit.action.actionId : hit.action.skillId), String(skill))
    if (turn === 1)
      assert.deepEqual(
        hit.party.map((p) => p.hp > 0),
        [true, false, true],
      )
    else {
      const before = actions[actions.indexOf(hit) - 1].party
      const full = events
        .of('ming-shift')
        .filter((q) => q.atMs > speech(42306).atMs && q.atMs < speech(42322).atMs && q.shift === 8)
      assert.deepEqual(
        hit.party.map(({ hp }, i) => {
          const threshold = Math.min(100, Math.trunc(full.find((p) => p.slot === i).hp[1] / 5))
          assert(hp > 0 && before[i].hp >= threshold)
          return hp < threshold
        }),
        [false, false, true],
        'Yueru alone enters dying',
      )
    }
    const after = actions[actions.indexOf(hit) + 1]
    const reply = speech(start),
      next = speech(end)
    assert(
      hit.atMs < reply.atMs && reply.atMs < next.atMs && next.atMs < after.atMs,
      'misplaced casualty reaction',
    )
    const draws = events
      .of('rng')
      .filter((q) => q.atMs >= hit.atMs - 5 && q.atMs < reply.atMs)
      .slice(-2)
    assert.deepEqual(
      draws.map((q, i) => Math.floor(q.value * 100) + 1 >= [75, 66][i]),
      [false, true],
      'casualty script branch',
    )
  }
}

export function rewardWindow(ctx, group) {
  const { recording, rows, story, r } = ctx
  const game = r.engine === 'game'
  const one = (kind) => {
    const matches = recording.events.filter((q) => q.kind === kind)
    assert.equal(matches.length, 1, kind)
    return matches[0]
  }
  const note = one('defeated-note-drawn')
  const line = group.rows[0]
  assert.equal(line.ip, 42426)
  assert.equal(note.text, line.text)
  const end = one(game ? 'battle-finished' : 'defeated-script-end')
  const ms = end.atMs - note.atMs
  assert(Math.abs(ms - 1400) < 100, 'narration timer L42426')
  const start = rows.find((q) => q.slots.some((s) => s.lines.includes(note.text)))
  assert(start && Math.abs(start.atMs - note.atMs) < 20)
  const clear = rows.find((q) => q.id > start.id && q.world)
  assert(
    clear?.world.scene === 's153' && clear.lit && !clear.fading && !hasInk(clear),
    'reward spilled onto the map',
  )
  const frames = rows.filter((q) => q.id >= start.id && q.id < clear.id)
  assert(clear.atMs >= end.atMs && clear.atMs - end.atMs < 150, 'delayed return from reward')
  assert(
    !story.inputs.some((q) => q.type === 'keydown' && q.atMs >= note.atMs && q.atMs < clear.atMs),
  )
  const slot = {
    slot: 'narration',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    lines: [line.text],
  }
  if (!game) slot.ids = [line.id]
  const mark = ['text', note.text, 168 - 8 * Array.from(note.text).length, 50]
  // The defeated script and the host release in different orders. After the
  // timer expires, any retained presentation must be the last submitted paint.
  let last,
    held = false
  for (const row of frames) {
    assert(!row.black && !row.world && !row.dialogueWait)
    assert.deepEqual(row.slots, [slot])
    assert.deepEqual(row.marks, [mark])
    if (row.effects.held) {
      assert(last && row.atMs >= end.atMs && !row.effects.battle)
      assert.deepEqual([row.pixels, row.ink], [last.pixels, last.ink])
      held = true
    } else {
      assert(!held && row.atMs <= end.atMs && row.effects.battle === game)
      last = row
    }
  }
  assert(last && end.atMs - last.atMs < 100)
  return { start, clear, ms }
}

// Bind menu decisions to recorded actions. Selection is simultaneous for the
// whole party. The second turn intervenes after the scripted full restore.
export function checkMingSelections(r, events, after, before) {
  const game = r.engine === 'game'
  const entries = events.one('prepared').players
  const commands = events.of('command')
  const actions = events.of('action')
  const bright = events
    .of('ming-shift')
    .filter((q) => q.shift === 8 && q.atMs > after && q.atMs < before)
  const vitals = (party) => party.map((p) => [p.hp, p.mp])
  assert.equal(r.mingSelections.length, commands.length)
  for (const [i, { turn, slot, atMs }] of commands.entries()) {
    const action = actions.find((q) => q.turn === turn)
    assert(action && action.atMs > atMs)
    const expected =
      turn === 1
        ? vitals(entries)
        : turn === 2
          ? entries.map((_, s) => {
              const p = bright.find((q) => q.slot === s && q.atMs < atMs)
              return [p.hp[0], p.mp[0]]
            })
          : vitals(actions.findLast((q) => q.turn === turn - 1).party)
    if (game) assert.deepEqual(vitals(action.before), expected, 'turn opening vitals')
    const observed = r.mingSelections[i]
    const roster = entries.map((p, i) => [game ? p.id : p.roleId, i, ...expected[i]])
    assert.deepEqual([observed.turn, observed.actor], [turn, roster[slot][0]])
    assert.deepEqual(
      observed.party.map((p) => [p.id, p.slot, p.hp, p.mp]),
      roster,
      'selection used a stale party',
    )
    if (slot === 1) {
      const heal =
        turn >= 3 &&
        turn <= 4 &&
        expected[1][1] >= 40 &&
        expected.some(([hp]) => hp > 0 && hp < 360)
      assert.deepEqual(
        [r.battlePlan[i].kind, r.battlePlan[i].skillId ?? null],
        heal ? ['cast', '300'] : ['defend', null],
      )
    }
  }
}

// PAL 0x7f with flag 0xffff submits the new viewport before the next
// portrait. Check the first submission and the complete intervening gap.
export function reunionCuts(ctx, commands, groups, drawn) {
  const { rows, recording, r, story } = ctx
  const game = r.engine === 'game'
  for (const ip of [23956, 24002]) {
    const op = commands[ip]
    assert.equal(op.opcode, 127)
    assert.deepEqual(op.operands, [52, 11, 65535])
    const target = [op.operands[0] * 32 - 160, op.operands[1] * 16 - 112]
    const index = groups.findIndex((g) => g.rows.at(-1).ip === ip - 1)
    assert(index >= 0 && groups[index].pause > 0)
    const before = drawn[index]
    assert.notDeepEqual(before.world.camera, target)
    const next = drawn[index + 1]
    const between = rows.filter((q) => q.id > before.id && q.id <= next.id)
    const cut = between.find((q) => q.world?.camera?.some((v, i) => v !== before.world.camera[i]))
    assert(cut && !hasInk(cut), `old ink or early portrait on camera cut L${ip}`)
    const changed = between.find((q) => q.id >= cut.id && hasInk(q))
    assert(changed)
    for (const frame of between) {
      if (frame.id < cut.id) continue
      assert.deepEqual(frame.world?.camera, target)
      assert(!frame.black)
      if (frame.id < changed.id) assert(!frame.slots.length && !frame.dialogueWait)
    }
    if (game) {
      const calls = recording.events.filter((t) => t.kind === 'script-op' && t.ip === ip)
      assert.equal(calls.length, 1)
      assert.equal(rows.find((q) => q.atMs >= calls[0].atMs).id, cut.id)
      assert.equal(changed.id, cut.id + 1)
    } else {
      const key = groups[index].rows.at(-1).id
      const calls = story.causes.filter((t) => t.phase === 'command' && t.scene === 's145')
      const start = calls.findIndex(
        (t) => t.occurrence?.command?.command?.cue?.rows?.at(-1)?.text === key,
      )
      assert(start >= 0)
      const steps = calls.slice(start + 1, start + 5)
      assert.deepEqual(
        steps.map((x) => x.occurrence.command.command.kind),
        ['clearDialog', 'cameraSnap', 'wait', 'dialog'],
      )
      const [, , wait, cue] = steps
      assert(steps.every((x) => x.runId === calls[start].runId))
      const timers = story.causes.filter(
        (t) =>
          t.phase === 'wait-start' &&
          t.runId === wait.runId &&
          t.occurrence.id === wait.occurrence.id,
      )
      assert.equal(timers.length, 1)
      const timer = timers[0]
      assert.equal(timer.ms, 100)
      const clocks = story.causes.filter((t) => t.phase === 'clock')
      verifyReforgeTimerRegistration(timer, clocks[0])
      const due = clocks.find((t) => t.order > timer.order && !t.frozen && t.now >= timer.deadline)
      const ends = story.causes.filter((t) => t.phase === 'wait-end' && t.waitId === timer.waitId)
      assert.equal(ends.length, 1)
      assert.deepEqual(
        [ends[0].reason, ends[0].now, ends[0].clock.frameId],
        ['deadline', due.now, due.clock.frameId],
      )
      assert(ends[0].order < cue.order && cut.atMs < ends[0].atMs && changed.atMs >= cue.atMs)
    }
  }
}
