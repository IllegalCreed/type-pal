import assert from 'node:assert/strict'
import { authoredRun } from './yangzhou-command-path.mjs'

// An entire sceneTimeline appears once in the command log. Its ordered
// dispatches have distinct nested paths, including simultaneous cues.
function expand(item) {
  if (item.kind !== 'sceneTimeline') return [item]
  const cues = []
  for (const track of item.leaf.tracks) {
    for (const [i, cue] of track.cues.entries()) {
      const pan = cue.body[0].kind === 'cameraPan'
      const { count, intervalMs } = pan
        ? { count: cue.body[0].frames, intervalMs: 100 }
        : (cue.repeat ?? { count: 1, intervalMs: 0 })
      for (let n = 0; n < count; n++) {
        const body = cue.body.map((v, j) => {
          const leaf = track.target
            ? { ...v, target: track.target }
            : pan
              ? { ...v, frames: 1, startImmediately: true }
              : v
          return {
            due: cue.atMs + n * intervalMs,
            kind: v.kind,
            path: [...item.path, 'tracks', track.id, 'cues', i, 'body', j],
            leaf,
          }
        })
        cues.push({ at: cue.atMs + n * intervalMs, id: track.id, index: i, body })
      }
    }
  }
  cues.sort((a, b) => a.at - b.at)
  const times = cues.map((c) => ({
    atMs: c.at,
    track: c.id,
    cue: c.index,
    fade: false,
    body: c.body.map((q) => ({
      kind: 'leaf',
      command: q.leaf,
      ...(q.kind === 'cameraPan' ? { timelineCameraStep: true } : {}),
    })),
  }))
  return [{ path: item.path, kind: item.kind, times }, ...cues.flatMap((c) => c.body)]
}

export function actingRun(chain, script, stage, answer, story) {
  const setup = script.entry?.prepare ?? []
  const before = authoredRun(setup, stage).map((item) => ({
    ...item,
    path: [stage, 'entry', 'prepare', ...item.path.slice(1)],
  }))
  const body = authoredRun(script.body, stage, answer).flatMap(expand)
  const dispatched = chain.filter((c) => c.phase === 'command')
  const issued = dispatched.map((c) => c.occurrence)
  const clocks = story.causes.filter((c) => c.phase === 'clock')
  let origin,
    cursor = 0
  const expected = [...before, ...body]
  assert.equal(issued.length, expected.length)
  const leaves = []
  for (const [i, o] of issued.entries()) {
    const q = o.command,
      e = expected[i]
    assert.deepEqual(o.path, e.path)
    if (e.due !== undefined) {
      // A scheduled action belongs to the first gameplay clock at or
      // after its deadline, including every other track due on that beat.
      while (cursor < clocks.length && clocks[cursor].clock.now < origin.now + e.due) cursor++
      const deadline = e.due ? clocks[cursor]?.clock : origin
      assert.deepEqual(dispatched[i].clock, deadline, `deadline ${e.due} for ${o.path}`)
    }
    if (q.kind === 'leaf') {
      leaves.push(o.id)
      assert.deepEqual(q.command, e.leaf)
      continue
    }
    assert.equal(q.kind, e.kind)
    if (q.kind === 'sceneTimeline') {
      origin = dispatched[i].clock
      assert.deepEqual(q.cues, e.times)
    } else if (q.kind === 'repeat') assert.equal(q.count, e.count)
    else if (q.kind === 'confirm') assert(answer)
    else if (q.kind === 'branch') assert.deepEqual(q.cond, e.condition)
    else if (q.kind === 'finishStep') assert.deepEqual(q.next, e.next)
    else assert.fail(`unsupported foreground ${q.kind}`)
  }
  assert.deepEqual(
    chain.filter((c) => c.phase === 'leaf-completed').map((c) => c.occurrence.id),
    leaves,
  )
  const endings = chain.filter((c) => c.phase === 'run-ended')
  assert.equal(endings.length, 1)
  const [end] = endings
  // End-of-flow cleanup may close the last retained page on that
  // same clock. Never admit a new line or any post-release command.
  const tail = chain.slice(chain.indexOf(end) + 1)
  if (tail.length) {
    assert.equal(tail.length, 1)
    const [close] = tail
    const last = issued.findLast((o) => o.command.command?.kind === 'dialog')
    assert(last)
    assert.deepEqual(
      [close.phase, close.source, close.occurrence.id, close.clock, close.after, close.afterSlots],
      ['dialogue', 'close', last.id, end.clock, null, []],
    )
    assert(
      close.beforeSlots.length &&
        close.beforeSlots.every((s) => !s.active && s.phase === 'retained'),
    )
  }
  assert.deepEqual([end.phase, end.resolved, end.aborted], ['run-ended', true, false])
}
