import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds, resumeSound } from './suzhou-battle-contract.mjs'
import { ambientTasks, eavesOwners as owners } from './yangzhou-ambient.mjs'

const calls = new Map([
  [38623, 52],
  [38627, 53],
  [38631, 53],
  [38634, 52],
  [38637, 53],
])

// Read the executed loop from the command receipt, including the alternatives
// that this random draw did not take. A failed zero-target test retries the
// same opcode on the next field tick. A nonzero target jumps on this tick.
function checkAmbience(run, story, commands) {
  const top = story.causes.find((q) => q.phase === 'command' && q.runId === run.runId)
  const shape = (op) => {
    if (op.kind === 'loop') {
      assert.equal(op.mode, 'forever')
      return op.body.map(shape)
    }
    if (op.kind === 'breakLoop') return 'exit'
    if (op.kind === 'branch') {
      assert.equal(op.cond.kind, 'chance')
      assert.deepEqual(op.else, [])
      return [`${op.cond.percent}%`, ...op.then.map(shape)]
    }
    assert.equal(op.kind, 'leaf')
    const q = op.command
    if (q.kind === 'wait') return q.ms
    assert.equal(q.kind, 'playSound')
    return asset(q.asset)
  }
  const raw = (ip, op, target = 0) => {
    const q = commands[ip]
    assert.deepEqual([q.opcode, q.operands[1], q.operands[2]], [op, target, 0])
    return q.operands[0]
  }
  const wait = (ip) => (raw(ip, 9) + (ip === 38622 ? 0 : 1)) * 100
  const retry = (ip) => [[`${raw(ip, 6) - 1}%`, 'exit'], 100]
  const sound = (ip) => raw(ip, 71)
  assert.deepEqual(commands[38639], { op: 'end', reset: true, resetTo: 38622, idleFrames: 0 })
  assert.deepEqual(
    shape(top.occurrence.command),
    [
      wait(38622),
      sound(38623),
      wait(38624),
      retry(38625),
      100,
      [
        [
          `${raw(38626, 6, 38634) - 1}%`,
          100,
          sound(38627),
          wait(38628),
          [`${101 - raw(38629, 6, 38637)}%`, 'exit'],
          100,
          retry(38630),
          100,
          sound(38631),
          wait(38632),
          retry(38633),
          100,
        ],
        sound(38634),
        wait(38635),
        retry(38636),
        100,
        'exit',
      ],
      sound(38637),
      100,
      retry(38638),
      200,
    ],
    `environmental sound loop ${run.author.entity}`,
  )
}

// L38625 and L38630 retry their own test. There is no fixed number of
// environmental cues. Bind each request to its own actor and native caller
// before separating it from the battle sounds.
export function eavesAudio({ r, story, recording, priorSide }, source) {
  const game = r.engine === 'game'
  if (!game)
    for (const q of story.causes)
      if (
        q.phase === 'run-started' &&
        q.author?.channel === 'auto' &&
        owners[q.scene] &&
        q.author?.entity === owners[q.scene]
      )
        checkAmbience(q, story, source.commands)
  const tasks = game ? undefined : ambientTasks(story, priorSide?.ambientRuns)
  const emitted = []
  for (const q of story.causes) {
    if (q.phase !== 'command') continue
    const sound = game
      ? q.command?.opcode === 71
        ? q.command.operands[0]
        : undefined
      : q.occurrence?.command?.command?.kind === 'playSound'
        ? asset(q.occurrence.command.command.asset)
        : undefined
    if (![52, 53].includes(sound)) continue
    const id = owners[q.scene]
    assert(id)
    const actor = source.scenes[q.scene].eventObjects.find((a) => `e${a.id}` === id)
    assert.equal(actor.autoLabel, 'L_38622')
    if (game) {
      assert.deepEqual(
        [q.actor, q.channel, calls.get(q.ip), q.command],
        [actor.id, 'auto', sound, source.commands[q.ip]],
      )
    } else {
      tasks.verify(q, id)
    }
    emitted.push({ scene: q.scene, id, asset: sound, atMs: q.atMs, order: q.order })
  }
  return bindAmbient(
    { recording, r, priorSide },
    emitted,
    new Map([
      [52, 71906],
      [53, 14524],
    ]),
  )
}

export function bindAmbient({ recording, r, priorSide }, emitted, samples) {
  const ambient = new Set()
  const { requests, sounds } = bindBattleSounds(recording.events)
  const cues = requests.filter((q) => samples.has(q.asset))
  assert.deepEqual(
    cues.map((q) => q.asset),
    emitted.map((q) => q.asset),
  )
  for (const [i, q] of cues.entries()) {
    const emittedAt = emitted[i].atMs
    assert(
      q.atMs >= emittedAt && q.atMs - emittedAt < 150,
      'environmental request detached from caller',
    )
    const decisions = recording.events.filter(
      (e) => e.cue === q.cue && ['sfx-start', 'sfx-duplicate'].includes(e.kind),
    )
    assert.equal(decisions.length, 1)
    const [decision] = decisions
    assert(q.order < decision.order && q.atMs <= decision.atMs && q.asset === decision.asset)
    // Both players suppress a consecutive request only while this exact
    // buffer is still sounding. Check the original 48 kHz buffer duration.
    const frames = samples.get(q.asset)
    if (decision.kind === 'sfx-duplicate') {
      const previous =
        sounds.findLast((t) => t.order < q.order) ?? resumeSound(priorSide?.soundTail, r)
      assert(
        previous &&
          previous.asset === q.asset &&
          previous.frames === frames &&
          previous.context === 'running',
        'no active environmental sound',
      )
      assert(
        q.atMs >= previous.atMs && q.atMs - previous.atMs < frames / 48,
        'environmental sound already ended',
      )
    } else assert.deepEqual([decision.context, decision.frames], ['running', frames])
    ambient.add(q.cue)
    Object.assign(emitted[i], { cue: q.cue, decision: decision.kind })
  }
  for (const decision of recording.events) {
    if (decision.kind === 'sfx-duplicate' && samples.has(decision.asset))
      assert(ambient.has(decision.cue), 'environmental sound without a caller')
  }
  return { ambient, emitted }
}
