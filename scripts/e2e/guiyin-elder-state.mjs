import assert from 'node:assert/strict'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'
import { executable } from './script-execution-contract.mjs'
import { compact } from './story-world-frames.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

const clinic = ['li-xiaoyao', 'lin-yueru']

// The world caller continues at L12677 on defeat. The second scene's
// one-shot entry ends through the shared advancing return at L43503.
function gameRuns({ story }, source, runs) {
  const targets = [
    [12655, 12676],
    [12677, 12805],
    [12820, 12910],
  ]
  assert.deepEqual(
    runs.map((q) => q.ip),
    targets.map(([i]) => i),
  )
  for (const [i, run] of runs.entries()) {
    const [start, end] = targets[i]
    const sequence = Array.from({ length: end - start + 1 }, (_, k) => start + k)
    if (i === 2) sequence.push(43503)
    const calls = story.causes.filter((c) => c.phase === 'command' && c.runId === run.runId)
    assert.deepEqual(compact(calls.map((c) => c.ip)), sequence)
    for (const c of calls) assert.deepEqual(c.command, source.commands[c.ip])
  }
}

function reforgeRuns({ story }, source, runs) {
  const { s067, s077 } = source.definitions
  const entity = s067.entities.find((a) => a.id === 'e1342')
  const flows = [entity.behaviors.trigger.default.flow, s077.hooks.onEnter.variants.default.flow]
  assert.deepEqual(
    runs.map(({ scene, author, stage }) => [
      scene,
      author.entity ?? author.slot,
      author.behavior ?? author.hook,
      stage,
    ]),
    [
      ['s067', 'e1342', 'default', 'initial'],
      ['s077', 'onEnter', 'default', 'initial'],
    ],
  )
  for (const [i, run] of runs.entries()) {
    const body = flows[i].stages.find((s) => s.id === run.stage).body
    const calls = story.causes.filter(
      (c) => c.phase === 'command' && c.runId === run.runId && c.occurrence.path.length === 2,
    )
    assert.deepEqual(
      calls.map((c) => c.occurrence.path),
      body.map((_, j) => [run.stage, j]),
    )
    for (const [j, q] of calls.entries()) {
      const actual = q.occurrence.command,
        op = body[j]
      if (op.kind === 'sceneTimeline') {
        // The two cast probes replay each track, cue and pose on its own clock.
        assert.equal(actual.kind, op.kind)
      } else if (op.kind === 'startBattle') {
        const { kind, ...request } = op
        assert.deepEqual(actual, { kind, request })
      } else if (['cameraPan', 'unequip', 'revivePartyAll'].includes(op.kind))
        assert.deepEqual(actual, { kind: 'leaf', command: op })
      else assert.deepEqual(actual, executable(op))
    }
  }
}

export function elderState(ctx, source) {
  const { r, story, fresh, save, original } = ctx
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  if (game) gameRuns(ctx, source, runs)
  else reforgeRuns(ctx, source, runs)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  for (const t of [story, fresh].filter(Boolean))
    assert.deepEqual(
      [t.final.scene, t.final.control, t.final.routeReady, t.final.routeDialogue],
      ['s077', true, true, false],
    )
  assert.deepEqual(r.before.party, ABBOT_PARTY)
  assert.deepEqual(r.after, { ...r.before, party: clinic })
  const start = JSON.parse(original)
  const before = heroes(start, ABBOT_PARTY, [0, 1, 2])
  const after = heroes(save, clinic, [0, 2])
  assert.equal(before[1].equipment.accessory, '274')
  assert(!r.after.inventory['274'])
  assert.deepEqual(after, [before[0], before[2]])
  assert.equal(game ? save.gs.dwCash : save.world.money, r.before.money)
  if (game) {
    assert.deepEqual(save.gs.partyMembers, [0, 2])
    assert.equal(save.gs.PlayerRolesRuntime.rgwEquipment[5][1], 0)
    const actors = save.gs.allEventObjects
    assert.deepEqual(
      [actors[905].triggerLabel, actors[908].triggerLabel, actors[908].autoCursor.ip],
      ['L_10906', 'L_10903', 35636],
    )
  } else {
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      clinic,
    )
    const roles = save.world.script.behaviors.entities.s053
    for (const op of [roles.e905.trigger, roles.e908.trigger, roles.e908.auto])
      assert.deepEqual(op.selection, { kind: 'use', value: 'legacy-001' })
  }
  const effects = {}
  for (const [scene, lo, hi] of [
    ['s067', 12661, 12665],
    ['s067', 12682, 12683],
    ['s077', 12846, 12846],
    ['s077', 12893, 12897],
    ['s053', 12898, 12903],
    ['s052', 12904, 12904],
  ]) {
    for (let i = lo; i <= hi; i++) {
      if (i === 12901) continue
      const cmd = source.commands[i]
      assert.equal(cmd.opcode, 73)
      const [actor, state] = cmd.operands
      const id = `e${actor - 1}`
      const actual = game
        ? save.gs.allEventObjects[actor - 1].sState
        : save.world.script.entityState[scene][id]
      assert.equal(actual, state, `${scene}/${id}`)
      effects[id] = actual
    }
  }
  return {
    shared: { ...r.after, effects },
    receipts: { before, after, runs: runs.map((a) => a.runId) },
  }
}
