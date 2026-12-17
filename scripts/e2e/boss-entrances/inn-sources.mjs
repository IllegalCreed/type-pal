import assert from 'node:assert/strict'
import { cameraAt, gameScene, grid, gridFromDisk, worldPosition } from './scene-geometry.mjs'

export function readInnPredecessor(scene, commands, spec) {
  const { actor, start, end } = spec.predecessor
  const author = scene.entities.find(({ id }) => id === actor)
  const body = author.behaviors.trigger.default.flow.stages.flatMap(({ body }) => body)
  const original = commands.slice(start, end + 1)
  const directions = ['down', 'left', 'up', 'right']
  const sceneActions = (id) =>
    body.filter(({ target }) => target?.scene === spec.scene && target.entity === id)
  assert.equal(commands[711].opcode, 0x49)
  assert.deepEqual(commands[711].operands, [0xffff, 0, 0])
  const states = { e62: { state: commands[711].operands[1] } }
  for (const id of ['e56', 'e59', 'e60', 'e61']) {
    const address = Number(id.slice(1)) + 1
    const field = (opcode) => {
      const command = original.find(
        ({ opcode: actual, operands }) => actual === opcode && operands[0] === address,
      )
      assert(
        command,
        `missing predecessor opcode 0x${opcode.toString(16)} for ${id} in ${start}..${end}`,
      )
      return command.operands
    }
    const authored = sceneActions(id)
    const state = field(0x49)[1]
    assert.equal(authored.find(({ kind }) => kind === 'setEntityState')?.state, state)
    if (id === 'e56') {
      states[id] = { state }
      continue
    }
    const [, x, y] = field(0x13)
    const [, direction, frame] = field(0x16)
    const triggerIp = field(0x25)[1]
    const triggerMode = field(0x40)[1]
    const autoIp = field(0x24)[1]
    assert.equal(triggerIp, spec.disk.entry)
    const selection = (channel) =>
      authored.find(
        ({ kind, channel: actual }) => kind === 'selectEntityBehavior' && actual === channel,
      )?.selection
    const activation = authored.find(({ kind }) => kind === 'setEntityTriggerActivation')?.selection
    assert(activation?.kind === 'use' && activation.value.on === 'touch')
    states[id] = {
      state,
      x,
      y,
      facing: directions[direction],
      frame,
      triggerIp,
      triggerMode,
      autoIp,
      pos: authored.find(({ kind }) => kind === 'setEntityPos')?.pos,
      triggerVariant: selection('trigger').value,
      activation,
      auto: selection('auto'),
    }
    assert(states[id].pos)
  }
  return states
}

