import assert from 'node:assert/strict'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

import { reforgeRun } from './yangzhou-command-path.mjs'

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const stair = range(36393, 36420)
const order = (thief) => [
  ...(thief
    ? [
        [81, 1517, 111, 56, range(13041, 13044)],
        [84, 1615, 63, 6, range(14976, 14979)],
      ]
    : [[84, 1583, 102, 16, [...range(14581, 14583), ...range(14578, 14580)], 'legacy-001']]),
  [84, 1583, 102, 16, range(14581, 14592), 'legacy-001'],
  [84, 1583, 102, 16, range(14593, 14595), 'legacy-002'],
  [84, 1577, 117, 8, range(13021, 13024), thief ? 'legacy-001' : 'default'],
  [88, 1647, 112, 85, range(13195, 13206)],
  [
    91,
    1682,
    112,
    52,
    thief ? range(15383, 15393) : [...range(15383, 15388), ...range(15398, 15408)],
  ],
  [
    91,
    1682,
    112,
    52,
    thief ? range(15394, 15397) : range(15409, 15412),
    'default',
    thief ? 'legacy-002' : 'recovered-001',
  ],
  [91, 1666, 129, 28, [14626, ...stair, 14627, ...stair, 14628]],
  [91, thief ? 1681 : 1680, 98, 81, thief ? range(15448, 15454) : range(14604, 14625)],
]

export function prisonRuns(ctx, source) {
  const { story, recording, r, fresh } = ctx
  const game = r.engine === 'game'
  const calls = interactiveRuns(story, game)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const anchors = order(source.thief)
  // After the trial, Game still enters the exhausted s084 onEnter
  // label between the courthouse exit and the street conversation.
  if (game && source.thief) {
    const [spent] = calls.splice(1, 1)
    assert.deepEqual([spent.scene, spent.actor, spent.ip], ['s084', null, 14577])
    assert(calls[0].atMs <= spent.atMs && spent.atMs <= calls[1].atMs)
    const issued = story.causes.filter((x) => x.runId === spent.runId && x.phase === 'command')
    assert.deepEqual(
      issued.map((x) => [x.actor, x.ip, x.channel, x.command]),
      [[null, 14577, 'trigger', { op: 'end', label: 'L_14577' }]],
    )
    assert.deepEqual(issued[0].command, source.commands[14577])
  }
  assert.equal(calls.length, anchors.length)
  assert.equal(new Set(calls.map((c) => c.runId)).size, anchors.length)
  const triggers = recording.events.filter((e) => e.kind === 'scene-route-trigger')
  assert.deepEqual(
    triggers.map((t) => [t.scene, t.owner, t.position]),
    anchors.map(([s, n, x, y]) => [`s0${s}`, `e${n}`, [x, y, 0]]),
  )
  const visits = [...(source.thief ? [null] : []), 0, 1, 2, null, null, 3, 4, null, 5].map(
    (i) => source.spec.visits[i],
  )
  return calls.map((c, i) => {
    const [s, n, , , expected, behavior = 'default', stage = 'initial'] = anchors[i]
    const owner = `e${n}`,
      scene = `s0${s}`,
      v = visits[i]
    assert.equal(c.scene, scene)
    if (v) assert.deepEqual([v.owner, v.scene], [n, scene])
    const chain = story.causes.filter((x) => x.runId === c.runId)
    const issued = chain.filter((x) => x.phase === 'command')
    const at = triggers[i].atMs
    assert(at <= issued[0].atMs)
    const answer = v?.ip ? v : undefined
    const result = { run: c.runId, owner, at, visit: v?.id }
    if (game) {
      for (const x of issued)
        assert.deepEqual([x.actor, x.channel, x.command], [n, 'trigger', source.commands[x.ip]])
      const ips = issued.map((x) => x.ip).filter((ip, j, a) => ip !== a[j - 1])
      assert.deepEqual(ips, expected, owner)
      Object.assign(result, { ips, ended: issued.at(-1).atMs })
    } else Object.assign(result, reforgeRun(chain, source, scene, owner, behavior, stage, answer))
    if (answer) {
      const prompt = issued.find((x) =>
        game ? x.ip === answer.ip : x.occurrence.command.kind === 'confirm',
      )
      assert(prompt)
      result.prompt = prompt.atMs
    }
    assert(!calls[i + 1] || result.ended <= calls[i + 1].atMs)
    return result
  })
}
