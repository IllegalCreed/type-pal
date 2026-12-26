import assert from 'node:assert/strict'
import { foot } from './story-world-frames.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

const scene = 's059'
const key = (n) => `e${n}`
const target = (n) => ({ scene, entity: key(n) })
const facing = (n) => ({ kind: 'setEntityFacing', target: target(n), facing: 'down' })
const set = (n, frame) => ({ kind: 'setEntityFrame', target: target(n), frame })
const select = (n) => ({
  kind: 'selectEntityBehavior',
  target: target(n),
  channel: 'auto',
  selection: { kind: 'use', value: 'legacy-001' },
})
export const tiles = [
  [995, 12254, [993], [994]],
  [1028, 12306, [1024, 1025], [1026, 1027]],
  [1018, 12290, [1014, 1015], [1016, 1017]],
  [1023, 12298, [1019, 1020], [1021, 1022]],
  [1031, 12314, [1029], [1030]],
]

export const skullTiles = [
  [1041, 12331, [1035, 1037, 1038, 1039], [1036, 1040]],
  [1046, 12341, [1042, 1044, 1045], [1043]],
]
function buttonPlan(source, [button, start, gates, barriers], leg) {
  const actor = (n) => source.scenes[scene].eventObjects.find((a) => a.id === n)
  const raw = actor(button)
  assert.deepEqual(
    [raw.triggerLabel, raw.triggerMode, raw.spriteNum, raw.x, raw.y],
    [`L_${start}`, 4, 271, ...foot(leg.completion.position)],
  )
  const op = source.commands.slice(start, start + 3 + gates.length + barriers.length)
  const signal = [71, 134, 0, 0],
    press = [
      [64, 65535, 0, 0],
      [20, 1, 0, 0],
    ],
    sound = { kind: 'playSound', asset: 'sound.pal.134' }
  const disable = {
    kind: 'setEntityTriggerActivation',
    target: target(button),
    selection: { kind: 'disabled' },
  }
  const disableAndPress = [disable, facing(button), set(button, 1)]
  const first = op[0].opcode === 71
  assert.deepEqual(
    op.map((c) => [c.opcode, ...c.operands]),
    [
      ...(first ? [signal, ...press] : [...press, signal]),
      ...gates.map((n) => [36, n + 1, 36513, 0]),
      ...barriers.map((n) => [73, n + 1, 0, 0]),
    ],
  )
  assert.equal(source.commands[start + op.length].op, 'end')
  for (const n of gates) assert.deepEqual([actor(n).spriteNum, actor(n).currentFrameNum], [298, 4])
  for (const n of barriers) assert.deepEqual([actor(n).spriteNum, actor(n).sState], [0, 2])
  const body = [
    ...(first ? [sound, ...disableAndPress] : [...disableAndPress, sound]),
    ...gates.map(select),
    ...barriers.map((n) => ({ kind: 'setEntityState', target: target(n), state: 0 })),
  ]
  const unit = source.definitions[scene].entities.find((e) => e.id === key(button))
  assert.deepEqual(unit.pages.find((p) => p.id === unit.initialPage).triggerActivation, {
    on: 'touch',
    range: 0,
  })
  assert.deepEqual(unit.behaviors.trigger.default.flow.stages[0].body, body)
  return { op, body }
}

function bridgeCalls(config, calls, id) {
  const { game, commands } = config
  const list = calls ?? []
  const frames = []
  if (game) {
    const updates = list.filter((c) => c.phase === 'auto-step' && c.occurrence.ip !== 36517)
    assert.equal(updates.length, 4, `bridge step count ${id}`)
    for (const [j, c] of updates.entries()) {
      const op = commands[36513 + j]
      assert.deepEqual([op.opcode, op.operands], [20, [3 - j, 0, 0]])
      assert.deepEqual(
        [c.occurrence.ip, c.occurrence.command, c.before.frame, c.after.frame],
        [36513 + j, op, 4 - j, 3 - j],
      )
      if (j) assert.equal(c.tick, updates[j - 1].tick + 1, `non-consecutive gate steps ${id}`)
      frames.push(c)
    }
  } else {
    const leaf = list.filter((c) => c.phase === 'command' && c.occurrence.command.kind === 'leaf')
    const body = [3, 2, 1, 0].flatMap((frame) => [
      facing(id),
      set(id, frame),
      { kind: 'wait', ms: 100 },
    ])
    assert.deepEqual(
      leaf.map((c) => c.occurrence.command.command).filter((c) => c.kind !== 'finishStep'),
      body,
    )
    for (const [j, c] of leaf.entries())
      if (c.occurrence.command.command.kind === 'setEntityFrame') {
        assert.equal(leaf[j - 1].tick, c.tick, 'bridge facing split from pose')
        frames.push(c)
      }
    assert.deepEqual(
      list.filter((e) => e.phase === 'runtime-wait-consumed').map((c) => c.durationMs),
      [100, 100, 100, 100],
    )
  }
  return frames
}