export function readInnFrames(data, commands, setup, spec) {
  const { entrance, world } = spec
  const taoist = data.rfScene.entities.find(({ id }) => id === 'e62')
  const gift = taoist.behaviors.trigger['c8-321c0a7d7de1'].flow.stages.flatMap(({ body }) => body)
  assert(
    gift.some(
      ({ kind, state, target }) =>
        kind === 'setEntityState' &&
        target.scene === spec.scene &&
        target.entity === taoist.id &&
        state === setup[taoist.id].state,
    ),
    'wine predecessor hides the Taoist before the later encounter',
  )
  const door = data.musicScene.eventObjects.find(({ id }) => `e${id}` === entrance.owner)
  assert.equal(door.triggerLabel, `L_${entrance.ip}`)
  assert.equal(commands[entrance.ip].opcode, 0x46)
  assert.deepEqual(entrance.landing, gridFromDisk(commands[entrance.ip].operands))
  assert.equal(commands[entrance.ip + 1].sceneId, gameScene(spec))
  const entry = data.canonicalMusicScene.entities.find(({ id }) => id === entrance.owner)
  const [load] = entry.behaviors.trigger.default.flow.stages[0].body
  assert.deepEqual(
    [load.kind, load.scene, data.rfScene.entries[load.entryId].pos],
    ['loadScene', spec.scene, grid(entrance.landing)],
  )
  assert.deepEqual(entrance.walk.at(-1), spec.start)
  const initialActor = (id, x, y, facing, offset) => {
    const actor = data.gameScene.eventObjects.find((entry) => `e${entry.id}` === id)
    const direction = ['down', 'left', 'up', 'right'].indexOf(facing)
    return {
      asset: actor.spriteNum,
      position: [x, y],
      facing,
      frame: actor.nSpriteFrames * direction + offset,
    }
  }
  const cameraAndActors = (position, actors) => {
    const leader = worldPosition(position)
    return { leader, camera: cameraAt(leader), actors }
  }
  const start = cameraAndActors(
    entrance.landing,
    Object.fromEntries(
      Object.entries(setup)
        .filter(([, state]) => state.state > 0)
        .map(([id, { x, y, facing, frame }]) => [id, initialActor(id, x, y, facing, frame)]),
    ),
  )
  const chase = Object.fromEntries(
    Object.entries(setup)
      .filter(([, state]) => state.autoIp)
      .map(([id, { autoIp, x, y }]) => {
        const command = commands[autoIp]
        assert.equal(command.opcode, 0x4c)
        const speed = command.operands[1] || 4
        const stride = [2 * speed, speed]
        const step = stride.map((size, i) => size * Math.sign(start.leader[i] - [x, y][i]))
        return [id, { stride, step }]
      }),
  )
  const afterVictory = commands.slice(spec.disk.battle + 1, world.scriptedReturn.wait + 1)
  const field = (opcode, id) =>
    afterVictory.find(
      ({ opcode: actual, operands }) =>
        actual === opcode && operands[0] === Number(id.slice(1)) + 1,
    )?.operands
  const actors = Object.fromEntries(
    ['e56', 'e59', 'e68'].map((id) => {
      const [, x, y] = field(0x13, id)
      const [, direction, frame] = field(0x16, id)
      return [id, initialActor(id, x, y, ['down', 'left', 'up', 'right'][direction], frame)]
    }),
  )
  for (const id of ['e60', 'e61']) assert.equal(field(0x49, id)[1], 0)
  assert.equal(commands[world.scriptedReturn.position].opcode, 0x46)
  const landed = gridFromDisk(commands[world.scriptedReturn.position].operands)
  assert.deepEqual(landed, world.returned)
  const predecessor = data.predecessor.entities.find(({ id }) => id === spec.predecessor.actor)
  const selector = predecessor.behaviors.trigger.default.flow.stages
    .flatMap(({ body }) => body)
    .find(({ kind, scene }) => kind === 'selectSceneHooks' && scene === spec.scene)
  const setupHook = selector?.selection.onEnter?.value
  if (setupHook) {
    const hook = data.rfScene.hooks.onEnter
    const stage = hook.variants[setupHook].flow.stages[0]
    assert.equal(hook.initial, undefined, 'ambush prep is selected by the story')
    assert.deepEqual(stage.next, { kind: 'complete' })
    assert.deepEqual(stage.entry.reveal, {
      kind: 'fade',
      outMs: load.transition.outMs,
      inMs: load.transition.inMs,
    })
    for (const [id, { facing, frame, pos, x, y }] of Object.entries(setup)) {
      if (!pos) continue
      const steps = stage.entry.prepare.filter(({ target }) => target?.entity === id)
      assert.deepEqual(steps, [
        { kind: 'setEntityFacing', target: { scene: spec.scene, entity: id }, facing },
        { kind: 'setEntityFrame', target: { scene: spec.scene, entity: id }, frame },
      ])
      assert.deepEqual(worldPosition([pos.col, pos.row]), [x, y])
    }
  }
  return { start, returned: cameraAndActors(landed, actors), setupHook, chase }
}

export function readInnBattleDialogue(commands, leader, actors) {
  const gate = commands[leader.scriptOnTurnStart]
  assert.equal(gate.opcode, 0x79)
  assert.equal(gate.operands[0], actors.roles[1].name)
  const start = gate.operands[1]
  const last = commands.findIndex(({ op }, ip) => ip > start && op === 'end')
  assert(last > start)
  return commands.slice(start, last)
}
