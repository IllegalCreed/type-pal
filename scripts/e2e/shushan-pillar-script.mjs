import assert from 'node:assert/strict'
import { actingRun } from './capital-acting.mjs'
import { executable } from './script-execution-contract.mjs'
import { compact } from './suzhou-world-draws.mjs'

// Only the measured main branch is admitted. A victory resumes at ip + 1.
// In particular e2390 is still intact when each earlier guard reads 2391.
export function originalRun(source, first, depth = 0) {
  const { commands, spec } = source
  const dragon = spec.dragon
  if (dragon && first === dragon.entry + 1) {
    const steps = [first]
    if (first !== 24803) {
      assert.deepEqual(commands[first + 1], { op: 'goto', to: 'L_24804', frameDelay: 0 })
      steps.push(first + 1)
    }
    const removed = new Set([...dragon.prior, Number(spec.actor.slice(1))])
    for (let ip = 24804; ip <= 24810; ip++) {
      steps.push(ip)
      const id = 2390 + ip - 24804
      assert.deepEqual(commands[ip].operands, [id + 1, 2, 24840])
      if (!removed.has(id)) return [...steps, ...originalRun(source, 24840)]
    }
    assert(spec.last)
    return [...steps, ...originalRun(source, 24811)]
  }
  assert(depth < 3)
  const positions = []
  for (let ip = first; ip <= first + 500; ip++) {
    const c = commands[ip]
    positions.push(ip)
    if (c.op === 'end' || c.opcode === 7) return positions
    assert.notEqual(c.op, 'goto', `unplanned jump L${ip}`)
    if (c.opcode === 4) positions.push(...originalRun(source, c.operands[0], depth + 1))
  }
  assert.fail(`unbounded foreground at L${first}`)
}

export function actorStage(source, [scene, id, , variant = 'default', stage = 'initial']) {
  const def = source.definitions[scene]
  const scripts = id
    ? def.entities.find((e) => e.id === `e${id}`).behaviors.trigger
    : def.hooks.onEnter.variants
  const selected = scripts[variant].flow.stages.find((s) => s.id === stage)
  assert(selected)
  return selected
}

function timeline(command, path) {
  const items = []
  for (const track of command.tracks) {
    for (const [i, c] of track.cues.entries()) {
      const { count, intervalMs } = c.repeat ?? { count: 1, intervalMs: 0 }
      for (let n = 0; n < count; n++)
        for (const [j, leaf] of c.body.entries()) {
          items.push({
            due: c.atMs + n * intervalMs,
            path: [...path, 'tracks', track.id, 'cues', i, 'body', j],
            leaf: track.target ? { ...leaf, target: track.target } : leaf,
          })
        }
    }
  }
  return items.sort((a, b) => a.due - b.due)
}

// The common actingRun does not cover startBattle, a 14-step loop,
// or a sceneTimeline whose tracks contain fades. Keep these paths explicit.
export function extraCommands(stage, last) {
  const list = []
  const visit = (body, prefix) => {
    for (const [i, q] of body.entries()) {
      const path = [...prefix, i]
      if (q.kind === 'branch') {
        assert.equal(q.cond.kind, 'any')
        list.push({ path, control: q })
        if (!last) {
          visit(q.then, [...path, 'branch'])
          return
        }
      } else if (q.kind === 'startBattle' || q.kind === 'finishStep')
        list.push({ path, control: q })
      else if (q.kind === 'repeat') {
        list.push({ path, control: q })
        for (let n = 0; n < q.count; n++) visit(q.body, [...path, 'body'])
      } else if (q.kind === 'sceneTimeline') {
        list.push({ path, control: q }, ...timeline(q, path))
      } else list.push({ path, leaf: q.kind === 'dialog' ? executable(q).command : q })
    }
  }
  visit(stage.entry?.prepare ?? [], [stage.id, 'entry', 'prepare'])
  visit(stage.body, [stage.id])
  return list
}

export function special(stage) {
  return stage.body.some(
    (q) =>
      ['branch', 'sceneTimeline', 'startBattle'].includes(q.kind) ||
      (q.kind === 'repeat' && q.count === 14),
  )
}
export function checkProgram(ctx, source, runs, program) {
  const game = ctx.r.engine === 'game'
  for (const [i, run] of runs.entries()) {
    const chain = ctx.story.causes.filter((c) => c.runId === run.runId)
    const calls = chain.filter((c) => c.phase === 'command')
    const [scene, , ip] = program[i]
    if (game) {
      assert.deepEqual(
        compact(calls, (c) => c.ip),
        originalRun(source, ip),
        `original commands L${ip}`,
      )
      for (const c of calls) assert.deepEqual(c.command, source.commands[c.ip])
      continue
    }
    const stage = actorStage(source, program[i])
    if (!special(stage)) {
      actingRun(chain, stage, stage.id, undefined, ctx.story)
      continue
    }
    const expected = extraCommands(stage, source.spec.last)
    assert.equal(calls.length, expected.length, `${scene} command count`)
    for (const [j, { path, control, leaf }] of expected.entries()) {
      const actual = calls[j].occurrence
      assert.deepEqual(actual.path, path, `${scene} dispatch ${j}`)
      const c = actual.command
      if (control) {
        assert.equal(c.kind, control.kind)
        if (control.kind === 'startBattle') {
          const { kind: _kind, onLose, onFlee, ...request } = control
          assert.deepEqual(c.request, request)
          for (const [name, list] of [
            ['onLose', onLose],
            ['onFlee', onFlee],
          ])
            assert.equal(c[name]?.length, list?.length)
        }
        for (const key of ['cond', 'count', 'next'])
          if (control[key] !== undefined) assert.deepEqual(c[key], control[key])
      } else assert.deepEqual(c.command, leaf, `${scene} ${path.join('/')}`)
    }
    const finished = chain.filter((c) => c.phase === 'run-ended')
    assert.deepEqual(
      finished.map((e) => [e.resolved, e.aborted]),
      [[true, false]],
    )
  }
}