// A gate must be seen moving even when the player turns away. Frames are
// derived from executed, independently validated commands, not sprite taps.
export function bridgeActions(config, room, route, actors, begin, branch = false) {
  const { game, trace } = config
  const triggers = Map.groupBy(
    trace.causes.filter(
      (c) =>
        c.phase === 'command' &&
        (game ? c.channel === 'trigger' : c.occurrence?.timing === 'interactive'),
    ),
    // The earth orb runs in item scope. It cannot supply a pressure plate actor.
    (c) => (game ? key(c.actor) : (c.occurrence.self?.entity ?? null)),
  )
  const automatic = Map.groupBy(
    trace.causes.filter((c) => (game ? c.phase === 'auto-step' : c.occurrence?.timing === 'auto')),
    (c) => (game ? key(c.actor) : (c.occurrence.self?.entity ?? null)),
  )
  const poses = new Map(),
    switches = [],
    witnesses = []
  const plates = branch ? [...tiles, ...skullTiles] : tiles
  for (const [j, tile] of plates.entries()) {
    const closed = begin && (!branch || j >= tiles.length)
    const [button, , gates] = tile
    const { op, body } = buttonPlan(config, tile, route[j])
    const list = triggers.get(key(button)) ?? []
    assert.deepEqual(
      game
        ? list.map((c) => c.command).filter((e) => e.op !== 'end')
        : list
            .filter((c) => c.occurrence.command.kind === 'leaf')
            .map((c) => c.occurrence.command.command),
      closed ? (game ? op : body) : [],
      `switch ${button}`,
    )
    const down = closed
      ? list.find((c) =>
          game ? c.command.opcode === 20 : c.occurrence.command.command?.kind === 'setEntityFrame',
        ).order
      : -1
    poses.set(key(button), (pass) => Number(pass.order > down))
    const action = { button, down, bridges: [] }
    if (closed) {
      const draw = room.find(
        ({ pass, row }) => pass.order > down && row.cast.some((a) => a.id === key(button)),
      )
      assert(draw, `missing pressure plate ${button}`)
      witnesses.push({ id: `press-${button}`, frame: draw.row.id })
    }
    for (const id of gates) {
      const calls = automatic.get(key(id))
      const frames = closed ? bridgeCalls(config, calls, id) : []
      if (game) {
        // Game retains the terminal end opcode as its auto cursor.
        // Its repeated reads spend no further pose or input changes.
        const repeats = (calls ?? []).slice(frames.length)
        for (const c of repeats)
          assert.deepEqual(
            [
              c.before.ip,
              c.before.frame,
              c.occurrence.ip,
              c.occurrence.command,
              c.after.ip,
              c.after.frame,
            ],
            [36517, 0, 36517, config.commands[36517], 36517, 0],
            `bridge restarted ${id}`,
          )
      } else if (!closed) assert.equal(calls?.length ?? 0, 0, `bridge restarted ${id}`)
      if (closed) {
        assert(frames[0].order > down)
        const finish = room.find(
          ({ pass, row }) => pass.order > frames[3].order && row.cast.some((a) => a.id === key(id)),
        )
        if (id === 1029) assert(finish, 'last gate never painted open')
        action.bridges.push({
          id,
          orders: frames.map((c) => c.order),
          ticks: frames.map((c) => c.tick),
          fullyOpen: finish?.row.id ?? null,
        })
      }
      poses.set(key(id), (pass) =>
        closed ? 4 - frames.filter((c) => c.order < pass.order).length : 0,
      )
    }
    switches.push(action)
  }
  for (const [id, actor] of actors) {
    if (actor.autoLabel || [983, 984].includes(actor.id)) continue
    for (const view of room)
      checkPose(
        view,
        game,
        id,
        [actor.x, actor.y],
        actor.direction,
        poses.get(id)?.(view.pass) ?? actor.currentFrameNum,
      )
  }
  return { switches, witnesses }
}

export function savedBridges(source, save, opened, branch = false) {
  const plates = branch ? [...tiles, ...skullTiles] : tiles
  const raw = source.scenes[scene].eventObjects
  const { gs, world, sceneRuntime } = save
  const state = (n) =>
    gs ? gs.allEventObjects[n].sState : world.script.entityState[scene]?.[key(n)]
  const pose = (n) =>
    gs ? gs.allEventObjects[n].scriptedFrame : sceneRuntime[scene]?.entities?.[key(n)]?.fixedFrame
  const buttons = new Set(plates.map(([n]) => n)),
    gates = new Set(plates.flatMap((t) => t[2]))
  for (const a of raw) {
    if (a.spriteNum === 298)
      assert.equal(pose(a.id), opened && gates.has(a.id) ? 0 : 4, `bridge register ${a.id}`)
    if (a.spriteNum === 271)
      assert.equal(pose(a.id) ?? 0, Number(opened && buttons.has(a.id)), `switch ${a.id}`)
  }
  if (opened)
    for (const [button, , ids, blockers] of plates) {
      if (gs) {
        assert.equal(gs.allEventObjects[button].triggerMode, 0)
        for (const n of ids) assert.equal(gs.allEventObjects[n].autoCursor.ip, 36517)
      } else {
        const behavior = world.script.behaviors.entities[scene]
        assert.equal(behavior[key(button)].triggerActivation.kind, 'disabled')
        for (const id of ids) assert.equal(behavior[key(id)].auto.cursor.at.kind, 'completed')
      }
      for (const id of blockers) assert.equal(state(id), 0, `solid bridge blocker ${id}`)
    }
}
