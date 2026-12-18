import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { PURPLE_PILL, RECOVERY_END, RECOVERY_WALK } from './inn-recovery-route.mjs'

export function verifyRecoveryCheckpoint(prior, terminal, engine) {
  const game = engine === 'game'
  function inventory(payload) {
    const quantities = new Map()
    for (const { itemId, count } of (game ? payload.gs : payload.world).inventory) {
      const id = String(itemId)
      assert(Number.isSafeInteger(count) && count >= 0, 'invalid recovery item count')
      if (count) quantities.set(id, (quantities.get(id) ?? 0) + count)
    }
    return quantities
  }
  const expected = inventory(prior)
  assert.equal(expected.get(PURPLE_PILL), 1)
  expected.delete(PURPLE_PILL)
  assert.deepEqual(
    inventory(terminal),
    expected,
    'the native save must consume only one purple pill',
  )
  const { scene, position } = RECOVERY_END
  if (game) {
    const { gs } = terminal
    assert.equal(gs.wNumScene, Number(scene.slice(1)) + 1)
    assert.deepEqual(continuousGrid([gs.party.x, gs.party.y], engine), position)
    assert.equal(gs.party.facing, 'down')
    assert.equal(gs.wNumMusic, 36)
    assert.equal(gs.nightPalette, true)
    for (const id of [34, 39]) {
      const aunt = requireOne(gs.allEventObjects, (row) => row.id === id, `aunt pose ${id}`)
      assert.equal(aunt.sState, 0, 'aunt still visible in the saved room')
    }
  } else {
    const { position: saved, world } = terminal
    assert.equal(saved.sceneId, scene)
    const { col, row, height } = saved.pos ?? saved
    assert.deepEqual({ col, row, height }, { col: position[0], row: position[1], height: 0 })
    assert.equal(saved.facing, 'down')
    assert.equal(world.audio.currentMusic, 'music.pal.036')
    assert.equal(world.ambience, 'night')
    for (const id of ['e34', 'e39']) assert.equal(world.script.entityState.s002[id], 0)
  }
  return { scene, position, music: 36, ambience: 'night', consumed: PURPLE_PILL }
}

function requireOne(rows, select, name) {
  const seen = rows.filter(select)
  assert.equal(seen.length, 1, `expected one ${name} record`)
  return seen[0]
}

export function verifyTreatment(trace, report, original) {
  assert.equal(report.item.id, PURPLE_PILL, 'item differs from selected pill')
  assert.deepEqual(
    { ...report.endWorld, position: continuousGrid(report.endWorld.position, report.engine) },
    { ...RECOVERY_END, facing: 'down', controlReturned: true },
    'missing bedroom control at the wake-up point',
  )
  assert.equal(report.item.selected.items[report.item.selected.cursor], PURPLE_PILL)
  assert.equal(report.item.countBefore, 1)
  assert.equal(report.item.countAfter, 0)
  assert.equal(report.item.facing, 'right')
  assert.deepEqual(report.item.position, RECOVERY_WALK.completion.position)
  const { causes } = trace
  const game = report.engine === 'game'
  let used, treatment, consumed, sound, night, transfer, wake
  if (game) {
    const commands = causes.filter(({ phase }) => phase === 'command')
    const at = (ip) => requireOne(commands, (event) => event.ip === ip, `Game IP ${ip}`)
    used = at(39644)
    assert.deepEqual(used.command, original[39644])
    const trigger = at(39645)
    assert.deepEqual(trigger.command, original[39645])
    assert.equal(trigger.runId, used.runId)
    treatment = at(1656)
    assert.equal(treatment.actor, 34)
    // Game observes the command before clearing the preceding dialogue.
    // The line-done visit returns without dispatching the inventory opcode.
    consumed = requireOne(
      commands,
      (row) => row.ip === 1692 && row.dialogue === null,
      'Game IP 1692 after dialogue',
    )
    assert.deepEqual(consumed.command, original[1692])
    sound = at(1725)
    assert.deepEqual(sound.command, original[1725])
    night = at(1735)
    assert.deepEqual(night.command, original[1735])
    transfer = at(1780)
    wake = at(1782)
    assert.deepEqual(wake.command, original[1782])
    assert(commands.some(({ ip, runId }) => ip === 1808 && runId === wake.runId))
    assert([consumed, sound, night, transfer].every(({ runId }) => runId === treatment.runId))
  } else {
    const starts = causes.filter(({ phase }) => phase === 'run-started')
    used = requireOne(
      starts,
      ({ author }) =>
        equal(author, {
          kind: 'item-private',
          item: PURPLE_PILL,
          script: 'use',
        }),
      'Reforge purple pill caller',
    )
    treatment = requireOne(
      starts,
      ({ author }) =>
        author?.scene === 's002' &&
        author.entity === 'e34' &&
        author.kind === 'entity-behavior' &&
        author.channel === 'trigger' &&
        author.behavior === 'c8-e5c9958448aa',
      'Reforge aunt treatment',
    )
    assert.equal(treatment.parentRunId, used.runId)
    const leaf = (run, kind) =>
      requireOne(
        causes,
        ({ phase, runId, occurrence }) =>
          phase === 'leaf-completed' &&
          runId === run.runId &&
          occurrence?.command?.command?.kind === kind,
        kind,
      )
    consumed = leaf(treatment, 'loseItem')
    assert.equal(consumed.occurrence.command.command.itemId, PURPLE_PILL)
    sound = leaf(treatment, 'playSound')
    assert.equal(sound.occurrence.command.command.asset, 'sound.pal.093')
    night = leaf(treatment, 'setAmbience')
    assert.equal(night.occurrence.command.command.ambience, 'night')
    transfer = leaf(used, 'loadScene')
    assert.equal(transfer.occurrence.command.command.scene, 's001')
    wake = requireOne(
      starts,
      ({ author }) =>
        author?.kind === 'scene-hook' &&
        author.scene === 's001' &&
        author.slot === 'onEnter' &&
        author.hook === 'c8-731fd69bc3f4',
      'Reforge bedroom entry',
    )
    assert(causes.some(({ phase, runId }) => phase === 'run-ended' && runId === wake.runId))
  }
  const anchors = { used, treatment, consumed, sound, night, transfer, wake }
  const orders = Object.values(anchors).map(({ order }) => order)
  assert(orders.every((order, index) => index === 0 || order > orders[index - 1]))
  assert(used.atMs >= report.item.dispatchedAtMs)
  return Object.fromEntries(
    Object.entries(anchors).map(([key, { atMs, order, runId }]) => [key, { atMs, order, runId }]),
  )
}
