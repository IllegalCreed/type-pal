import assert from 'node:assert/strict'
import { executable } from './script-execution-contract.mjs'

function asLeaf(command) {
  return command.kind === 'dialog' ? executable(command).command : command
}

// Bind the observed command paths to the selected authored arm, including
// commands after a nested check and both iterations of the same stair body.
export function authoredRun(body, stage, answer, counts = [2, 4]) {
  const commands = []
  const items = answer?.items?.slice()
  const visit = (list, parent) => {
    for (const [i, q] of list.entries()) {
      const path = [...parent, i]
      const item = { path, kind: q.kind }
      commands.push(item)
      if (q.kind === 'repeat') {
        assert(counts.includes(q.count))
        item.count = q.count
        for (let k = 0; k < q.count; k++) if (visit(q.body, [...path, 'body'])) return true
      } else if (q.kind === 'confirm') {
        assert(answer)
        const arm = answer.yes ? 'onYes' : 'onNo'
        if (visit(q[arm], [...path, arm])) return true
      } else if (q.kind === 'branch') {
        assert(answer?.yes)
        assert.deepEqual(q.cond, {
          kind: 'not',
          cond: items
            ? { kind: 'hasItem', itemId: items.shift(), atLeast: 1 }
            : { kind: 'hasMoney', atLeast: -answer.delta },
        })
        item.condition = q.cond
        if (visit(q.else ?? [], [...path, 'branch'])) return true
      } else if (q.kind === 'finishStep') {
        item.next = q.next
        return true
      } else item.leaf = asLeaf(q)
    }
    return false
  }
  visit(body, [stage])
  if (items) assert.deepEqual(items, [])
  return commands
}

export function reforgeRun(chain, source, scene, owner, behavior, stage, answer, counts) {
  const first = chain.find((c) => c.phase === 'run-started')
  assert.deepEqual(
    [first.author.channel, first.author.entity, first.author.behavior, first.stage],
    ['trigger', owner, behavior, stage],
  )
  const finish = chain.find((c) => c.phase === 'run-ended')
  assert.deepEqual([finish.resolved, finish.aborted], [true, false])
  const entity = source.definitions[scene].entities.find((e) => e.id === owner)
  const body = entity.behaviors.trigger[behavior].flow.stages.find((s) => s.id === stage).body
  const plan = authoredRun(body, stage, answer, counts)
  const commands = chain.filter((c) => c.phase === 'command')
  const leaves = []
  const executed = commands.map(({ occurrence }) => {
    const { command: q, path } = occurrence
    if (q.kind === 'leaf') {
      leaves.push(occurrence.id)
      return { kind: q.command.kind, path, leaf: q.command }
    }
    const result = { kind: q.kind, path }
    if (q.kind === 'finishStep') result.next = q.next
    if (q.kind === 'branch') result.condition = q.cond
    if (q.kind === 'repeat') result.count = q.count
    return result
  })
  assert.deepEqual(executed, plan, `${owner} command sequence`)
  assert.deepEqual(
    chain.filter((c) => c.phase === 'leaf-completed').map((q) => q.occurrence.id),
    leaves,
  )
  assert.deepEqual(
    executed.filter((c) => c.kind === 'giveMoney').map((c) => c.leaf.delta),
    answer?.delta ? [answer.delta] : [],
  )
  return { behavior, stage, commands: executed.map((a) => [a.kind, a.path]), ended: finish.atMs }
}

export function visitCommands(ctx, source, calls, plans) {
  const { r, story, steps, recording } = ctx
  const game = r.engine === 'game'
  const touched = recording.events.filter((t) => t.kind === 'scene-route-trigger')
  assert.equal(calls.length, plans.length)
  assert.equal(touched.length, plans.length)
  assert.equal(new Set(calls.map((c) => c.runId)).size, plans.length)
  const edges = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  let edge = 0
  const result = calls.map((c, i) => {
    const [s, id, ips, reason, pages = 0, behavior = 'default', stage = 'initial'] = plans[i]
    const owner = `e${id}`,
      scene = `s${String(s).padStart(3, '0')}`
    const chain = story.causes.filter((q) => q.runId === c.runId)
    const commands = chain.filter((t) => t.phase === 'command')
    const trigger = touched[i]
    assert.deepEqual([c.scene, trigger.scene, trigger.owner], [scene, scene, owner])
    assert(trigger.atMs <= commands[0].atMs)
    const start = commands[0].atMs
    const record = { owner, run: c.runId, start }
    if (game) {
      for (const t of commands)
        assert.deepEqual([t.actor, t.channel, t.command], [id, 'trigger', source.commands[t.ip]])
      record.ips = commands.map((q) => q.ip).filter((n, j, a) => n !== a[j - 1])
      assert.deepEqual(record.ips, ips, `${owner} command sequence`)
      record.ended = commands.at(-1).atMs
    } else Object.assign(record, reforgeRun(chain, source, scene, owner, behavior, stage))
    if (reason) {
      const [a, key] = edges[edge++]
      assert.deepEqual([a.scene, a.reason], [scene, `${reason} ${owner}`])
      assert(key.atMs <= trigger.atMs)
      record.key = key.atMs
    }
    record.pages = []
    for (let k = 0; k < pages; k++) {
      const [a, key] = edges[edge++]
      assert.deepEqual([a.scene, a.reason], [scene, 'confirm the fully drawn story page'])
      assert(start < key.atMs && key.atMs <= record.ended)
      record.pages.push(key.atMs)
    }
    assert(!calls[i + 1] || record.ended <= calls[i + 1].atMs)
    return record
  })
  assert.equal(edge, edges.length)
  return result
}
