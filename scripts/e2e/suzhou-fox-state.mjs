import assert from 'node:assert/strict'
import { stock } from './suzhou-battle-contract.mjs'

// A victory is one continuation in Reforge. Each defeated bee borrows
// the victory activity, but gets its own runner before the key grant.
function victoryScripts(causes) {
  const calls = causes.filter((c) => c.phase === 'command' && c.occurrence?.self?.entity === 'e760')
  const start = calls[22],
    grant = calls[23]
  const steps = [
    ...Array(10).fill(['dialog', 'clearDialog']).flat(),
    'dialog',
    'setEntityState',
    'startBattle',
    'giveItem',
    'dialog',
    'clearDialog',
    'wait',
    ...Array(6).fill(['dialog', 'clearDialog']).flat(),
    'dialog',
  ]
  assert.deepEqual(
    calls.map((c) => [
      c.runId,
      c.occurrence.path,
      c.occurrence.command.command?.kind ?? c.occurrence.command.kind,
    ]),
    steps.map((kind, i) => [start.runId, ['initial', i], kind]),
  )
  assert.deepEqual(grant.occurrence.command.command, { kind: 'giveItem', itemId: '289' })
  assert.deepEqual(calls[24].occurrence.command.command.cue, {
    rows: [{ text: 'dlg.3416.v-42f75c5b' }],
    autoAdvance: 1400,
    slot: 'narration',
  })
  const children = causes.filter((c) => c.victoryOrigin)
  assert.equal(children.length, 4)
  assert.equal(new Set(children.map((c) => c.runId)).size, 4)
  assert.equal(new Set(children.map((c) => c.activityId)).size, 1)
  let previous = start
  for (const child of children) {
    assert.deepEqual(child.victoryOrigin, { runId: start.runId, occurrenceId: start.occurrence.id })
    assert.notEqual(child.activityId, start.activityId)
    const run = causes.filter((c) => c.runId === child.runId)
    assert.deepEqual(
      run.map((c) => c.phase),
      ['run-started', 'command', 'stage-settled', 'run-ended'],
    )
    assert.deepEqual(
      [run[1].occurrence.command.kind, run[1].occurrence.command.cond],
      ['branch', { kind: 'chance', percent: 11 }],
    )
    assert(previous.order < child.order && run.at(-1).resolved && !run.at(-1).aborted)
    previous = run.at(-1)
  }
  assert(previous.order < grant.order)
  const ends = causes.filter((c) => c.phase === 'run-ended' && c.runId === start.runId)
  assert.equal(ends.length, 1)
  assert(ends[0].resolved && !ends[0].aborted && ends[0].order > calls.at(-1).order)
}
function gameVictory(causes, commands) {
  const calls = causes.filter(
    (c) => c.phase === 'command' && c.channel === 'trigger' && c.actor === 760,
  )
  const confirms = new Set([
    9500, 9504, 9511, 9518, 9523, 9529, 9533, 9536, 9538, 9544, 9549, 9563, 9567, 9572, 9576, 9580,
    9585, 9589,
  ])
  assert.deepEqual(
    calls.map((c) => c.ip),
    Array.from({ length: 92 }, (_, i) => 9498 + i).flatMap((n) => (confirms.has(n) ? [n, n] : [n])),
  )
  for (const c of calls) assert.deepEqual(c.command, commands[c.ip])
}
function gameSave(gs, before) {
  assert.deepEqual(
    [
      gs.mode,
      gs.wNumScene,
      gs.nightPalette,
      gs.wNumMusic,
      gs.wNumBattleMusic,
      gs.wNumBattleField,
      gs.partyMembers,
      gs.sceneLoading,
    ],
    ['explore', 48, true, 78, 40, 27, [0, 2], false],
  )
  assert.deepEqual(gs.party, { x: 1376, y: 304, facing: 'right' })
  assert.deepEqual(gs.camera, { x: 1216, y: 192 })
  assert.deepEqual(
    gs.trail,
    Array.from({ length: 5 }, (_, i) => ({ x: 1360 - i * 16, y: 296 - i * 8, dir: 'right' })),
  )
  for (const id of [671, 687, 696])
    assert.deepEqual(gs.allEventObjects[id], before.allEventObjects[id])
  for (const [id, trigger, mode] of [
    [757, 9659, 1],
    [768, 9452, 2],
    [769, 9461, 2],
  ]) {
    const obj = gs.allEventObjects[id]
    assert.deepEqual(
      [obj.sState, obj.triggerLabel, obj.triggerMode, obj.triggerResume],
      [2, `L_${trigger}`, mode, undefined],
    )
  }
  assert.equal(gs.allEventObjects[760].sState, 0)
}
function reforgeSave({ world, position, formation }, before) {
  assert.deepEqual(
    [world.ambience, world.audio.currentMusic, world.party.map((p) => p.id)],
    ['night', 'music.pal.078', ['li-xiaoyao', 'lin-yueru']],
  )
  assert.deepEqual(position, {
    sceneId: 's047',
    pos: { col: 62, row: -24, height: 0 },
    facing: 'right',
  })
  assert.deepEqual(formation, {
    trail: Array.from({ length: 6 }, (_, i) => ({
      pos: { col: 62 - i, row: -24, height: 0 },
      dir: 'right',
    })),
    frozen: [null, { dcol: -3, drow: 0, dir: 'right' }],
  })
  const prior = before.world.script.behaviors.entities
  const current = world.script.behaviors.entities
  for (const [sc, id] of [
    ['s041', 'e671'],
    ['s042', 'e687'],
    ['s043', 'e696'],
  ])
    assert.deepEqual(current[sc][id], prior[sc][id])
  assert.deepEqual(world.script.entityState.s047, { e760: 0 })
  for (const id of ['e757', 'e768', 'e769']) assert.equal(current.s047[id], undefined)
}
export function foxState(ctx, { commands }) {
  const { save, original, story, fresh, r } = ctx
  const game = r.engine === 'game',
    start = JSON.parse(original)
  assert.deepEqual(commands[9554], { op: 'giveItem', itemId: 289, count: 0, _item: '石钥匙' })
  assert.deepEqual(stock(save), [...stock(start), { itemId: '289', count: 1 }])
  if (game) {
    gameVictory(story.causes, commands)
    gameSave(save.gs, start.gs)
  } else {
    victoryScripts(story.causes)
    reforgeSave(save, start)
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    const { e760: fox, e757: door } = final.actors
    assert.deepEqual([fox.visible, fox.state, door.visible, door.state], [false, 0, true, 2])
    for (const [id, ip] of [
      [761, 9424],
      [770, 9593],
      [771, 9600],
      [772, 9609],
      [773, 9614],
    ]) {
      const actor = final.actors[`e${id}`]
      assert.equal(actor.state, 2)
      if (game) assert.deepEqual([actor.resume.ip, actor.triggerMode], [ip, id === 771 ? 6 : 2])
      else {
        assert.deepEqual(actor.behavior.trigger.cursor.at, { kind: 'stage', stage: 'legacy-002' })
        assert.deepEqual(actor.behavior.triggerActivation.value, {
          on: id === 771 ? 'touch' : 'interact',
          range: 2,
        })
      }
    }
  }
  return {
    item: 289,
    count: 1,
    door: 'closed',
    party: ['li-xiaoyao', 'lin-yueru'],
    fox: 'defeated',
    control: true,
  }
}
