import assert from 'node:assert/strict'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

const range = (start, end) => Array.from({ length: end - start + 1 }, (_, i) => start + i)
const targets = {
  '067-guests': [
    [93, 1729, 61, 6, 13127],
    [97, 1784, 89, 57, 13597, 13600],
    [97, 1784, 89, 57, 13601, 13602, 'legacy-002'],
    [97, 1781, 89, 70, 13119],
    [93, 1751, 71, 8, 13359, 13361],
    [93, 1728, 71, 6, 13115],
    [97, 1782, 68, -20, 14047, 14050],
    [97, 1782, 68, -20, 14051, 14054, 'legacy-002'],
  ],
  '066-gates': [
    [93, 1723, 82, 33, 12986],
    [82, 1545, 80, -28, 12966],
    [84, 1578, 63, -8, 13087],
    [89, 1649, 102, 37, 13882, 13886],
    [89, 1648, 102, 53, 13099],
    [84, 1599, 81, 1, 15261, 15265],
    [84, 1584, 102, 17, 15276, 15278],
    [84, 1583, 102, 16, 15273, 15275],
    [84, 1576, 75, 40, 13010, 13016],
  ],
}

export const visitContacts = (fragment) =>
  targets[fragment].map(([s, owner, x, y]) => [`s0${s}`, `e${owner}`, [x, y, 0]])

function handoff(ctx, isGuest, game) {
  const { r, save, original } = ctx
  const previous = JSON.parse(original)
  for (const checkpoint of [previous, save]) {
    const w = game ? checkpoint.gs : checkpoint.world
    const kit = r.before
    assert.deepEqual(
      game ? w.partyMembers : w.party.map((x) => x.id),
      game ? [0, 2] : ['li-xiaoyao', 'lin-yueru'],
    )
    assert.deepEqual(kit.party, ['li-xiaoyao', 'lin-yueru'])
    assert.equal(kit.money, game ? w.dwCash : w.money)
    assert.deepEqual(
      kit.inventory,
      Object.fromEntries(w.inventory.filter((x) => x.count > 0).map((x) => [x.itemId, x.count])),
    )
    assert.deepEqual(
      kit.skills,
      (game
        ? w.PlayerRolesRuntime.rgwMagic
            .map((a) => a[0])
            .filter(Boolean)
            .map(String)
        : w.learnedSkills['li-xiaoyao']
      ).toSorted(),
    )
    assert.equal(
      kit.weapon,
      game ? String(w.PlayerRolesRuntime.rgwEquipment[3][0]) : w.party[0].equipment.weapon,
    )
  }
  assert.deepEqual(r.after, r.before)
  if (isGuest) {
    for (const [n, ip] of [
      [1784, 13601],
      [1782, 14051],
    ]) {
      if (game) {
        assert.equal(previous.gs.allEventObjects[n].triggerResume, undefined)
        assert.deepEqual(save.gs.allEventObjects[n].triggerResume, { ip })
      } else {
        const read = (w) => w.world.script.behaviors.entities.s097?.[`e${n}`]?.trigger?.cursor
        assert.equal(read(previous), undefined)
        assert.deepEqual(read(save), {
          behavior: 'default',
          at: { kind: 'stage', stage: 'legacy-002' },
        })
      }
    }
    for (const n of [1751, 1752]) {
      if (game) {
        const panel = (w) => w.gs.allEventObjects[n]
        assert.deepEqual(
          [
            panel(previous).sState,
            panel(previous).scriptedFrame,
            panel(save).sState,
            panel(save).scriptedFrame,
          ],
          [2, 0, 1, 1],
        )
      } else {
        const door = (w) => w.world.script.entityState.s093?.[`e${n}`]
        assert.equal(door(previous) ?? 2, 2)
        assert.equal(door(save), 1)
        assert.equal(save.world.script.behaviors.entities.s093[`e${n}`].page, 'open')
      }
    }
  }
}

function leaf(c) {
  const { command } = c.occurrence
  return command.command ?? command
}
function bodyCommand(value) {
  if (value.kind !== 'dialog') return value
  const { identity, ...cue } = value.cue
  const { kind, ...shown } = identity
  assert(['narration', 'unbound', 'actor'].includes(kind))
  return { kind: 'dialog', cue: { ...cue, ...shown } }
}

export function visitRuns(ctx, source) {
  const { r, story, recording, steps } = ctx
  const { fragment } = source.spec
  const game = r.engine === 'game'
  handoff(ctx, fragment === '067-guests', game)
  const calls = interactiveRuns(story, game)
  const triggers = recording.events.filter((e) => e.kind === 'scene-route-trigger')
  const edges = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  assert.equal(calls.length, targets[fragment].length)
  assert.equal(new Set(calls.map((q) => q.runId)).size, calls.length)
  let edge = 0
  const runs = calls.map((c, i) => {
    const [s, n, , , first, last, stage = 'initial'] = targets[fragment][i]
    const scene = `s0${s}`,
      owner = `e${n}`
    const chain = story.causes.filter((t) => t.runId === c.runId)
    const issued = chain.filter((t) => t.phase === 'command')
    assert.equal(c.scene, scene)
    const trigger = triggers[i]
    assert.deepEqual([trigger.scene, trigger.owner], [scene, owner])
    assert(trigger.atMs <= issued[0].atMs)
    const entered = []
    if (last && n !== 1576) {
      const [act, real] = edges[edge++]
      assert.deepEqual([act.scene, act.reason], [scene, (n === 1751 ? 'open ' : 'ask ') + owner])
      assert(real.atMs <= trigger.atMs)
      entered.push(real.atMs)
    }
    const finish = game ? issued.at(-1) : chain.find((t) => t.phase === 'run-ended')
    if (last && n !== 1751) {
      const [act, real] = edges[edge++]
      assert.deepEqual([act.scene, act.reason], [scene, 'confirm the fully drawn story page'])
      assert(issued[0].atMs < real.atMs && real.atMs <= finish.atMs, owner)
      entered.push(real.atMs)
    }
    assert(!calls[i + 1] || finish.atMs <= calls[i + 1].atMs)
    if (game) {
      for (const t of issued) {
        assert.deepEqual([t.actor, t.channel, t.command], [n, 'trigger', source.commands[t.ip]])
      }
      const ips = issued.map((t) => t.ip).filter((ip, j, a) => ip !== a[j - 1])
      const planned =
        n === 1751
          ? [13359, 35644, 35645, 35646, 13360, 35644, 35645, 35646, 13361]
          : range(first, last ?? first + 3)
      assert.deepEqual(ips, planned)
      return { owner, run: c.runId, ips, entered }
    }
    assert.deepEqual(
      [c.author.channel, c.author.entity, c.author.behavior, c.stage],
      ['trigger', owner, 'default', stage],
    )
    assert.deepEqual([finish.resolved, finish.aborted], [true, false])
    const entity = source.definitions[scene].entities.find((e) => e.id === owner)
    const body = entity.behaviors.trigger.default.flow.stages.find((v) => v.id === stage).body
    const done = chain.filter((q) => q.phase === 'leaf-completed')
    assert.deepEqual(issued.map(leaf), body.map(bodyCommand), owner)
    assert.deepEqual(
      done.map((q) => q.occurrence.id),
      issued.map((q) => q.occurrence.id),
    )
    assert.deepEqual(
      issued.map((q) => q.occurrence.path),
      body.map((_, j) => [stage, j]),
    )
    return { owner, run: c.runId, stage, body: issued.map((q) => leaf(q).kind), entered }
  })
  assert.equal(edge, edges.length)
  return runs
}
